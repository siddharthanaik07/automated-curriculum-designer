"""SQLite3 persistence layer for users, classrooms, and generated curricula."""

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import random
import sqlite3
import string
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
    """Create all application tables if they do not already exist."""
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

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS classrooms (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                subject TEXT NOT NULL,
                join_code TEXT NOT NULL UNIQUE,
                teacher_id INTEGER NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS classroom_enrollments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                classroom_id INTEGER NOT NULL,
                student_id INTEGER NOT NULL,
                joined_at TEXT NOT NULL,
                UNIQUE(classroom_id, student_id)
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS classroom_curricula (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                classroom_id INTEGER NOT NULL,
                curriculum_id INTEGER NOT NULL,
                posted_at TEXT NOT NULL,
                UNIQUE(classroom_id, curriculum_id)
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS student_week_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL,
                curriculum_id INTEGER NOT NULL,
                week_number INTEGER NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                quiz_score INTEGER,
                quiz_total INTEGER,
                updated_at TEXT NOT NULL,
                UNIQUE(student_id, curriculum_id, week_number)
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS classroom_announcements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                classroom_id INTEGER NOT NULL,
                teacher_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS assignments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                classroom_id INTEGER NOT NULL,
                curriculum_id INTEGER NOT NULL,
                unit_number INTEGER NOT NULL,
                title TEXT NOT NULL,
                problem_statement TEXT NOT NULL,
                guidelines_json TEXT NOT NULL,
                rubric_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS assignment_submissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                assignment_id INTEGER NOT NULL,
                student_id INTEGER NOT NULL,
                submission_url TEXT NOT NULL,
                notes TEXT DEFAULT '',
                submitted_at TEXT NOT NULL,
                UNIQUE(assignment_id, student_id)
            )
            """
        )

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


# --- Classroom Helpers ---
def _generate_join_code(length: int = 6) -> str:
    chars = string.ascii_uppercase + string.digits
    return "".join(random.choices(chars, k=length))


def create_classroom(name: str, subject: str, teacher_id: int) -> dict:
    created_at = datetime.now(timezone.utc).isoformat()
    join_code = _generate_join_code()
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO classrooms (name, subject, join_code, teacher_id, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (name, subject, join_code, teacher_id, created_at),
        )
        room_id = cur.lastrowid
        teacher = conn.execute("SELECT name FROM users WHERE id = ?", (teacher_id,)).fetchone()
    return {
        "id": room_id,
        "name": name,
        "subject": subject,
        "join_code": join_code,
        "teacher_id": teacher_id,
        "teacher_name": teacher["name"] if teacher else "Faculty",
        "student_count": 0,
        "curricula_count": 0,
        "created_at": created_at,
    }


def join_classroom(join_code: str, student_id: int) -> Optional[dict]:
    code = join_code.strip().upper()
    joined_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        room = conn.execute("SELECT * FROM classrooms WHERE join_code = ?", (code,)).fetchone()
        if room is None:
            return None
        conn.execute(
            """
            INSERT OR IGNORE INTO classroom_enrollments (classroom_id, student_id, joined_at)
            VALUES (?, ?, ?)
            """,
            (room["id"], student_id, joined_at),
        )
        teacher = conn.execute("SELECT name FROM users WHERE id = ?", (room["teacher_id"],)).fetchone()
        student_count = conn.execute(
            "SELECT COUNT(*) FROM classroom_enrollments WHERE classroom_id = ?", (room["id"],)
        ).fetchone()[0]
        curricula_count = conn.execute(
            "SELECT COUNT(*) FROM classroom_curricula WHERE classroom_id = ?", (room["id"],)
        ).fetchone()[0]
    return {
        "id": room["id"],
        "name": room["name"],
        "subject": room["subject"],
        "join_code": room["join_code"],
        "teacher_id": room["teacher_id"],
        "teacher_name": teacher["name"] if teacher else "Faculty",
        "student_count": student_count,
        "curricula_count": curricula_count,
        "created_at": room["created_at"],
    }


def list_user_classrooms(user_id: int, role: str) -> List[dict]:
    with get_connection() as conn:
        if role == "faculty":
            rows = conn.execute(
                "SELECT * FROM classrooms WHERE teacher_id = ? ORDER BY id DESC", (user_id,)
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT c.* FROM classrooms c
                JOIN classroom_enrollments e ON e.classroom_id = c.id
                WHERE e.student_id = ?
                ORDER BY e.id DESC
                """,
                (user_id,),
            ).fetchall()

        results = []
        for r in rows:
            teacher = conn.execute("SELECT name FROM users WHERE id = ?", (r["teacher_id"],)).fetchone()
            s_count = conn.execute(
                "SELECT COUNT(*) FROM classroom_enrollments WHERE classroom_id = ?", (r["id"],)
            ).fetchone()[0]
            c_count = conn.execute(
                "SELECT COUNT(*) FROM classroom_curricula WHERE classroom_id = ?", (r["id"],)
            ).fetchone()[0]
            results.append({
                "id": r["id"],
                "name": r["name"],
                "subject": r["subject"],
                "join_code": r["join_code"],
                "teacher_id": r["teacher_id"],
                "teacher_name": teacher["name"] if teacher else "Faculty",
                "student_count": s_count,
                "curricula_count": c_count,
                "created_at": r["created_at"],
            })
    return results


