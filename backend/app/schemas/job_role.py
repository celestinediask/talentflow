from pydantic import BaseModel
from typing import Optional, List


class RoleQuestionCreate(BaseModel):
    question_text: str
    question_key: str
    order_index: int = 0


class RoleQuestionOut(BaseModel):
    id: int
    question_text: str
    question_key: str
    order_index: int

    class Config:
        from_attributes = True


class JobRoleCreate(BaseModel):
    name: str
    slug: str
    required_skills: List[str] = []
    min_experience: int = 0
    description: str = ""
    is_active: bool = True
    questions: List[RoleQuestionCreate] = []


class JobRoleUpdate(BaseModel):
    name: Optional[str] = None
    required_skills: Optional[List[str]] = None
    min_experience: Optional[int] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None
    questions: Optional[List[RoleQuestionCreate]] = None


class JobRoleOut(BaseModel):
    id: int
    name: str
    slug: str
    required_skills: List[str]
    min_experience: int
    description: str
    is_active: bool
    questions: List[RoleQuestionOut] = []

    class Config:
        from_attributes = True
