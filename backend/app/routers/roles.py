import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from ..models import JobRole, RoleQuestion
from ..schemas.job_role import JobRoleCreate, JobRoleUpdate, JobRoleOut
from ..utils.helpers import slugify, safe_json_loads

router = APIRouter()


def _role_to_schema(role: JobRole) -> JobRoleOut:
    return JobRoleOut(
        id=role.id,
        name=role.name,
        slug=role.slug,
        required_skills=safe_json_loads(role.required_skills, []),
        min_experience=role.min_experience,
        description=role.description or "",
        is_active=role.is_active,
        questions=[
            {"id": q.id, "question_text": q.question_text, "question_key": q.question_key, "order_index": q.order_index}
            for q in role.questions
        ],
    )


@router.get("/", response_model=List[JobRoleOut])
def list_roles(db: Session = Depends(get_db)):
    roles = db.query(JobRole).filter(JobRole.is_active == True).all()
    return [_role_to_schema(r) for r in roles]


@router.get("/all", response_model=List[JobRoleOut])
def list_all_roles(db: Session = Depends(get_db)):
    roles = db.query(JobRole).all()
    return [_role_to_schema(r) for r in roles]


@router.get("/{role_id}", response_model=JobRoleOut)
def get_role(role_id: int, db: Session = Depends(get_db)):
    role = db.query(JobRole).filter(JobRole.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    return _role_to_schema(role)


@router.post("/", response_model=JobRoleOut)
def create_role(req: JobRoleCreate, db: Session = Depends(get_db)):
    slug = req.slug or slugify(req.name)
    existing = db.query(JobRole).filter(JobRole.slug == slug).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Slug '{slug}' already exists")

    role = JobRole(
        name=req.name,
        slug=slug,
        required_skills=json.dumps(req.required_skills),
        min_experience=req.min_experience,
        description=req.description,
        is_active=req.is_active,
    )
    db.add(role)
    db.flush()

    for q in req.questions:
        db.add(RoleQuestion(
            role_id=role.id,
            question_text=q.question_text,
            question_key=q.question_key,
            order_index=q.order_index,
        ))

    db.commit()
    db.refresh(role)
    return _role_to_schema(role)


@router.put("/{role_id}", response_model=JobRoleOut)
def update_role(role_id: int, req: JobRoleUpdate, db: Session = Depends(get_db)):
    role = db.query(JobRole).filter(JobRole.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    if req.name is not None:
        role.name = req.name
    if req.required_skills is not None:
        role.required_skills = json.dumps(req.required_skills)
    if req.min_experience is not None:
        role.min_experience = req.min_experience
    if req.description is not None:
        role.description = req.description
    if req.is_active is not None:
        role.is_active = req.is_active

    if req.questions is not None:
        db.query(RoleQuestion).filter(RoleQuestion.role_id == role.id).delete()
        for q in req.questions:
            db.add(RoleQuestion(
                role_id=role.id,
                question_text=q.question_text,
                question_key=q.question_key,
                order_index=q.order_index,
            ))

    db.commit()
    db.refresh(role)
    return _role_to_schema(role)


@router.delete("/{role_id}")
def delete_role(role_id: int, db: Session = Depends(get_db)):
    role = db.query(JobRole).filter(JobRole.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    role.is_active = False
    db.commit()
    return {"message": "Role deactivated"}
