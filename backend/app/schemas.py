"""Pydantic schemas for auth, curriculum generation, quizzes, and DB records."""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field


# --- Auth Schemas ---
class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=100)
    role: Literal["faculty", "student"] = "student"


class UserLoginRequest(BaseModel):
    email: str
    password: str


class UserPublic(BaseModel):
    id: int
    name: str
    email: str
    role: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


# --- Curriculum Schemas ---
class CurriculumRequest(BaseModel):
    course_title: str = Field(..., min_length=2, max_length=200)
    target_audience: str = Field(..., min_length=2, max_length=200)
    difficulty_level: str = Field(default="Intermediate", min_length=2, max_length=50)
    duration_weeks: int = Field(default=8, ge=1, le=52)
    weekly_hours: int = Field(default=6, ge=1, le=60)
    prerequisites: Optional[str] = Field(default="", max_length=500)
    focus_areas: Optional[str] = Field(default="", max_length=1000)
    college_syllabus: Optional[str] = Field(default=None, max_length=30000)
    role: Optional[str] = Field(default="student")


class Overview(BaseModel):
    title: str
    subtitle: str
    summary: str
    target_audience: str
    difficulty_level: str
    duration_weeks: int
    weekly_hours: int
    prerequisites: str
    teaching_methodology: str


class LearningOutcome(BaseModel):
    code: str
    outcome: str
    blooms_level: str


class Unit(BaseModel):
    unit_number: int
    title: str
    description: str
    estimated_hours: int
    topics: List[str] = Field(default_factory=list)


class WeeklyScheduleItem(BaseModel):
    week: int
    unit_title: str
    focus_topics: List[str] = Field(default_factory=list)
    learning_activities: List[str] = Field(default_factory=list)
    deliverables: List[str] = Field(default_factory=list)


class Assignment(BaseModel):
    title: str
    week: int
    type: str
    description: str
    deliverables: List[str] = Field(default_factory=list)
    evaluation_criteria: List[str] = Field(default_factory=list)


class MiniProject(BaseModel):
    title: str
    unit_alignment: str
    description: str
    objectives: List[str] = Field(default_factory=list)
    tech_stack: List[str] = Field(default_factory=list)
    milestones: List[str] = Field(default_factory=list)


class IndustrySkills(BaseModel):
    technical_skills: List[str] = Field(default_factory=list)
    tools_and_frameworks: List[str] = Field(default_factory=list)
    soft_skills: List[str] = Field(default_factory=list)
    target_roles: List[str] = Field(default_factory=list)


class CurriculumData(BaseModel):
    overview: Overview
    learning_outcomes: List[LearningOutcome] = Field(default_factory=list)
    units: List[Unit] = Field(default_factory=list)
    weekly_schedule: List[WeeklyScheduleItem] = Field(default_factory=list)
    assignments: List[Assignment] = Field(default_factory=list)
    mini_projects: List[MiniProject] = Field(default_factory=list)
    industry_skills: IndustrySkills


class CurriculumResponse(CurriculumData):
    id: int
    created_at: str


class CurriculumSummary(BaseModel):
    id: int
    course_title: str
    target_audience: str
    difficulty_level: str
    duration_weeks: int
    created_at: str


# --- Weekly Quiz Schemas ---
class QuizRequest(BaseModel):
    course_title: str
    week: int
    unit_title: str
    focus_topics: List[str] = Field(default_factory=list)
    difficulty_level: str = "Intermediate"


class QuizQuestion(BaseModel):
    question: str
    options: List[str]
    correct_answer: str
    explanation: str


class QuizResponse(BaseModel):
    week: int
    unit_title: str
    questions: List[QuizQuestion]
    mini_assignment: str


# --- Refinement & Syllabus Gap Analysis Schemas ---
class RefineRequest(BaseModel):
    instruction: str = Field(..., min_length=3, max_length=2000)


class GapAnalysisRequest(BaseModel):
    course_title: str = Field(..., min_length=2, max_length=200)
    college_syllabus: str = Field(..., min_length=5, max_length=30000)
    target_roles: Optional[str] = Field(default="", max_length=500)


class GapAnalysisResponse(BaseModel):
    alignment_score: int
    summary: str
    covered_skills: List[str] = Field(default_factory=list)
    missing_industry_skills: List[str] = Field(default_factory=list)
    recommended_additions: List[str] = Field(default_factory=list)

# --- AI Co-Pilot Refinement Schemas ---
class RefineRequest(BaseModel):
    instruction: str = Field(..., min_length=3, max_length=1000)


# --- Syllabus Gap / Industry Readiness Schemas ---
class GapAnalysisRequest(BaseModel):
    course_title: str = Field(..., min_length=2, max_length=200)
    target_role: str = Field(default="Software Engineer", min_length=2, max_length=150)
    syllabus_text: str = Field(..., min_length=20, max_length=30000)


class GapAnalysisResponse(BaseModel):
    readiness_score: int
    summary: str
    strengths: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    outdated_topics: List[str] = Field(default_factory=list)
    recommended_additions: List[str] = Field(default_factory=list)