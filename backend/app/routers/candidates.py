from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from pydantic import BaseModel

from ..database import get_db
from ..models import Candidate, JobRole, CandidateScore, CandidateProfile
from ..schemas.candidate import CandidateListItem, CandidateDetail, CandidateListResponse
from ..utils.helpers import safe_json_loads, paginate

router = APIRouter()


@router.get("/", response_model=CandidateListResponse)
def list_candidates(
    role_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Candidate)

    if role_id:
        query = query.filter(Candidate.role_id == role_id)
    if status:
        query = query.filter(Candidate.status == status)
    if search:
        query = query.filter(
            (Candidate.full_name.ilike(f"%{search}%")) |
            (Candidate.email.ilike(f"%{search}%")) |
            (Candidate.current_company.ilike(f"%{search}%"))
        )

    query = query.order_by(Candidate.created_at.desc())
    items, total, pages = paginate(query, page, per_page)

    result_items = []
    for c in items:
        role = db.query(JobRole).filter(JobRole.id == c.role_id).first()
        score = db.query(CandidateScore).filter(CandidateScore.candidate_id == c.id).first()
        result_items.append(CandidateListItem(
            id=c.id,
            full_name=c.full_name,
            email=c.email,
            phone=c.phone,
            location=c.location,
            role_id=c.role_id,
            role_name=role.name if role else None,
            status=c.status,
            total_experience_years=c.total_experience_years,
            current_role=c.current_role,
            total_score=score.total_score if score else None,
            rank=score.rank if score else None,
            is_shortlisted=score.is_shortlisted if score else None,
            created_at=c.created_at,
        ))

    return CandidateListResponse(items=result_items, total=total, page=page, per_page=per_page, pages=pages)


@router.get("/{candidate_id}", response_model=CandidateDetail)
def get_candidate(candidate_id: int, db: Session = Depends(get_db)):
    c = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")

    key_skills = safe_json_loads(c.key_skills, [])

    profile_data = None
    if c.profile:
        profile_data = {
            "id": c.profile.id,
            "personal_summary": c.profile.personal_summary,
            "professional_summary": c.profile.professional_summary,
            "education_summary": c.profile.education_summary,
            "experience_summary": c.profile.experience_summary,
            "ai_observations": safe_json_loads(c.profile.ai_observations, {}),
            "role_specific_answers": safe_json_loads(c.profile.role_specific_answers, {}),
            "work_history": safe_json_loads(c.profile.work_history, []),
        }

    score_data = None
    if c.score:
        score_data = {
            "id": c.score.id,
            "total_score": c.score.total_score,
            "experience_score": c.score.experience_score,
            "skills_score": c.score.skills_score,
            "stability_score": c.score.stability_score,
            "communication_score": c.score.communication_score,
            "role_fit_score": c.score.role_fit_score,
            "score_breakdown": safe_json_loads(c.score.score_breakdown, {}),
            "is_manual_override": c.score.is_manual_override,
            "rank": c.score.rank,
            "is_shortlisted": c.score.is_shortlisted,
        }

    interviews_data = []
    for iv in (c.interviews or []):
        interviews_data.append({
            "id": iv.id,
            "status": iv.status,
            "scheduled_at": iv.scheduled_at,
            "confirmation_sent": iv.confirmation_sent,
            "reminder_sent": iv.reminder_sent,
        })

    return CandidateDetail(
        id=c.id,
        session_id=c.session_id,
        role_id=c.role_id,
        full_name=c.full_name,
        dob=c.dob,
        email=c.email,
        phone=c.phone,
        location=c.location,
        highest_qualification=c.highest_qualification,
        institution=c.institution,
        graduation_year=c.graduation_year,
        field_of_study=c.field_of_study,
        total_experience_years=c.total_experience_years,
        current_company=c.current_company,
        current_role=c.current_role,
        current_role_duration=c.current_role_duration,
        key_skills=key_skills,
        last_ctc=c.last_ctc,
        in_hand_salary=c.in_hand_salary,
        expected_ctc=c.expected_ctc,
        notice_period=c.notice_period,
        num_job_switches=c.num_job_switches,
        reason_for_leaving=c.reason_for_leaving,
        had_career_change=c.had_career_change,
        typing_wpm=c.typing_wpm,
        typing_accuracy=c.typing_accuracy,
        resume_path=c.resume_path,
        status=c.status,
        created_at=c.created_at,
        profile=profile_data,
        score=score_data,
        interviews=interviews_data,
    )


@router.delete("/{candidate_id}")
def delete_candidate(candidate_id: int, db: Session = Depends(get_db)):
    c = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    db.delete(c)
    db.commit()
    return {"message": f"Candidate {candidate_id} deleted"}


class BulkDeleteRequest(BaseModel):
    ids: List[int]


@router.post("/bulk-delete")
def bulk_delete_candidates(payload: BulkDeleteRequest, db: Session = Depends(get_db)):
    if not payload.ids:
        raise HTTPException(status_code=400, detail="No IDs provided")
    deleted = db.query(Candidate).filter(Candidate.id.in_(payload.ids)).all()
    for c in deleted:
        db.delete(c)
    db.commit()
    return {"deleted": len(deleted)}
