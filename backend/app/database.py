"""SQLite3 persistence layer for users and generated curricula."""

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import sqlite3
from typing import Iterator, List, Optional

from .config import get_db_path
from .schemas import (
    CurriculumData,
    CurriculumRequest,
    CurriculumResponse,
    CurriculumSummary,
)


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection configured with Row factory."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    """Create users and curricula tables if they do not already exist."""
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS curricula (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                course_title TEXT NOT NULL,
                target_audience TEXT NOT NULL,
                difficulty_level TEXT NOT NULL,
                duration_weeks INTEGER NOT NULL,
                request_payload TEXT NOT NULL,
                curriculum_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        # Safely migrate existing curricula table if user_id column is missing
        cols = [row["name"] for row in conn.execute("PRAGMA table_info(curricula)").fetchall()]
        if "user_id" not in cols:
            conn.execute("ALTER TABLE curricula ADD COLUMN user_id INTEGER")


# --- User Helpers ---
def create_user(name: str, email: str, password_hash: str, role: str) -> dict:
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        cursor = conn.execute(
            "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
            (name.strip(), email.strip().lower(), password_hash, role, created_at),
        )
        user_id = int(cursor.lastrowid)
    return {"id": user_id, "name": name.strip(), "email": email.strip().lower(), "role": role}


def get_user_by_email(email: str) -> Optional[dict]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, email, password_hash, role FROM users WHERE email = ?",
            (email.strip().lower(),),
        ).fetchone()
    return dict(row) if row else None


def get_user_by_id(user_id: int) -> Optional[dict]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, email, role FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    return dict(row) if row else None


# --- Curriculum Helpers ---
def save_curriculum(
    request: CurriculumRequest,
    data: CurriculumData,
    user_id: Optional[int] = None,
) -> CurriculumResponse:
    """Persist a generated curriculum in SQLite and return the saved record."""
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO curricula (
                user_id,
                course_title,
                target_audience,
                difficulty_level,
                duration_weeks,
                request_payload,
                curriculum_json,
                created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                data.overview.title or request.course_title,
                request.target_audience,
                request.difficulty_level,
                request.duration_weeks,
                request.model_dump_json(),
                data.model_dump_json(),
                created_at,
            ),
        )
        record_id = int(cursor.lastrowid)

    return CurriculumResponse(
        id=record_id,
        created_at=created_at,
        **data.model_dump(),
    )


def list_curricula(user_id: Optional[int] = None) -> List[CurriculumSummary]:
    """Return saved curricula (filtered by user_id if logged in)."""
    with get_connection() as conn:
        if user_id is not None:
            rows = conn.execute(
                """
                SELECT id, course_title, target_audience, difficulty_level, duration_weeks, created_at
                FROM curricula
                WHERE user_id = ?
                ORDER BY id DESC
                """,
                (user_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, course_title, target_audience, difficulty_level, duration_weeks, created_at
                FROM curricula
                ORDER BY id DESC
                """
            ).fetchall()

    return [
        CurriculumSummary(
            id=row["id"],
            course_title=row["course_title"],
            target_audience=row["target_audience"],
            difficulty_level=row["difficulty_level"],
            duration_weeks=row["duration_weeks"],
            created_at=row["created_at"],
        )
        for row in rows
    ]


def get_curriculum(curriculum_id: int) -> Optional[CurriculumResponse]:
    """Fetch a single saved curriculum by primary key."""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, curriculum_json, created_at FROM curricula WHERE id = ?",
            (curriculum_id,),
        ).fetchone()

    if row is None:
        return None

    parsed = json.loads(row["curriculum_json"])
    return CurriculumResponse(
        id=row["id"],
        created_at=row["created_at"],
        **parsed,
    )


def delete_curriculum(curriculum_id: int, user_id: Optional[int] = None) -> bool:
    """Delete a saved curriculum by ID."""
    with get_connection() as conn:
        if user_id is not None:
            cursor = conn.execute(
                "DELETE FROM curricula WHERE id = ? AND (user_id = ? OR user_id IS NULL)",
                (curriculum_id, user_id),
            )
        else:
            cursor = conn.execute("DELETE FROM curricula WHERE id = ?", (curriculum_id,))
        return cursor.rowcount > 0

def update_curriculum(
    curriculum_id: int,
    data: CurriculumData,
    user_id: Optional[int] = None,
) -> Optional[CurriculumResponse]:
    """Update an existing saved curriculum in SQLite."""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, created_at, user_id FROM curricula WHERE id = ?",
            (curriculum_id,),
        ).fetchone()
        if row is None:
            return None
        if user_id is not None and row["user_id"] is not None and row["user_id"] != user_id:
            return None

        conn.execute(
            """
            UPDATE curricula
            SET course_title = ?,
                target_audience = ?,
                difficulty_level = ?,
                duration_weeks = ?,
                curriculum_json = ?
            WHERE id = ?
            """,
            (
                data.overview.title,
                data.overview.target_audience,
                data.overview.difficulty_level,
                data.overview.duration_weeks,
                data.model_dump_json(),
                curriculum_id,
            ),
        )
        created_at = row["created_at"]

    return CurriculumResponse(id=curriculum_id, created_at=created_at, **data.model_dump())