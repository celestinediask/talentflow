import json
import re
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from ..models.stage_config import StageSettings, StageFieldConfig
from ..schemas.stage_config import (
    StageConfigOut, StageConfigUpdate, StageConfigCreate,
    StageFieldConfigOut, StageReorderItem,
)
from ..utils.helpers import safe_json_loads

router = APIRouter()

_RESERVED_STAGES = {
    "greeting", "role_specific", "closing", "completed",
}

_SYSTEM_STAGE_TYPES = {
    "personal_details": "field_collection",
    "education": "field_collection",
    "work_experience": "field_collection",
    "compensation": "field_collection",
    "career_stability": "field_collection",
    "typing_test": "typing_test",
    "document_upload": "document_upload",
}


def _label_fallback(stage: str, label: str) -> str:
    if label:
        return label
    return stage.replace("_", " ").title()


def _build_config_out(settings_row: StageSettings, fields) -> StageConfigOut:
    return StageConfigOut(
        stage=settings_row.stage,
        label=_label_fallback(settings_row.stage, settings_row.label or ""),
        stage_type=settings_row.stage_type or "field_collection",
        is_system=bool(settings_row.is_system),
        order_index=settings_row.order_index or 0,
        is_enabled=settings_row.is_enabled,
        settings=safe_json_loads(settings_row.settings_json or "{}", {}),
        fields=[
            StageFieldConfigOut(
                id=f.id,
                stage=f.stage,
                field_key=f.field_key,
                label=f.label,
                entity_type=f.entity_type,
                order_index=f.order_index,
                is_enabled=f.is_enabled,
                is_system=f.is_system,
            )
            for f in sorted(fields, key=lambda x: x.order_index)
        ],
    )


@router.get("/", response_model=List[StageConfigOut])
def list_stage_configs(db: Session = Depends(get_db)):
    rows = db.query(StageSettings).order_by(StageSettings.order_index).all()
    result = []
    for row in rows:
        fields = db.query(StageFieldConfig).filter(StageFieldConfig.stage == row.stage).all()
        result.append(_build_config_out(row, fields))
    return result


# PUT /reorder must come BEFORE PUT /{stage} to avoid being caught as a stage param
@router.put("/reorder", response_model=List[StageConfigOut])
def reorder_stages(items: List[StageReorderItem], db: Session = Depends(get_db)):
    for item in items:
        row = db.query(StageSettings).filter(StageSettings.stage == item.stage).first()
        if row:
            row.order_index = item.order_index
    db.commit()
    return list_stage_configs(db)


@router.post("/", response_model=StageConfigOut)
def create_stage(req: StageConfigCreate, db: Session = Depends(get_db)):
    slug = re.sub(r"[^a-z0-9_]", "", req.label.lower().replace(" ", "_"))
    if not slug:
        raise HTTPException(status_code=400, detail="Invalid stage name")
    if slug in _RESERVED_STAGES or slug in _SYSTEM_STAGE_TYPES:
        raise HTTPException(status_code=400, detail=f"Stage name '{slug}' is reserved")
    if db.query(StageSettings).filter(StageSettings.stage == slug).first():
        raise HTTPException(status_code=400, detail=f"Stage '{slug}' already exists")

    max_order = db.query(func.max(StageSettings.order_index)).scalar() or 0
    row = StageSettings(
        stage=slug,
        label=req.label.strip(),
        stage_type="field_collection",
        is_system=False,
        order_index=max_order + 1,
        is_enabled=True,
        settings_json="{}",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _build_config_out(row, [])


@router.put("/{stage}", response_model=StageConfigOut)
def update_stage_config(stage: str, req: StageConfigUpdate, db: Session = Depends(get_db)):
    settings_row = db.query(StageSettings).filter(StageSettings.stage == stage).first()
    if not settings_row:
        raise HTTPException(status_code=404, detail=f"Stage '{stage}' not found")

    if req.label is not None:
        settings_row.label = req.label
    if req.order_index is not None:
        settings_row.order_index = req.order_index
    if req.is_enabled is not None:
        settings_row.is_enabled = req.is_enabled
    if req.settings is not None:
        settings_row.settings_json = json.dumps(req.settings)

    if req.fields is not None:
        db.query(StageFieldConfig).filter(
            StageFieldConfig.stage == stage,
            StageFieldConfig.is_system == False,
        ).delete()

        for field_data in req.fields:
            if field_data.is_system:
                existing = db.query(StageFieldConfig).filter(
                    StageFieldConfig.stage == stage,
                    StageFieldConfig.field_key == field_data.field_key,
                    StageFieldConfig.is_system == True,
                ).first()
                if existing:
                    existing.label = field_data.label
                    existing.entity_type = field_data.entity_type
                    existing.order_index = field_data.order_index
                    existing.is_enabled = field_data.is_enabled
            else:
                db.add(StageFieldConfig(
                    stage=stage,
                    field_key=field_data.field_key,
                    label=field_data.label,
                    entity_type=field_data.entity_type,
                    order_index=field_data.order_index,
                    is_enabled=field_data.is_enabled,
                    is_system=False,
                ))

    db.commit()
    settings_row = db.query(StageSettings).filter(StageSettings.stage == stage).first()
    fields = db.query(StageFieldConfig).filter(StageFieldConfig.stage == stage).all()
    return _build_config_out(settings_row, fields)


@router.delete("/{stage}")
def delete_stage(stage: str, db: Session = Depends(get_db)):
    settings_row = db.query(StageSettings).filter(StageSettings.stage == stage).first()
    if not settings_row:
        raise HTTPException(status_code=404, detail="Stage not found")
    if settings_row.is_system:
        raise HTTPException(status_code=403, detail="System stages cannot be deleted")
    db.query(StageFieldConfig).filter(StageFieldConfig.stage == stage).delete()
    db.delete(settings_row)
    db.commit()
    return {"message": "Stage deleted"}
