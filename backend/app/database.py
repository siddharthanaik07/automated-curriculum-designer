"""SQLite3 persistence layer for generated curricula."""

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
    """Create the curricula table if it does not already exist."""
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS curricula (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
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


def save_curriculum(request: CurriculumRequest, data: CurriculumData) -> CurriculumResponse:
    """Persist a generated curriculum in SQLite and return the saved record."""
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO curricula (
                course_title,
                target_audience,
                difficulty_level,
                duration_weeks,
                request_payload,
                curriculum_json,
                created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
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


def list_curricula() -> List[CurriculumSummary]:
    """Return all saved curricula ordered newest-first."""
    with get_connection() as conn:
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


def delete_curriculum(curriculum_id: int) -> bool:
    """Delete a saved curriculum by ID. Returns True if a row was removed."""
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM curricula WHERE id = ?", (curriculum_id,))
        return cursor.rowcount > 0
