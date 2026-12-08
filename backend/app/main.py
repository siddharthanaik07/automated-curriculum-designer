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
    create_classroom,
    create_user,
    delete_curriculum,
    get_curriculum,
    get_user_by_email,
    init_db,
    join_classroom,
    list_classroom_curricula,
    list_curricula,
    list_student_library_curricula,
    list_user_classrooms,
    post_curriculum_to_classroom,
    save_curriculum,
    update_curriculum,
    create_announcement,
get_classroom_analytics,
get_student_progress,
list_announcements,
list_assignment_submissions,
list_classroom_assignments,
list_classroom_roster,
remove_student_from_classroom,
save_assignment,
submit_assignment,
unpost_curriculum_from_classroom,
upsert_week_progress,
)
from .groq_service import (
    CurriculumGenerationError,
    MissingApiKeyError,
    analyze_syllabus_gap,
    generate_curriculum,
    generate_weekly_quiz,
    refine_curriculum,
    ask_ai_tutor,
generate_flashcards,
generate_revision_sheet,
generate_unit_assignment,
)
from .schemas import (
    AuthResponse,
    ClassroomCreate,
    ClassroomJoin,
    ClassroomPostCurriculum,
    ClassroomResponse,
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
    AnnouncementCreate,
AnnouncementResponse,
AssignmentGenerateRequest,
AssignmentResponse,
ClassroomAnalyticsResponse,
FlashcardsResponse,
RevisionSheetResponse,
RosterStudent,
StudyToolRequest,
SubmissionCreate,
SubmissionResponse,
TutorRequest,
TutorResponse,
WeekProgressResponse,
WeekProgressUpdate,
)
from .vector_store import delete_from_vector_db, index_curriculum, search_curricula_semantic


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="CurricuForge AI API",
    version="2.0.0",
    description="Generates structured curricula via Groq, persists in SQLite3, indexes in ChromaDB, with JWT Auth & Classrooms.",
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
    if current_user and current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only faculty can create or modify curricula.",
        )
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
    if current_user and current_user.get("role") == "student":
        return list_student_library_curricula(current_user["id"])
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
    if current_user and current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only faculty can create or modify curricula.",
        )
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
    if current_user and current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only faculty can create or modify curricula.",
        )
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
    if current_user and current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only faculty can create or modify curricula.",
        )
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


# --- Classroom Endpoints ---
@app.post("/api/classrooms", response_model=ClassroomResponse, status_code=status.HTTP_201_CREATED)
def create_new_classroom(
    payload: ClassroomCreate,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    init_db()
    if not current_user or current_user.get("role") != "faculty":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only faculty accounts can create classrooms.",
        )
    return create_classroom(payload.name, payload.subject, current_user["id"])


@app.get("/api/classrooms", response_model=List[ClassroomResponse])
def get_my_classrooms(current_user: Optional[dict] = Depends(get_optional_user)):
    init_db()
    if not current_user:
        return []
    return list_user_classrooms(current_user["id"], current_user.get("role", "student"))


