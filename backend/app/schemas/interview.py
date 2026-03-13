from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class InterviewCreate(BaseModel):
    candidate_id: int
    calendly_event_uri: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    notes: Optional[str] = None


class InterviewUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    scheduled_at: Optional[datetime] = None


class CalendlyWebhookPayload(BaseModel):
    event: str  # "invitee.created", "invitee.canceled"
    payload: dict


class InterviewResponse(BaseModel):
    id: int
    candidate_id: int
    calendly_event_uri: Optional[str]
    scheduled_at: Optional[datetime]
    status: str
    confirmation_sent: bool
    reminder_sent: bool
    created_at: Optional[datetime]

    class Config:
        from_attributes = True
