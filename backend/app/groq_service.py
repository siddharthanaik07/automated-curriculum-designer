"""Groq API client wrapper for generating structured curriculum JSON."""

import json
import re
from groq import Groq

from .config import get_groq_api_key, get_groq_model
from .schemas import CurriculumData, CurriculumRequest


class MissingApiKeyError(RuntimeError):
    """Raised when GROQ_API_KEY is not configured."""


class CurriculumGenerationError(RuntimeError):
    """Raised when Groq fails to return valid structured curriculum JSON."""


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
    base_prompt = (
        f"Design a complete curriculum for the following course requirements:\n"
        f"- Course Title / Topic: {req.course_title}\n"
        f"- Target Audience: {req.target_audience}\n"
        f"- Difficulty Level: {req.difficulty_level}\n"
        f"- Duration: {req.duration_weeks} weeks\n"
        f"- Weekly Effort: {req.weekly_hours} hours/week\n"
        f"- Prerequisites: {prerequisites}\n"
        f"- Focus Areas & Goals: {focus_areas}\n"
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
    """Parse JSON string, stripping markdown code fences if present."""
    cleaned = raw_text.strip()
    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL | re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    return json.loads(cleaned)


def generate_curriculum(req: CurriculumRequest) -> CurriculumData:
    """Call the Groq API and return a validated CurriculumData instance."""
    api_key = get_groq_api_key()
    if not api_key or api_key == "your_groq_api_key_here":
        raise MissingApiKeyError(
            "GROQ_API_KEY is not configured. Add a valid key to backend/.env and restart or retry."
        )

    model = get_groq_model()
    client = Groq(api_key=api_key)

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
        payload = _extract_json_object(content)
        return CurriculumData.model_validate(payload)
    except Exception as exc:
        raise CurriculumGenerationError(f"Failed to validate structured curriculum JSON: {exc}") from exc
