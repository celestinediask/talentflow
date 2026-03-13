from sqlalchemy import Column, Integer, String, Boolean, Text, ForeignKey, Float, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(36), ForeignKey("chat_sessions.id"), nullable=True, unique=True)
    role_id = Column(Integer, ForeignKey("job_roles.id"), nullable=True)

    # Personal
    full_name = Column(String(200), nullable=True)
    dob = Column(String(20), nullable=True)
    email = Column(String(200), nullable=True, index=True)
    phone = Column(String(30), nullable=True)
    location = Column(String(200), nullable=True)

    # Education
    highest_qualification = Column(String(200), nullable=True)
    institution = Column(String(200), nullable=True)
    graduation_year = Column(String(10), nullable=True)
    field_of_study = Column(String(200), nullable=True)

    # Experience
    total_experience_years = Column(Float, nullable=True)
    current_company = Column(String(200), nullable=True)
    current_role = Column(String(200), nullable=True)
    current_role_duration = Column(String(50), nullable=True)
    key_skills = Column(Text, default="[]")  # JSON array

    # Compensation
    last_ctc = Column(String(50), nullable=True)
    in_hand_salary = Column(String(50), nullable=True)
    expected_ctc = Column(String(50), nullable=True)
    notice_period = Column(String(50), nullable=True)

    # Career Stability
    num_job_switches = Column(Integer, nullable=True)
    reason_for_leaving = Column(Text, nullable=True)
    had_career_change = Column(Boolean, nullable=True)

    # Typing test
    typing_wpm = Column(Integer, nullable=True)
    typing_accuracy = Column(Float, nullable=True)

    # Custom field answers (JSON dict keyed by field_key)
    custom_answers = Column(Text, default="{}")

    # Documents — primary path (first doc, kept for backward compat)
    resume_path = Column(String(500), nullable=True)
    # All collected document paths: {"resume": "/uploads/...", "cover_letter": "/uploads/..."}
    document_paths = Column(Text, default="{}")

    # Status
    status = Column(String(50), default="in_progress")  # in_progress, completed, shortlisted, rejected

    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    # Relationships
    role = relationship("JobRole", back_populates="candidates")
    # session relationship is viewonly — no back_populates needed since ChatSession.candidate was removed
    session = relationship("ChatSession", foreign_keys=[session_id], viewonly=True)
    profile = relationship("CandidateProfile", back_populates="candidate", uselist=False, cascade="all, delete-orphan")
    score = relationship("CandidateScore", back_populates="candidate", uselist=False, cascade="all, delete-orphan")
    interviews = relationship("Interview", back_populates="candidate", cascade="all, delete-orphan")


class CandidateProfile(Base):
    __tablename__ = "candidate_profiles"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.id"), nullable=False, unique=True)

    personal_summary = Column(Text, nullable=True)
    professional_summary = Column(Text, nullable=True)
    education_summary = Column(Text, nullable=True)
    experience_summary = Column(Text, nullable=True)
    ai_observations = Column(Text, default="{}")  # JSON
    role_specific_answers = Column(Text, default="{}")  # JSON
    work_history = Column(Text, default="[]")  # JSON array

    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    candidate = relationship("Candidate", back_populates="profile")
