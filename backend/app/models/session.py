import uuid
from sqlalchemy import Column, Integer, String, Boolean, Text, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


def generate_uuid():
    return str(uuid.uuid4())


class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    role_id = Column(Integer, ForeignKey("job_roles.id"), nullable=True)
    current_stage = Column(String(50), default="greeting")
    stage_data = Column(Text, default="{}")  # JSON blob tracking partial field collection
    is_complete = Column(Boolean, default=False)
    # NOTE: candidate is looked up via candidates.session_id (no circular FK here)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    role = relationship("JobRole", back_populates="chat_sessions")
    messages = relationship("ChatMessage", back_populates="session", order_by="ChatMessage.id")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(36), ForeignKey("chat_sessions.id"), nullable=False)
    role = Column(String(10), nullable=False)  # "bot" or "user"
    content = Column(Text, nullable=False)
    stage = Column(String(50), nullable=True)
    message_metadata = Column(Text, default="{}")  # JSON
    created_at = Column(DateTime, server_default=func.now())

    session = relationship("ChatSession", back_populates="messages")