def post_curriculum_to_classroom(classroom_id: int, curriculum_id: int, teacher_id: int) -> bool:
    posted_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        room = conn.execute(
            "SELECT id FROM classrooms WHERE id = ? AND teacher_id = ?", (classroom_id, teacher_id)
        ).fetchone()
        if room is None:
            return False
        conn.execute(
            """
            INSERT OR IGNORE INTO classroom_curricula (classroom_id, curriculum_id, posted_at)
            VALUES (?, ?, ?)
            """,
            (classroom_id, curriculum_id, posted_at),
        )
    return True


def list_classroom_curricula(classroom_id: int) -> List[CurriculumSummary]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT cur.id, cur.course_title, cur.target_audience, cur.difficulty_level,
                   cur.duration_weeks, cur.created_at
            FROM curricula cur
            JOIN classroom_curricula cc ON cc.curriculum_id = cur.id
            WHERE cc.classroom_id = ?
            ORDER BY cc.id DESC
            """,
            (classroom_id,),
        ).fetchall()
    return [CurriculumSummary(**dict(row)) for row in rows]


def list_student_library_curricula(student_id: int) -> List[CurriculumSummary]:
    """Return all curricula posted in any classroom this student has joined."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT DISTINCT cur.id, cur.course_title, cur.target_audience, cur.difficulty_level,
                            cur.duration_weeks, cur.created_at
            FROM curricula cur
            JOIN classroom_curricula cc ON cc.curriculum_id = cur.id
            JOIN classroom_enrollments ce ON ce.classroom_id = cc.classroom_id
            WHERE ce.student_id = ?
            ORDER BY cur.id DESC
            """,
            (student_id,),
        ).fetchall()
    return [CurriculumSummary(**dict(row)) for row in rows]
# --- Progress & Analytics Helpers ---
def upsert_week_progress(
    student_id: int,
    curriculum_id: int,
    week_number: int,
    completed: Optional[bool] = None,
    quiz_score: Optional[int] = None,
    quiz_total: Optional[int] = None,
) -> dict:
    updated_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        existing = conn.execute(
            """
            SELECT completed, quiz_score, quiz_total FROM student_week_progress
            WHERE student_id = ? AND curriculum_id = ? AND week_number = ?
            """,
            (student_id, curriculum_id, week_number),
        ).fetchone()

        new_completed = (
            int(completed)
            if completed is not None
            else (existing["completed"] if existing else 0)
        )
        new_score = (
            quiz_score
            if quiz_score is not None
            else (existing["quiz_score"] if existing else None)
        )
        new_total = (
            quiz_total
            if quiz_total is not None
            else (existing["quiz_total"] if existing else None)
        )

        conn.execute(
            """
            INSERT INTO student_week_progress
                (student_id, curriculum_id, week_number, completed, quiz_score, quiz_total, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(student_id, curriculum_id, week_number) DO UPDATE SET
                completed = excluded.completed,
                quiz_score = excluded.quiz_score,
                quiz_total = excluded.quiz_total,
                updated_at = excluded.updated_at
            """,
            (student_id, curriculum_id, week_number, new_completed, new_score, new_total, updated_at),
        )

    return {
        "curriculum_id": curriculum_id,
        "week_number": week_number,
        "completed": bool(new_completed),
        "quiz_score": new_score,
        "quiz_total": new_total,
        "updated_at": updated_at,
    }


def get_student_progress(student_id: int, curriculum_id: int) -> List[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT curriculum_id, week_number, completed, quiz_score, quiz_total, updated_at
            FROM student_week_progress
            WHERE student_id = ? AND curriculum_id = ?
            ORDER BY week_number ASC
            """,
            (student_id, curriculum_id),
        ).fetchall()
    return [
        {
            "curriculum_id": r["curriculum_id"],
            "week_number": r["week_number"],
            "completed": bool(r["completed"]),
            "quiz_score": r["quiz_score"],
            "quiz_total": r["quiz_total"],
            "updated_at": r["updated_at"],
        }
        for r in rows
    ]


