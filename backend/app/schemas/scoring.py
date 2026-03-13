from pydantic import BaseModel
from typing import Optional, List


class ScoreOverrideRequest(BaseModel):
    total_score: Optional[float] = None
    experience_score: Optional[float] = None
    skills_score: Optional[float] = None
    stability_score: Optional[float] = None
    communication_score: Optional[float] = None
    role_fit_score: Optional[float] = None
    override_reason: str


class CalculateScoresRequest(BaseModel):
    role_id: Optional[int] = None  # None = all roles


class RankingItem(BaseModel):
    rank: int
    candidate_id: int
    full_name: Optional[str]
    email: Optional[str]
    role_name: Optional[str]
    total_score: float
    experience_score: float
    skills_score: float
    stability_score: float
    communication_score: float
    role_fit_score: float
    is_shortlisted: bool
    is_manual_override: bool


class RankingsResponse(BaseModel):
    items: List[RankingItem]
    total: int
    shortlisted_count: int


class ScoreCalculationResult(BaseModel):
    calculated: int
    failed: int
    message: str
