from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse, Response
from sqlalchemy.orm import Session
from typing import Optional
import io

from ..database import get_db
from ..services.export_service import export_service

router = APIRouter()


@router.get("/candidates/csv")
def export_candidates_csv(
    role_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    csv_content = export_service.export_candidates_csv(db, role_id)
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=candidates.csv"},
    )


@router.get("/candidate/{candidate_id}/pdf")
def export_candidate_pdf(candidate_id: int, db: Session = Depends(get_db)):
    try:
        pdf_bytes = export_service.export_candidate_pdf(db, candidate_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=candidate_{candidate_id}.pdf"},
    )


@router.get("/rankings/pdf")
def export_rankings_pdf(
    role_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    pdf_bytes = export_service.export_rankings_pdf(db, role_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=rankings.pdf"},
    )