def get_classroom_analytics(classroom_id: int) -> dict:
    with get_connection() as conn:
        students = conn.execute(
            """
            SELECT u.id, u.name, u.email
            FROM users u
            JOIN classroom_enrollments ce ON ce.student_id = u.id
            WHERE ce.classroom_id = ?
            ORDER BY u.name ASC
            """,
            (classroom_id,),
        ).fetchall()

        curricula = conn.execute(
            """
            SELECT cur.id, cur.duration_weeks
            FROM curricula cur
            JOIN classroom_curricula cc ON cc.curriculum_id = cur.id
            WHERE cc.classroom_id = ?
            """,
            (classroom_id,),
        ).fetchall()

        curriculum_ids = [c["id"] for c in curricula]
        total_weeks = sum(c["duration_weeks"] for c in curricula) or 1

        student_stats = []
        week_buckets: dict = {}

        for s in students:
            if curriculum_ids:
                placeholders = ",".join("?" for _ in curriculum_ids)
                prog = conn.execute(
                    f"""
                    SELECT week_number, completed, quiz_score, quiz_total
                    FROM student_week_progress
                    WHERE student_id = ? AND curriculum_id IN ({placeholders})
                    """,
                    [s["id"], *curriculum_ids],
                ).fetchall()
            else:
                prog = []

            completed_weeks = sum(1 for p in prog if p["completed"])
            quiz_pcts = []
            for p in prog:
                if p["quiz_score"] is not None and p["quiz_total"]:
                    pct = round((p["quiz_score"] / p["quiz_total"]) * 100, 1)
                    quiz_pcts.append(pct)
                    week_buckets.setdefault(p["week_number"], []).append(pct)

            student_stats.append({
                "student_id": s["id"],
                "student_name": s["name"],
                "student_email": s["email"],
                "completed_weeks": completed_weeks,
                "total_weeks": total_weeks,
                "completion_pct": round((completed_weeks / total_weeks) * 100, 1),
                "avg_quiz_pct": round(sum(quiz_pcts) / len(quiz_pcts), 1) if quiz_pcts else None,
            })

        week_averages = [
            {
                "week": f"Week {wk}",
                "avg_score": round(sum(vals) / len(vals), 1),
            }
            for wk, vals in sorted(week_buckets.items())
        ]

    return {
        "classroom_id": classroom_id,
        "students": student_stats,
        "week_averages": week_averages,
    }


