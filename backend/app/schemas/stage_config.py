from pydantic import BaseModel
from typing import List, Optional, Dict, Any


class StageFieldConfigOut(BaseModel):
    id: int
    stage: str
    field_key: str
    label: str
    entity_type: str
    order_index: int
    is_enabled: bool
    is_system: bool

    class Config:
        from_attributes = True


class StageFieldConfigUpdate(BaseModel):
    field_key: str
    label: str
    entity_type: str = "text"
    order_index: int = 0
    is_enabled: bool = True
    is_system: bool = True


class StageConfigOut(BaseModel):
    stage: str
    label: str
    stage_type: str
    is_system: bool
    order_index: int
    is_enabled: bool
    settings: Dict[str, Any] = {}
    fields: List[StageFieldConfigOut] = []


class StageConfigUpdate(BaseModel):
    label: Optional[str] = None
    order_index: Optional[int] = None
    is_enabled: Optional[bool] = None
    settings: Optional[Dict[str, Any]] = None
    fields: Optional[List[StageFieldConfigUpdate]] = None


class StageConfigCreate(BaseModel):
    label: str


class StageReorderItem(BaseModel):
    stage: str
    order_index: int
