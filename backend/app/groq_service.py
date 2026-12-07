"""Groq API client wrapper for generating structured curricula and weekly quizzes."""

import json
import re
from groq import Groq

from .config import get_groq_api_key, get_groq_model
from .schemas import CurriculumData, CurriculumRequest, QuizRequest, QuizResponse


class MissingApiKeyError(RuntimeError):
    """Raised when GROQ_API_KEY is not configured."""


class CurriculumGenerationError(RuntimeError):
    """Raised when Groq fails to return valid structured JSON."""


SYSTEM_PROMPT = """You are an expert academic curriculum architect and industry instructional designer.
Design a cohesive, practical, industry-aligned course curriculum tailored to the user's requirements.

Return ONLY valid JSON matching this exact structure (all keys required):
{
  "overview": {
    "title": "string",
    "subtitle": "string",
    "summary": "string (2-4 concise sentences)",
    "target_audience": "string",
    "difficulty_level": "string",
    "duration_weeks": integer,
    "weekly_hours": integer,
    "prerequisites": "string",
    "teaching_methodology": "string"
  },
  "learning_outcomes": [
    {
      "code": "LO1",
      "outcome": "Measurable outcome statement",
      "blooms_level": "Analyze | Apply | Evaluate | Create | Understand"
    }
  ],
  "units": [
    {
      "unit_number": 1,
      "title": "string",
      "description": "string",
      "estimated_hours": integer,
      "topics": ["string"]
    }
  ],
  "weekly_schedule": [
    {
      "week": 1,
      "unit_title": "string",
      "focus_topics": ["string"],
      "learning_activities": ["string"],
      "deliverables": ["string"]
    }
  ],
  "assignments": [
    {
      "title": "string",
      "week": integer,
      "type": "Lab | Problem Set | Case Study | Code Review | Quiz",
      "description": "string",
      "deliverables": ["string"],
      "evaluation_criteria": ["string"]
    }
  ],
  "mini_projects": [
    {
      "title": "string",
      "unit_alignment": "string",
      "description": "string",
      "objectives": ["string"],
      "tech_stack": ["string"],
      "milestones": ["string"]
    }
  ],
  "industry_skills": {
    "technical_skills": ["string"],
    "tools_and_frameworks": ["string"],
    "soft_skills": ["string"],
    "target_roles": ["string"]
  }
}

Guidelines:
- Generate 5-7 measurable learning outcomes using Bloom's taxonomy.
- Create 4-6 logical units whose estimated_hours sum sensibly to duration_weeks * weekly_hours.
- Generate exactly one weekly_schedule entry per week from week 1 through duration_weeks.
- Include at least 3-5 practical assignments and 2-3 substantial mini-projects aligned with industry workflows.
- Ensure all fields are non-empty and realistic."""


def _build_user_prompt(req: CurriculumRequest) -> str:
    prerequisites = req.prerequisites.strip() if req.prerequisites else "None specified (adapt to difficulty level)"
    focus_areas = req.focus_areas.strip() if req.focus_areas else "Balanced theory, hands-on labs, and real-world industry practices"
    role_guidance = (
        "Tailor the teaching_methodology, learning_activities, and evaluation_criteria for COLLEGE FACULTY (include lecture delivery tips and grading rubrics)."
        if req.role == "faculty"
        else "Tailor the teaching_methodology and learning_activities for SELF-STUDY STUDENTS (include practical study milestones and hands-on practice tips)."
    )

    base_prompt = (
        f"Design a complete curriculum for the following course requirements:\n"
        f"- Course Title / Topic: {req.course_title}\n"
        f"- Target Audience: {req.target_audience}\n"
        f"- Difficulty Level: {req.difficulty_level}\n"
        f"- Duration: {req.duration_weeks} weeks\n"
        f"- Weekly Effort: {req.weekly_hours} hours/week\n"
        f"- Prerequisites: {prerequisites}\n"
        f"- Focus Areas & Goals: {focus_areas}\n"
        f"- User Role Mode: {role_guidance}\n"
    )

    syllabus = req.college_syllabus.strip() if req.college_syllabus else ""
    if syllabus:
        base_prompt += (
            "\nSTRICT COLLEGE SYLLABUS REQUIREMENT:\n"
            "The user has provided an official College / Reference Syllabus below. You MUST follow these rules strictly:\n"
            "1. ONLY include topics that are explicitly present in the provided college syllabus.\n"
            "2. Do NOT add outside, extra, or deleted topics that are not in the provided syllabus.\n"
            "3. Build the unit-wise breakdown (units), weekly_schedule, learning_outcomes, assignments, and mini_projects strictly around the provided syllabus.\n\n"
            f"--- PROVIDED COLLEGE SYLLABUS ---\n{syllabus}\n--- END OF COLLEGE SYLLABUS ---\n"
        )

    return base_prompt


def _extract_json_object(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL | re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    return json.loads(cleaned)


def _get_groq_client() -> tuple[Groq, str]:
    api_key = get_groq_api_key()
    if not api_key or api_key == "your_groq_api_key_here":
        raise MissingApiKeyError(
            "GROQ_API_KEY is not configured. Add a valid key to backend/.env and restart or retry."
        )
    return Groq(api_key=api_key), get_groq_model()


def generate_curriculum(req: CurriculumRequest) -> CurriculumData:
    client, model = _get_groq_client()
    try:
        completion = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": _build_user_prompt(req)},
            ],
            response_format={"type": "json_object"},
            temperature=0.4,
            max_tokens=6000,
        )
    except Exception as exc:
        raise CurriculumGenerationError(f"Groq API request failed: {exc}") from exc

    content = completion.choices[0].message.content if completion.choices else None
    if not content:
        raise CurriculumGenerationError("Groq API returned an empty response.")

    try:
        return CurriculumData.model_validate(_extract_json_object(content))
    except Exception as exc:
        raise CurriculumGenerationError(f"Failed to validate structured curriculum JSON: {exc}") from exc


def generate_weekly_quiz(req: QuizRequest) -> QuizResponse:
    """Generate 5 MCQs and 1 mini-assignment for a specific curriculum week."""
    client, model = _get_groq_client()
    quiz_prompt = (
        f"Create a 5-question multiple-choice quiz and 1 practical mini-assignment for:\n"
        f"- Course: {req.course_title}\n"
        f"- Week {req.week}: {req.unit_title}\n"
        f"- Topics: {', '.join(req.focus_topics)}\n"
        f"- Difficulty: {req.difficulty_level}\n\n"
        'Return ONLY valid JSON matching this exact schema:\n'
        '{"week": ' + str(req.week) + ', "unit_title": "' + req.unit_title + '", '
        '"questions": [{"question": "string", "options": ["A", "B", "C", "D"], '
        '"correct_answer": "exact matching option text", "explanation": "brief explanation"}], '
        '"mini_assignment": "1-2 sentence hands-on task"}'
    )
    try:
        completion = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": "You are an academic assessment designer. Return only valid JSON."},
                {"role": "user", "content": quiz_prompt},
            ],
            response_format={"type": "json_object"},
            temperature=0.4,
            max_tokens=2000,
        )
        content = completion.choices[0].message.content
        return QuizResponse.model_validate(_extract_json_object(content))
    except Exception as exc:
        raise CurriculumGenerationError(f"Failed to generate weekly quiz: {exc}") from exc