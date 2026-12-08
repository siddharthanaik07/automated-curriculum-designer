"""FastAPI entry point for CurricuForge AI."""

from contextlib import asynccontextmanager
import io
from pathlib import Path
from typing import List, Optional

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader

from .auth import create_access_token, get_current_user, get_optional_user, hash_password, verify_password
from .config import get_groq_api_key, get_groq_model
from .database import (
    create_user,
    delete_curriculum,
    get_curriculum,
    get_user_by_email,
    init_db,
    list_curricula,
    save_curriculum,
    update_curriculum,
)
from .groq_service import (
    CurriculumGenerationError,
    MissingApiKeyError,
    analyze_syllabus_gap,
    generate_curriculum,
    generate_weekly_quiz,
    refine_curriculum,
)
from .schemas import (
    AuthResponse,
    CurriculumData,
    CurriculumRequest,
    CurriculumResponse,
    CurriculumSummary,
    GapAnalysisRequest,
    GapAnalysisResponse,
    QuizRequest,
    QuizResponse,
    RefineRequest,
    UserLoginRequest,
    UserPublic,
    UserRegisterRequest,
)
from .vector_store import delete_from_vector_db, index_curriculum, search_curricula_semantic


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="CurricuForge AI API",
    version="2.0.0",
    description="Generates structured curricula via Groq, persists in SQLite3, indexes in ChromaDB, with JWT Auth & Quizzes.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    api_key = get_groq_api_key()
    configured = bool(api_key and api_key != "your_groq_api_key_here")
    return {
        "status": "ok",
        "groq_configured": configured,
        "model": get_groq_model(),
        "vector_db": "ChromaDB",
        "embedding_model": "sentence-transformers/all-MiniLM-L6-v2",
    }


# --- Authentication Endpoints ---
@app.post("/api/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest):
    init_db()
    if get_user_by_email(payload.email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already registered.")
    user = create_user(payload.name, payload.email, hash_password(payload.password), payload.role)
    token = create_access_token(user["id"], user["email"], user["role"])
    return AuthResponse(access_token=token, user=UserPublic(**user))


@app.post("/api/auth/login", response_model=AuthResponse)
def login(payload: UserLoginRequest):
    init_db()
    user = get_user_by_email(payload.email)
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    token = create_access_token(user["id"], user["email"], user["role"])
    return AuthResponse(
        access_token=token,
        user=UserPublic(id=user["id"], name=user["name"], email=user["email"], role=user["role"]),
    )


@app.get("/api/auth/me", response_model=UserPublic)
def me(current_user: dict = Depends(get_current_user)):
    return UserPublic(**current_user)


# --- Syllabus Extraction ---
@app.post("/api/extract-syllabus")
async def extract_syllabus(file: UploadFile = File(...)):
    filename = file.filename or ""
    suffix = Path(filename).suffix.lower()
    if suffix not in {".pdf", ".txt"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a .pdf or .txt file.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")

    try:
        if suffix == ".txt":
            extracted_text = raw_bytes.decode("utf-8", errors="replace")
        else:
            reader = PdfReader(io.BytesIO(raw_bytes))
            pages = [(page.extract_text() or "").strip() for page in reader.pages]
            extracted_text = "\n\n".join(text for text in pages if text)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Failed to read file: {exc}") from exc

    extracted_text = extracted_text.strip()
    if not extracted_text:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No readable text found.")
    return {"text": extracted_text}


# --- Curriculum & Quiz Endpoints ---
@app.post("/api/generate", response_model=CurriculumResponse, status_code=status.HTTP_201_CREATED)
def create_curriculum(
    request: CurriculumRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    init_db()
    if current_user and not request.role:
        request.role = current_user["role"]
    try:
        generated = generate_curriculum(request)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    user_id = current_user["id"] if current_user else None
    saved = save_curriculum(request, generated, user_id=user_id)

    index_curriculum(
        curriculum_id=str(saved.id),
        title=request.course_title,
        summary_text=f"{request.course_title} ({request.difficulty_level}) - {generated.overview.summary}",
    )
    return saved


@app.post("/api/generate-quiz", response_model=QuizResponse)
def create_weekly_quiz(request: QuizRequest):
    try:
        return generate_weekly_quiz(request)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.get("/api/search")
def semantic_search(q: str):
    return {"query": q, "results": search_curricula_semantic(q)}


@app.get("/api/curricula", response_model=List[CurriculumSummary])
def get_all_curricula(current_user: Optional[dict] = Depends(get_optional_user)):
    init_db()
    return list_curricula(user_id=current_user["id"] if current_user else None)


@app.get("/api/curricula/{curriculum_id}", response_model=CurriculumResponse)
def get_single_curriculum(curriculum_id: int):
    init_db()
    record = get_curriculum(curriculum_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Curriculum not found.")
    return record


@app.delete("/api/curricula/{curriculum_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_curriculum(
    curriculum_id: int,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    init_db()
    deleted = delete_curriculum(curriculum_id, user_id=current_user["id"] if current_user else None)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Curriculum not found.")
    delete_from_vector_db(str(curriculum_id))

@app.put("/api/curricula/{curriculum_id}", response_model=CurriculumResponse)
def edit_curriculum(
    curriculum_id: int,
    payload: CurriculumData,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    init_db()
    user_id = current_user["id"] if current_user else None
    updated = update_curriculum(curriculum_id, payload, user_id=user_id)
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Curriculum not found or unauthorized.")
    index_curriculum(
        curriculum_id=str(updated.id),
        title=updated.overview.title,
        summary_text=f"{updated.overview.title} ({updated.overview.difficulty_level}) - {updated.overview.summary}",
    )
    return updated


@app.post("/api/curricula/{curriculum_id}/refine", response_model=CurriculumResponse)
def ai_refine_curriculum(
    curriculum_id: int,
    payload: RefineRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    init_db()
    existing = get_curriculum(curriculum_id)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Curriculum not found.")
    try:
        refined = refine_curriculum(CurriculumData.model_validate(existing.model_dump()), payload.instruction)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    user_id = current_user["id"] if current_user else None
    updated = update_curriculum(curriculum_id, refined, user_id=user_id)
    index_curriculum(
        curriculum_id=str(updated.id),
        title=updated.overview.title,
        summary_text=f"{updated.overview.title} ({updated.overview.difficulty_level}) - {updated.overview.summary}",
    )
    return updated


@app.post("/api/analyze-gap", response_model=GapAnalysisResponse)
def syllabus_gap_analysis(payload: GapAnalysisRequest):
    try:
        return analyze_syllabus_gap(payload)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc