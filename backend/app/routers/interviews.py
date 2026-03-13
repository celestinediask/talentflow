from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from ..database import get_db
from ..models import Interview, Candidate
from ..schemas.interview import InterviewCreate, InterviewUpdate, CalendlyWebhookPayload, InterviewResponse
from ..services.email_service import email_service

router = APIRouter()


@router.post("/", response_model=InterviewResponse)
def create_interview(req: InterviewCreate, db: Session = Depends(get_db)):
    candidate = db.query(Candidate).filter(Candidate.id == req.candidate_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    interview = Interview(
        candidate_id=req.candidate_id,
        calendly_event_uri=req.calendly_event_uri,
        scheduled_at=req.scheduled_at,
        notes=req.notes,
        status="scheduled" if req.scheduled_at else "pending",
    )
    db.add(interview)
    db.commit()
    db.refresh(interview)
    return interview


@router.get("/candidate/{candidate_id}", response_model=List[InterviewResponse])
def get_candidate_interviews(candidate_id: int, db: Session = Depends(get_db)):
    return db.query(Interview).filter(Interview.candidate_id == candidate_id).all()


@router.put("/{interview_id}", response_model=InterviewResponse)
def update_interview(interview_id: int, req: InterviewUpdate, db: Session = Depends(get_db)):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")

    if req.status:
        interview.status = req.status
    if req.notes:
        interview.notes = req.notes
    if req.scheduled_at:
        interview.scheduled_at = req.scheduled_at

    db.commit()
    db.refresh(interview)
    return interview


@router.post("/calendly-webhook")
async def calendly_webhook(payload: CalendlyWebhookPayload, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Handle Calendly event webhook."""
    event_type = payload.event
    event_payload = payload.payload

    if event_type == "invitee.created":
        # Extract candidate_id from custom answer (a1)
        questions_answers = event_payload.get("questions_and_answers", [])
        candidate_id = None
        for qa in questions_answers:
            if qa.get("position") == 0:
                try:
                    candidate_id = int(qa.get("answer", ""))
                except (ValueError, TypeError):
                    pass

        scheduled_at_str = event_payload.get("event", {}).get("start_time")
        event_uri = event_payload.get("event", {}).get("uri", "")

        scheduled_at = None
        if scheduled_at_str:
            try:
                scheduled_at = datetime.fromisoformat(scheduled_at_str.replace('Z', '+00:00'))
            except (ValueError, TypeError):
                pass

        if candidate_id:
            interview = Interview(
                candidate_id=candidate_id,
                calendly_event_uri=event_uri,
                scheduled_at=scheduled_at,
                status="scheduled",
            )
            db.add(interview)
            db.commit()

            # Send confirmation email in background
            candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
            if candidate and candidate.email:
                background_tasks.add_task(
                    email_service.send_interview_confirmation,
                    candidate.full_name or "Candidate",
                    candidate.email,
                    str(scheduled_at or "TBD"),
                )
            interview.confirmation_sent = True
            db.commit()

    elif event_type == "invitee.canceled":
        event_uri = event_payload.get("event", {}).get("uri", "")
        interview = db.query(Interview).filter(Interview.calendly_event_uri == event_uri).first()
        if interview:
            interview.status = "cancelled"
            db.commit()

    return {"status": "ok"}


@router.post("/{interview_id}/send-confirmation")
def send_confirmation(interview_id: int, db: Session = Depends(get_db)):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")

    candidate = db.query(Candidate).filter(Candidate.id == interview.candidate_id).first()
    if not candidate or not candidate.email:
        raise HTTPException(status_code=400, detail="Candidate has no email")

    sent = email_service.send_interview_confirmation(
        candidate.full_name or "Candidate",
        candidate.email,
        str(interview.scheduled_at or "TBD"),
    )
    interview.confirmation_sent = True
    db.commit()
    return {"sent": sent}


@router.post("/{interview_id}/send-reminder")
def send_reminder(interview_id: int, db: Session = Depends(get_db)):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")

    candidate = db.query(Candidate).filter(Candidate.id == interview.candidate_id).first()
    if not candidate or not candidate.email:
        raise HTTPException(status_code=400, detail="Candidate has no email")

    sent = email_service.send_interview_reminder(
        candidate.full_name or "Candidate",
        candidate.email,
        str(interview.scheduled_at or "TBD"),
    )
    interview.reminder_sent = True
    db.commit()
    return {"sent": sent}


@router.delete("/{interview_id}")
def delete_interview(interview_id: int, db: Session = Depends(get_db)):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    db.delete(interview)
    db.commit()
    return {"message": "Interview deleted"}
