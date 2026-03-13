from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime


class CandidateScoreOut(BaseModel):
    id: int
    total_score: float
    experience_score: float
    skills_score: float
    stability_score: float
    communication_score: float
    role_fit_score: float
    score_breakdown: Optional[Dict[str, Any]] = None
    is_manual_override: bool
    rank: Optional[int]
    is_shortlisted: bool

    class Config:
        from_attributes = True


class CandidateProfileOut(BaseModel):
    id: int
    personal_summary: Optional[str]
    professional_summary: Optional[str]
    education_summary: Optional[str]
    experience_summary: Optional[str]
    ai_observations: Optional[Dict[str, Any]] = None
    role_specific_answers: Optional[Dict[str, Any]] = None
    work_history: Optional[List[Dict[str, Any]]] = None

    class Config:
        from_attributes = True


class InterviewOut(BaseModel):
    id: int
    status: str
    scheduled_at: Optional[datetime]
    confirmation_sent: bool
    reminder_sent: bool

    class Config:
        from_attributes = True


class CandidateListItem(BaseModel):
    id: int
    full_name: Optional[str]
    email: Optional[str]
    phone: Optional[str]
    location: Optional[str]
    role_id: Optional[int]
    role_name: Optional[str] = None
    status: str
    total_experience_years: Optional[float]
    current_role: Optional[str]
    total_score: Optional[float] = None
    rank: Optional[int] = None
    is_shortlisted: Optional[bool] = None
    created_at: Optional[datetime]

    class Config:
        from_attributes = True


class CandidateDetail(BaseModel):
    id: int
    session_id: Optional[str]
    role_id: Optional[int]
    full_name: Optional[str]
    dob: Optional[str]
    email: Optional[str]
    phone: Optional[str]
    location: Optional[str]
    highest_qualification: Optional[str]
    institution: Optional[str]
    graduation_year: Optional[str]
    field_of_study: Optional[str]
    total_experience_years: Optional[float]
    current_company: Optional[str]
    current_role: Optional[str]
    current_role_duration: Optional[str]
    key_skills: Optional[List[str]] = None
    last_ctc: Optional[str]
    in_hand_salary: Optional[str]
    expected_ctc: Optional[str]
    notice_period: Optional[str]
    num_job_switches: Optional[int]
    reason_for_leaving: Optional[str]
    had_career_change: Optional[bool]
    typing_wpm: Optional[int]
    typing_accuracy: Optional[float]
    resume_path: Optional[str]
    status: str
    created_at: Optional[datetime]
    profile: Optional[CandidateProfileOut] = None
    score: Optional[CandidateScoreOut] = None
    interviews: Optional[List[InterviewOut]] = None

    class Config:
        from_attributes = True


class CandidateListResponse(BaseModel):
    items: List[CandidateListItem]
    total: int
    page: int
    per_page: int
    pages: int