@app.post("/api/classrooms/join", response_model=ClassroomResponse)
def enroll_in_classroom(
    payload: ClassroomJoin,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    init_db()
    if not current_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Please sign in to join a classroom.")
    room = join_classroom(payload.join_code, current_user["id"])
    if room is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid classroom join code.")
    return room


@app.post("/api/classrooms/{classroom_id}/post")
def post_to_classroom(
    classroom_id: int,
    payload: ClassroomPostCurriculum,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    init_db()
    if not current_user or current_user.get("role") != "faculty":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only faculty can post curricula.")
    ok = post_curriculum_to_classroom(classroom_id, payload.curriculum_id, current_user["id"])
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Classroom not found or unauthorized.")
    return {"status": "posted", "classroom_id": classroom_id, "curriculum_id": payload.curriculum_id}


@app.get("/api/classrooms/{classroom_id}/curricula", response_model=List[CurriculumSummary])
def get_room_curricula(classroom_id: int):
    init_db()
    return list_classroom_curricula(classroom_id)
# --- Student Progress & Faculty Analytics ---
@app.post("/api/progress", response_model=WeekProgressResponse)
def update_progress(
    payload: WeekProgressUpdate,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    return upsert_week_progress(
        student_id=current_user["id"],
        curriculum_id=payload.curriculum_id,
        week_number=payload.week_number,
        completed=payload.completed,
        quiz_score=payload.quiz_score,
        quiz_total=payload.quiz_total,
    )


@app.get("/api/progress/{curriculum_id}", response_model=List[WeekProgressResponse])
def fetch_my_progress(
    curriculum_id: int,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    return get_student_progress(current_user["id"], curriculum_id)


@app.get("/api/classrooms/{classroom_id}/analytics", response_model=ClassroomAnalyticsResponse)
def fetch_classroom_analytics(
    classroom_id: int,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only faculty can view class analytics.")
    return get_classroom_analytics(classroom_id)


# --- Roster & Announcements ---
@app.get("/api/classrooms/{classroom_id}/roster", response_model=List[RosterStudent])
def fetch_roster(classroom_id: int):
    init_db()
    return list_classroom_roster(classroom_id)


@app.delete("/api/classrooms/{classroom_id}/students/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def kick_student(
    classroom_id: int,
    student_id: int,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only faculty can remove students.")
    ok = remove_student_from_classroom(classroom_id, student_id, current_user["id"])
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student or classroom not found.")


@app.delete("/api/classrooms/{classroom_id}/curricula/{curriculum_id}", status_code=status.HTTP_204_NO_CONTENT)
def unpost_curriculum(
    classroom_id: int,
    curriculum_id: int,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only faculty can unpost curricula.")
    ok = unpost_curriculum_from_classroom(classroom_id, curriculum_id, current_user["id"])
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Posted curriculum not found.")


@app.post("/api/classrooms/{classroom_id}/announcements", response_model=AnnouncementResponse, status_code=status.HTTP_201_CREATED)
def post_announcement(
    classroom_id: int,
    payload: AnnouncementCreate,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only faculty can post announcements.")
    record = create_announcement(classroom_id, current_user["id"], payload.title, payload.content)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Classroom not found or unauthorized.")
    return record


@app.get("/api/classrooms/{classroom_id}/announcements", response_model=List[AnnouncementResponse])
def fetch_announcements(classroom_id: int):
    init_db()
    return list_announcements(classroom_id)


# --- AI Tutor & Study Tools ---
@app.post("/api/tutor/ask", response_model=TutorResponse)
def tutor_ask(payload: TutorRequest):
    try:
        return ask_ai_tutor(payload)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.post("/api/study-tools/flashcards", response_model=FlashcardsResponse)
def study_flashcards(payload: StudyToolRequest):
    try:
        return generate_flashcards(payload)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.post("/api/study-tools/revision-sheet", response_model=RevisionSheetResponse)
def study_revision_sheet(payload: StudyToolRequest):
    try:
        return generate_revision_sheet(payload)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


# --- Assignments & Submissions ---
@app.post("/api/assignments/generate", response_model=AssignmentResponse, status_code=status.HTTP_201_CREATED)
def create_ai_assignment(
    payload: AssignmentGenerateRequest,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only faculty can generate assignments.")
    try:
        gen = generate_unit_assignment(payload)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return save_assignment(
        classroom_id=payload.classroom_id,
        curriculum_id=payload.curriculum_id,
        unit_number=payload.unit_number,
        title=gen.get("title", f"Unit {payload.unit_number} Assignment"),
        problem_statement=gen.get("problem_statement", ""),
        guidelines=gen.get("guidelines", []),
        rubric=gen.get("rubric", []),
    )


@app.get("/api/classrooms/{classroom_id}/assignments", response_model=List[AssignmentResponse])
def fetch_classroom_assignments(classroom_id: int):
    init_db()
    return list_classroom_assignments(classroom_id)


@app.post("/api/assignments/{assignment_id}/submit", response_model=SubmissionResponse)
def submit_student_assignment(
    assignment_id: int,
    payload: SubmissionCreate,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    return submit_assignment(assignment_id, current_user["id"], payload.submission_url, payload.notes or "")


@app.get("/api/assignments/{assignment_id}/submissions", response_model=List[SubmissionResponse])
def fetch_assignment_submissions(
    assignment_id: int,
    current_user: dict = Depends(get_current_user),
):
    init_db()
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only faculty can view submissions.")
    return list_assignment_submissions(assignment_id)