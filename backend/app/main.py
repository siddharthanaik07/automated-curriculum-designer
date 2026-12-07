"""FastAPI entry point for the Automated Curriculum Design System."""

from contextlib import asynccontextmanager
import io
from pathlib import Path
from typing import List

from fastapi import FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader

from .config import get_groq_api_key, get_groq_model
from .database import delete_curriculum, get_curriculum, init_db, list_curricula, save_curriculum
from .groq_service import CurriculumGenerationError, MissingApiKeyError, generate_curriculum
from .schemas import CurriculumRequest, CurriculumResponse, CurriculumSummary
from .vector_store import (
    delete_from_vector_db,
    index_curriculum,
    search_curricula_semantic,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Generative AI Automated Curriculum Design API",
    version="1.0.0",
    description="Generates structured curricula via Groq, persists them in SQLite3, and indexes embeddings in ChromaDB.",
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
    """Return service status, Groq configuration, and vector store readiness."""
    api_key = get_groq_api_key()
    configured = bool(api_key and api_key != "your_groq_api_key_here")
    return {
        "status": "ok",
        "groq_configured": configured,
        "model": get_groq_model(),
        "vector_db": "ChromaDB",
        "embedding_model": "sentence-transformers/all-MiniLM-L6-v2",
    }


@app.post("/api/extract-syllabus")
async def extract_syllabus(file: UploadFile = File(...)):
    """Extract plain text from an uploaded .pdf or .txt syllabus file."""
    filename = file.filename or ""
    suffix = Path(filename).suffix.lower()
    if suffix not in {".pdf", ".txt"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Please upload a .pdf or .txt file.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    try:
        if suffix == ".txt":
            try:
                extracted_text = raw_bytes.decode("utf-8")
            except UnicodeDecodeError:
                extracted_text = raw_bytes.decode("utf-8", errors="replace")
        else:
            reader = PdfReader(io.BytesIO(raw_bytes))
            pages = [(page.extract_text() or "").strip() for page in reader.pages]
            extracted_text = "\n\n".join(text for text in pages if text)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to read syllabus file: {exc}",
        ) from exc

    extracted_text = extracted_text.strip()
    if not extracted_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No readable text could be extracted from the uploaded file.",
        )

    return {"text": extracted_text}


@app.post("/api/generate", response_model=CurriculumResponse, status_code=status.HTTP_201_CREATED)
def create_curriculum(request: CurriculumRequest):
    """Generate a structured curriculum via Groq API, save to SQLite3, and index in ChromaDB."""
    init_db()
    try:
        generated = generate_curriculum(request)
    except MissingApiKeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurriculumGenerationError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    saved = save_curriculum(request, generated)

    # Index generated curriculum into ChromaDB using all-MiniLM-L6-v2
    saved_id = saved.get("id") if isinstance(saved, dict) else getattr(saved, "id", None)
    title = (
        getattr(request, "course_title", None)
        or getattr(request, "topic", None)
        or getattr(request, "title", "Curriculum")
    )
    if saved_id is not None:
        index_curriculum(
            curriculum_id=str(saved_id),
            title=str(title),
            summary_text=f"{title} - {str(generated)[:1500]}",
        )

    return saved


@app.get("/api/search")
def semantic_search(q: str):
    """Semantically search saved curricula using ChromaDB embeddings."""
    return {"query": q, "results": search_curricula_semantic(q)}


@app.get("/api/curricula", response_model=List[CurriculumSummary])
def get_all_curricula():
    """List previously generated curricula from curriculum.db."""
    init_db()
    return list_curricula()


@app.get("/api/curricula/{curriculum_id}", response_model=CurriculumResponse)
def get_single_curriculum(curriculum_id: int):
    """Retrieve a full saved curriculum by ID."""
    init_db()
    record = get_curriculum(curriculum_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Curriculum not found.")
    return record


@app.delete("/api/curricula/{curriculum_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_curriculum(curriculum_id: int):
    """Delete a saved curriculum by ID from SQLite3 and ChromaDB."""
    init_db()
    deleted = delete_curriculum(curriculum_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Curriculum not found.")
    delete_from_vector_db(str(curriculum_id))