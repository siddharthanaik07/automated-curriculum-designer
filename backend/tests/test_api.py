"""Integration and unit tests for the FastAPI curriculum API and SQLite persistence."""

import json
import sqlite3
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app


SAMPLE_CURRICULUM_DICT = {
    "overview": {
        "title": "Applied Generative AI Engineering",
        "subtitle": "From LLM Foundations to Production Agentic Systems",
        "summary": "A practical 8-week course covering prompt engineering, RAG, evaluation, and deployment.",
        "target_audience": "Software Engineers",
        "difficulty_level": "Intermediate",
        "duration_weeks": 8,
        "weekly_hours": 6,
        "prerequisites": "Python programming and basic REST API knowledge",
        "teaching_methodology": "Project-based learning with weekly labs and architectural reviews",
    },
    "learning_outcomes": [
        {
            "code": "LO1",
            "outcome": "Design structured prompting pipelines and evaluate LLM output reliability.",
            "blooms_level": "Create",
        },
        {
            "code": "LO2",
            "outcome": "Implement retrieval-augmented generation workflows with vector search.",
            "blooms_level": "Apply",
        },
    ],
    "units": [
        {
            "unit_number": 1,
            "title": "LLM Foundations & Structured Outputs",
            "description": "Core transformer inference concepts, prompting patterns, and schema validation.",
            "estimated_hours": 12,
            "topics": ["Tokenization & context windows", "System prompts", "JSON schema enforcement"],
        }
    ],
    "weekly_schedule": [
        {
            "week": 1,
            "unit_title": "LLM Foundations & Structured Outputs",
            "focus_topics": ["Prompt architecture", "Temperature & sampling"],
            "learning_activities": ["Interactive notebook lab", "API integration workshop"],
            "deliverables": ["Structured JSON extractor script"],
        }
    ],
    "assignments": [
        {
            "title": "Schema-Validated Prompt Pipeline",
            "week": 2,
            "type": "Lab",
            "description": "Build a CLI tool that extracts structured metadata from technical documents.",
            "deliverables": ["Python module", "Pytest test suite"],
            "evaluation_criteria": ["Schema compliance", "Error handling", "Test coverage"],
        }
    ],
    "mini_projects": [
        {
            "title": "Domain Knowledge RAG Assistant",
            "unit_alignment": "Unit 2-3",
            "description": "Build and evaluate a citation-backed Q&A assistant over technical PDFs.",
            "objectives": ["Chunk and index documents", "Measure groundedness"],
            "tech_stack": ["Python", "FastAPI", "SQLite"],
            "milestones": ["Ingestion pipeline", "Evaluation harness", "Demo UI"],
        }
    ],
    "industry_skills": {
        "technical_skills": ["Prompt Engineering", "RAG Architecture", "LLM Evaluation"],
        "tools_and_frameworks": ["FastAPI", "Groq API", "Pydantic", "SQLite"],
        "soft_skills": ["Technical Documentation", "System Trade-off Analysis"],
        "target_roles": ["AI Engineer", "Applied ML Engineer"],
    },
}


@pytest.fixture()
def isolated_db(tmp_path, monkeypatch):
    db_file = tmp_path / "test_curriculum.db"
    monkeypatch.setenv("CURRICULUM_DB_PATH", str(db_file))
    return db_file


def test_health_endpoint(isolated_db, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "")
    client = TestClient(app)
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["groq_configured"] is False


def test_generate_requires_api_key(isolated_db, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "")
    client = TestClient(app)
    res = client.post(
        "/api/generate",
        json={
            "course_title": "Applied Generative AI",
            "target_audience": "Software Engineers",
            "difficulty_level": "Intermediate",
            "duration_weeks": 8,
            "weekly_hours": 6,
        },
    )
    assert res.status_code == 400
    assert "GROQ_API_KEY" in res.json()["detail"]


def test_generate_saves_to_sqlite_and_lists_history(isolated_db, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "gsk_test_fake_key")

    mock_message = MagicMock()
    mock_message.content = json.dumps(SAMPLE_CURRICULUM_DICT)
    mock_choice = MagicMock()
    mock_choice.message = mock_message
    mock_completion = MagicMock()
    mock_completion.choices = [mock_choice]

    mock_client = MagicMock()
    mock_client.chat.completions.create.return_value = mock_completion

    with patch("app.groq_service.Groq", return_value=mock_client):
        client = TestClient(app)
        res = client.post(
            "/api/generate",
            json={
                "course_title": "Applied Generative AI Engineering",
                "target_audience": "Software Engineers",
                "difficulty_level": "Intermediate",
                "duration_weeks": 8,
                "weekly_hours": 6,
                "prerequisites": "Python",
                "focus_areas": "RAG and evaluation",
            },
        )

    assert res.status_code == 201
    data = res.json()
    assert data["id"] == 1
    assert data["overview"]["title"] == "Applied Generative AI Engineering"
    assert len(data["learning_outcomes"]) == 2
    assert len(data["units"]) == 1
    assert len(data["weekly_schedule"]) == 1
    assert len(data["assignments"]) == 1
    assert len(data["mini_projects"]) == 1
    assert "Prompt Engineering" in data["industry_skills"]["technical_skills"]

    # Verify SQLite row directly
    conn = sqlite3.connect(str(isolated_db))
    rows = conn.execute("SELECT id, course_title, duration_weeks FROM curricula").fetchall()
    conn.close()
    assert len(rows) == 1
    assert rows[0] == (1, "Applied Generative AI Engineering", 8)

    # Verify list, detail, and delete endpoints
    list_res = client.get("/api/curricula")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    get_res = client.get("/api/curricula/1")
    assert get_res.status_code == 200
    assert get_res.json()["id"] == 1

    del_res = client.delete("/api/curricula/1")
    assert del_res.status_code == 204
    assert client.get("/api/curricula/1").status_code == 404
