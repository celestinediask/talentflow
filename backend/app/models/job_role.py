from sqlalchemy import Column, Integer, String, Boolean, Text, ForeignKey
from sqlalchemy.orm import relationship
from ..database import Base


class JobRole(Base):
    __tablename__ = "job_roles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    slug = Column(String(200), unique=True, nullable=False, index=True)
    required_skills = Column(Text, default="[]")  # JSON array
    min_experience = Column(Integer, default=0)  # years
    is_active = Column(Boolean, default=True)
    description = Column(Text, default="")

    questions = relationship("RoleQuestion", back_populates="role", order_by="RoleQuestion.order_index")
    candidates = relationship("Candidate", back_populates="role")
    chat_sessions = relationship("ChatSession", back_populates="role")


class RoleQuestion(Base):
    __tablename__ = "role_questions"

    id = Column(Integer, primary_key=True, index=True)
    role_id = Column(Integer, ForeignKey("job_roles.id"), nullable=False)
    question_text = Column(Text, nullable=False)
    question_key = Column(String(100), nullable=False)
    order_index = Column(Integer, default=0)

    role = relationship("JobRole", back_populates="questions")