# --- Roster & Announcements Helpers ---
def list_classroom_roster(classroom_id: int) -> List[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT u.id AS student_id, u.name, u.email, ce.joined_at
            FROM classroom_enrollments ce
            JOIN users u ON u.id = ce.student_id
            WHERE ce.classroom_id = ?
            ORDER BY ce.id DESC
            """,
            (classroom_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def remove_student_from_classroom(classroom_id: int, student_id: int, teacher_id: int) -> bool:
    with get_connection() as conn:
        room = conn.execute(
            "SELECT id FROM classrooms WHERE id = ? AND teacher_id = ?", (classroom_id, teacher_id)
        ).fetchone()
        if not room:
            return False
        cur = conn.execute(
            "DELETE FROM classroom_enrollments WHERE classroom_id = ? AND student_id = ?",
            (classroom_id, student_id),
        )
        return cur.rowcount > 0


def unpost_curriculum_from_classroom(classroom_id: int, curriculum_id: int, teacher_id: int) -> bool:
    with get_connection() as conn:
        room = conn.execute(
            "SELECT id FROM classrooms WHERE id = ? AND teacher_id = ?", (classroom_id, teacher_id)
        ).fetchone()
        if not room:
            return False
        cur = conn.execute(
            "DELETE FROM classroom_curricula WHERE classroom_id = ? AND curriculum_id = ?",
            (classroom_id, curriculum_id),
        )
        return cur.rowcount > 0


def create_announcement(classroom_id: int, teacher_id: int, title: str, content: str) -> Optional[dict]:
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        room = conn.execute(
            "SELECT id FROM classrooms WHERE id = ? AND teacher_id = ?", (classroom_id, teacher_id)
        ).fetchone()
        if not room:
            return None
        cur = conn.execute(
            """
            INSERT INTO classroom_announcements (classroom_id, teacher_id, title, content, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (classroom_id, teacher_id, title.strip(), content.strip(), created_at),
        )
        teacher = conn.execute("SELECT name FROM users WHERE id = ?", (teacher_id,)).fetchone()
    return {
        "id": int(cur.lastrowid),
        "classroom_id": classroom_id,
        "teacher_name": teacher["name"] if teacher else "Faculty",
        "title": title.strip(),
        "content": content.strip(),
        "created_at": created_at,
    }


def list_announcements(classroom_id: int) -> List[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT a.id, a.classroom_id, u.name AS teacher_name, a.title, a.content, a.created_at
            FROM classroom_announcements a
            JOIN users u ON u.id = a.teacher_id
            WHERE a.classroom_id = ?
            ORDER BY a.id DESC
            """,
            (classroom_id,),
        ).fetchall()
    return [dict(r) for r in rows]


# --- Assignment & Submission Helpers ---
def save_assignment(
    classroom_id: int,
    curriculum_id: int,
    unit_number: int,
    title: str,
    problem_statement: str,
    guidelines: List[str],
    rubric: List[str],
) -> dict:
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO assignments
                (classroom_id, curriculum_id, unit_number, title, problem_statement, guidelines_json, rubric_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                classroom_id,
                curriculum_id,
                unit_number,
                title,
                problem_statement,
                json.dumps(guidelines),
                json.dumps(rubric),
                created_at,
            ),
        )
    return {
        "id": int(cur.lastrowid),
        "classroom_id": classroom_id,
        "curriculum_id": curriculum_id,
        "unit_number": unit_number,
        "title": title,
        "problem_statement": problem_statement,
        "guidelines": guidelines,
        "rubric": rubric,
        "created_at": created_at,
        "submission_count": 0,
    }


def list_classroom_assignments(classroom_id: int) -> List[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM assignments WHERE classroom_id = ? ORDER BY id DESC",
            (classroom_id,),
        ).fetchall()
        results = []
        for r in rows:
            count = conn.execute(
                "SELECT COUNT(*) FROM assignment_submissions WHERE assignment_id = ?", (r["id"],)
            ).fetchone()[0]
            results.append({
                "id": r["id"],
                "classroom_id": r["classroom_id"],
                "curriculum_id": r["curriculum_id"],
                "unit_number": r["unit_number"],
                "title": r["title"],
                "problem_statement": r["problem_statement"],
                "guidelines": json.loads(r["guidelines_json"]),
                "rubric": json.loads(r["rubric_json"]),
                "created_at": r["created_at"],
                "submission_count": count,
            })
    return results


def submit_assignment(assignment_id: int, student_id: int, submission_url: str, notes: str = "") -> dict:
    submitted_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO assignment_submissions (assignment_id, student_id, submission_url, notes, submitted_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(assignment_id, student_id) DO UPDATE SET
                submission_url = excluded.submission_url,
                notes = excluded.notes,
                submitted_at = excluded.submitted_at
            """,
            (assignment_id, student_id, submission_url.strip(), notes.strip(), submitted_at),
        )
        row = conn.execute(
            """
            SELECT s.id, s.assignment_id, s.student_id, u.name AS student_name,
                   s.submission_url, s.notes, s.submitted_at
            FROM assignment_submissions s
            JOIN users u ON u.id = s.student_id
            WHERE s.assignment_id = ? AND s.student_id = ?
            """,
            (assignment_id, student_id),
        ).fetchone()
    return dict(row)


def list_assignment_submissions(assignment_id: int) -> List[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT s.id, s.assignment_id, s.student_id, u.name AS student_name,
                   s.submission_url, s.notes, s.submitted_at
            FROM assignment_submissions s
            JOIN users u ON u.id = s.student_id
            WHERE s.assignment_id = ?
            ORDER BY s.id DESC
            """,
            (assignment_id,),
        ).fetchall()
    return [dict(r) for r in rows]