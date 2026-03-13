from sqlalchemy import Column, Integer, Float, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


class CandidateScore(Base):
    __tablename__ = "candidate_scores"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.id"), nullable=False, unique=True)

    total_score = Column(Float, default=0.0)
    experience_score = Column(Float, default=0.0)   # /25
    skills_score = Column(Float, default=0.0)        # /25
    stability_score = Column(Float, default=0.0)     # /20
    communication_score = Column(Float, default=0.0) # /15
    role_fit_score = Column(Float, default=0.0)      # /15

    score_breakdown = Column(Text, default="{}")  # JSON with details
    is_manual_override = Column(Boolean, default=False)
    override_reason = Column(Text, nullable=True)
    rank = Column(Integer, nullable=True)
    is_shortlisted = Column(Boolean, default=False)

    calculated_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    candidate = relationship("Candidate", back_populates="score")
