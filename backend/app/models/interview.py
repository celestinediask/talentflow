from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


class Interview(Base):
    __tablename__ = "interviews"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.id"), nullable=False)

    calendly_event_uri = Column(String(500), nullable=True)
    scheduled_at = Column(DateTime, nullable=True)
    status = Column(String(50), default="pending")  # pending, scheduled, completed, cancelled
    notes = Column(Text, nullable=True)

    confirmation_sent = Column(Boolean, default=False)
    reminder_sent = Column(Boolean, default=False)

    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    candidate = relationship("Candidate", back_populates="interviews")
