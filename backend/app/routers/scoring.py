from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional

from ..database import get_db
from ..models import Candidate, CandidateScore, JobRole
from ..schemas.scoring import (
    ScoreOverrideRequest, CalculateScoresRequest,
    RankingItem, RankingsResponse, ScoreCalculationResult
)
from ..services.scoring_service import scoring_service
from ..services.profile_service import profile_service

router = APIRouter()


@router.post("/calculate", response_model=ScoreCalculationResult)
def calculate_scores(req: CalculateScoresRequest, db: Session = Depends(get_db)):
    query = db.query(Candidate).filter(Candidate.status == "completed")
    if req.role_id:
        query = query.filter(Candidate.role_id == req.role_id)
    candidates = query.all()

    calculated = 0
    failed = 0
    for candidate in candidates:
        try:
            # Generate profile if not exists
            if not candidate.profile:
                profile_service.generate_profile(db, candidate.id)
            # Score candidate
            scoring_service.score_candidate(db, candidate.id)
            calculated += 1
        except Exception as e:
            print(f"Failed to score candidate {candidate.id}: {e}")
            failed += 1

    # Recalculate rankings
    if calculated > 0:
        scoring_service.calculate_rankings(db, req.role_id)

    return ScoreCalculationResult(
        calculated=calculated,
        failed=failed,
        message=f"Scored {calculated} candidates. Rankings updated.",
    )


@router.post("/candidate/{candidate_id}")
def score_single_candidate(candidate_id: int, db: Session = Depends(get_db)):
    candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    if not candidate.profile:
        profile_service.generate_profile(db, candidate_id)

    score = scoring_service.score_candidate(db, candidate_id)
    scoring_service.calculate_rankings(db, candidate.role_id)

    return {"message": "Candidate scored successfully", "total_score": score.total_score if score else 0}


@router.put("/candidate/{candidate_id}/override")
def override_score(candidate_id: int, req: ScoreOverrideRequest, db: Session = Depends(get_db)):
    candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    override_data = {
        "total_score": req.total_score,
        "experience_score": req.experience_score,
        "skills_score": req.skills_score,
        "stability_score": req.stability_score,
        "communication_score": req.communication_score,
        "role_fit_score": req.role_fit_score,
    }

    score = scoring_service.manual_override(db, candidate_id, override_data, req.override_reason)
    return {"message": "Score overridden and rankings updated", "total_score": score.total_score if score else 0}


@router.get("/rankings", response_model=RankingsResponse)
def get_rankings(
    role_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(CandidateScore).join(Candidate).filter(
        Candidate.status.in_(["completed", "shortlisted"])
    )
    if role_id:
        query = query.filter(Candidate.role_id == role_id)

    scores = query.order_by(CandidateScore.rank.asc().nullslast()).all()

    items = []
    for s in scores:
        c = db.query(Candidate).filter(Candidate.id == s.candidate_id).first()
        role = db.query(JobRole).filter(JobRole.id == (c.role_id if c else None)).first()
        items.append(RankingItem(
            rank=s.rank or 999,
            candidate_id=s.candidate_id,
            full_name=c.full_name if c else None,
            email=c.email if c else None,
            role_name=role.name if role else None,
            total_score=s.total_score,
            experience_score=s.experience_score,
            skills_score=s.skills_score,
            stability_score=s.stability_score,
            communication_score=s.communication_score,
            role_fit_score=s.role_fit_score,
            is_shortlisted=s.is_shortlisted,
            is_manual_override=s.is_manual_override,
        ))

    shortlisted_count = sum(1 for s in scores if s.is_shortlisted)

    return RankingsResponse(items=items, total=len(items), shortlisted_count=shortlisted_count)
