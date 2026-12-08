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

# --- Classroom & Enrollment Schemas ---
class ClassroomCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    subject: str = Field(..., min_length=2, max_length=120)


class ClassroomJoin(BaseModel):
    join_code: str = Field(..., min_length=4, max_length=12)


class ClassroomPostCurriculum(BaseModel):
    curriculum_id: int


class ClassroomResponse(BaseModel):
    id: int
    name: str
    subject: str
    join_code: str
    teacher_id: int
    teacher_name: str
    student_count: int = 0
    curricula_count: int = 0
    created_at: str
# --- Progress & Analytics Schemas ---
class WeekProgressUpdate(BaseModel):
    curriculum_id: int
    week_number: int
    completed: Optional[bool] = None
    quiz_score: Optional[int] = None
    quiz_total: Optional[int] = None


class WeekProgressResponse(BaseModel):
    curriculum_id: int
    week_number: int
    completed: bool
    quiz_score: Optional[int] = None
    quiz_total: Optional[int] = None
    updated_at: str


class StudentAnalyticsItem(BaseModel):
    student_id: int
    student_name: str
    student_email: str
    completed_weeks: int
    total_weeks: int
    completion_pct: float
    avg_quiz_pct: Optional[float] = None


class ClassroomAnalyticsResponse(BaseModel):
    classroom_id: int
    students: List[StudentAnalyticsItem]
    week_averages: List[dict]


# --- Roster & Announcements Schemas ---
class RosterStudent(BaseModel):
    student_id: int
    name: str
    email: str
    joined_at: str


class AnnouncementCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=150)
    content: str = Field(..., min_length=2, max_length=2000)


class AnnouncementResponse(BaseModel):
    id: int
    classroom_id: int
    teacher_name: str
    title: str
    content: str
    created_at: str


# --- AI Tutor & Study Tools Schemas ---
class TutorRequest(BaseModel):
    course_title: str
    week_number: int
    week_topic: str
    difficulty_level: str = "Intermediate"
    question: str = Field(..., min_length=2, max_length=1000)


class TutorResponse(BaseModel):
    answer: str


class StudyToolRequest(BaseModel):
    course_title: str
    week_number: int
    week_topic: str
    key_concepts: List[str] = Field(default_factory=list)
    difficulty_level: str = "Intermediate"


class FlashcardItem(BaseModel):
    front: str
    back: str


class FlashcardsResponse(BaseModel):
    cards: List[FlashcardItem]


class RevisionSheetResponse(BaseModel):
    summary: str
    key_definitions: List[str]
    exam_questions: List[str]


# --- Assignment & Submission Schemas ---
class AssignmentGenerateRequest(BaseModel):
    classroom_id: int
    curriculum_id: int
    unit_number: int
    unit_title: str
    topics: List[str] = Field(default_factory=list)
    difficulty_level: str = "Intermediate"


class AssignmentResponse(BaseModel):
    id: int
    classroom_id: int
    curriculum_id: int
    unit_number: int
    title: str
    problem_statement: str
    guidelines: List[str]
    rubric: List[str]
    created_at: str
    submission_count: int = 0


class SubmissionCreate(BaseModel):
    submission_url: str = Field(..., min_length=4, max_length=500)
    notes: Optional[str] = ""


class SubmissionResponse(BaseModel):
    id: int
    assignment_id: int
    student_id: int
    student_name: str
    submission_url: str
    notes: str
    submitted_at: str