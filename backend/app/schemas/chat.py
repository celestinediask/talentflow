from pydantic import BaseModel
from typing import Optional, Any, Dict, List
from datetime import datetime


class StartChatRequest(BaseModel):
    role_id: Optional[int] = None


class ChatMessageRequest(BaseModel):
    session_id: str
    content: str
    message_type: Optional[str] = "text"  # "text", "typing_result", "file_uploaded"
    message_metadata: Optional[Dict[str, Any]] = None


class SpecialAction(BaseModel):
    type: str  # "typing_test", "file_upload", "calendly_embed", "complete"
    payload: Optional[Dict[str, Any]] = None


class ChatMessageResponse(BaseModel):
    id: int
    session_id: str
    role: str
    content: str
    stage: Optional[str] = None
    message_metadata: Optional[Dict[str, Any]] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ChatResponse(BaseModel):
    message: ChatMessageResponse
    special_action: Optional[SpecialAction] = None
    session_complete: bool = False


class StartChatResponse(BaseModel):
    session_id: str
    message: ChatMessageResponse
    special_action: Optional[SpecialAction] = None
    available_roles: Optional[List[Dict[str, Any]]] = None


class SessionHistoryResponse(BaseModel):
    session_id: str
    role_id: Optional[int]
    current_stage: str
    is_complete: bool
    messages: List[ChatMessageResponse]
