"""Pydantic schemas for curriculum generation requests, structured output, and DB records."""

from typing import List, Optional
from pydantic import BaseModel, Field


class CurriculumRequest(BaseModel):
    course_title: str = Field(..., min_length=2, max_length=200, description="Course title or core subject")
    target_audience: str = Field(..., min_length=2, max_length=200, description="Intended learner group")
    difficulty_level: str = Field(default="Intermediate", min_length=2, max_length=50)
    duration_weeks: int = Field(default=8, ge=1, le=52)
    weekly_hours: int = Field(default=6, ge=1, le=60)
    prerequisites: Optional[str] = Field(default="", max_length=500)
    focus_areas: Optional[str] = Field(default="", max_length=1000)
    college_syllabus: Optional[str] = Field(default=None, max_length=30000)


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
