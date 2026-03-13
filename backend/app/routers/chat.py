import os
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import Optional
import json

from ..database import get_db
from ..models import ChatSession, ChatMessage, JobRole
from ..schemas.chat import (
    StartChatRequest, ChatMessageRequest, ChatResponse,
    StartChatResponse, SessionHistoryResponse, ChatMessageResponse
)
from ..services.chat_engine import ChatEngine
from ..utils.helpers import safe_json_loads
from ..config import settings

router = APIRouter()


@router.post("/start", response_model=StartChatResponse)
def start_chat(req: StartChatRequest, db: Session = Depends(get_db)):
    engine = ChatEngine(db)
    session, greeting, special_action = engine.start_session(role_id=req.role_id)

    # Get first bot message
    msg = db.query(ChatMessage).filter(
        ChatMessage.session_id == session.id,
        ChatMessage.role == "bot"
    ).first()

    available_roles = None
    if not req.role_id:
        roles = db.query(JobRole).filter(JobRole.is_active == True).all()
        available_roles = [{"id": r.id, "name": r.name, "slug": r.slug} for r in roles]

    return StartChatResponse(
        session_id=session.id,
        message=_msg_to_schema(msg),
        special_action=special_action,
        available_roles=available_roles,
    )


@router.post("/message", response_model=ChatResponse)
def send_message(req: ChatMessageRequest, db: Session = Depends(get_db)):
    session = db.query(ChatSession).filter(ChatSession.id == req.session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    engine = ChatEngine(db)
    bot_reply, special_action, is_complete = engine.process_message(
        session_id=req.session_id,
        content=req.content,
        message_type=req.message_type or "text",
        message_metadata=req.message_metadata,
    )

    # Get the latest bot message
    bot_msg = db.query(ChatMessage).filter(
        ChatMessage.session_id == req.session_id,
        ChatMessage.role == "bot",
    ).order_by(ChatMessage.id.desc()).first()

    return ChatResponse(
        message=_msg_to_schema(bot_msg),
        special_action=special_action,
        session_complete=is_complete,
    )


@router.get("/{session_id}", response_model=SessionHistoryResponse)
def get_session(session_id: str, db: Session = Depends(get_db)):
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    messages = db.query(ChatMessage).filter(
        ChatMessage.session_id == session_id
    ).order_by(ChatMessage.id).all()

    return SessionHistoryResponse(
        session_id=session.id,
        role_id=session.role_id,
        current_stage=session.current_stage,
        is_complete=session.is_complete,
        messages=[_msg_to_schema(m) for m in messages],
    )


def _msg_to_schema(msg) -> ChatMessageResponse:
    if not msg:
        return ChatMessageResponse(id=0, session_id="", role="bot", content="", stage="")
    return ChatMessageResponse(
        id=msg.id,
        session_id=msg.session_id,
        role=msg.role,
        content=msg.content,
        stage=msg.stage,
        message_metadata=safe_json_loads(msg.message_metadata, {}),
        created_at=msg.created_at,
    )
