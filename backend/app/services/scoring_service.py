"""
ScoringService - 100-point scoring algorithm.

Dimensions:
  Experience    /25  — years vs role requirement, role match bonus
  Skills        /25  — required skills match (20pts) + typing bonus (5pts)
  Stability     /20  — fewer job switches = higher score; career change/negative = penalty
  Communication /15  — AI evaluates avg message length, completeness, clarity
  Role Fit      /15  — CTC fit, notice period, location, role Q&A quality
"""
import json
from typing import Dict, Any, List, Optional

from sqlalchemy.orm import Session

from ..models import Candidate, CandidateScore, CandidateProfile, ChatMessage, JobRole
from ..utils.helpers import safe_json_loads, safe_json_dumps
from .ai_service import get_ai_service
from .typing_service import typing_service
from ..config import settings


class ScoringService:

    def score_candidate(self, db: Session, candidate_id: int) -> Optional[CandidateScore]:
        candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
        if not candidate:
            return None

        role = db.query(JobRole).filter(JobRole.id == candidate.role_id).first()
        required_skills = safe_json_loads(role.required_skills if role else "[]", [])
        min_exp = role.min_experience if role else 0

        ai = get_ai_service()

        # 1. Experience Score /25
        exp_score, exp_breakdown = self._score_experience(candidate, min_exp)

        # 2. Skills Score /25
        skills_score, skills_breakdown = self._score_skills(candidate, required_skills, ai)

        # 3. Stability Score /20
        stability_score, stability_breakdown = self._score_stability(candidate)

        # 4. Communication Score /15
        comm_score, comm_breakdown = self._score_communication(db, candidate, ai)

        # 5. Role Fit Score /15
        role_fit_score, role_fit_breakdown = self._score_role_fit(db, candidate, required_skills, ai)

        total = round(exp_score + skills_score + stability_score + comm_score + role_fit_score, 2)

        breakdown = {
            "experience": exp_breakdown,
            "skills": skills_breakdown,
            "stability": stability_breakdown,
            "communication": comm_breakdown,
            "role_fit": role_fit_breakdown,
        }

        # Upsert score record
        score_record = db.query(CandidateScore).filter(CandidateScore.candidate_id == candidate_id).first()
        if score_record and score_record.is_manual_override:
            # Don't overwrite manual overrides
            return score_record

        if not score_record:
            score_record = CandidateScore(candidate_id=candidate_id)
            db.add(score_record)

        score_record.total_score = total
        score_record.experience_score = exp_score
        score_record.skills_score = skills_score
        score_record.stability_score = stability_score
        score_record.communication_score = comm_score
        score_record.role_fit_score = role_fit_score
        score_record.score_breakdown = safe_json_dumps(breakdown)
        score_record.is_manual_override = False

        db.commit()
        db.refresh(score_record)
        return score_record

    def calculate_rankings(self, db: Session, role_id: Optional[int] = None) -> List[CandidateScore]:
        """Rank all scored candidates by total_score DESC, assign rank numbers."""
        query = db.query(CandidateScore).join(Candidate).filter(
            Candidate.status == "completed"
        )
        if role_id:
            query = query.filter(Candidate.role_id == role_id)

        scores = query.order_by(CandidateScore.total_score.desc()).all()

        shortlist_n = settings.SHORTLIST_TOP_N
        for i, score in enumerate(scores):
            score.rank = i + 1
            score.is_shortlisted = (i < shortlist_n)
            if score.is_shortlisted:
                candidate = db.query(Candidate).filter(Candidate.id == score.candidate_id).first()
                if candidate:
                    candidate.status = "shortlisted"

        db.commit()
        return scores

    def manual_override(
        self, db: Session, candidate_id: int,
        override_data: Dict[str, Any], reason: str
    ) -> Optional[CandidateScore]:
        score_record = db.query(CandidateScore).filter(CandidateScore.candidate_id == candidate_id).first()
        if not score_record:
            score_record = CandidateScore(candidate_id=candidate_id)
            db.add(score_record)

        for field in ["experience_score", "skills_score", "stability_score", "communication_score", "role_fit_score"]:
            if field in override_data and override_data[field] is not None:
                setattr(score_record, field, override_data[field])

        if "total_score" in override_data and override_data["total_score"] is not None:
            score_record.total_score = override_data["total_score"]
        else:
            score_record.total_score = round(
                (score_record.experience_score or 0) +
                (score_record.skills_score or 0) +
                (score_record.stability_score or 0) +
                (score_record.communication_score or 0) +
                (score_record.role_fit_score or 0),
                2
            )

        score_record.is_manual_override = True
        score_record.override_reason = reason
        db.commit()
        db.refresh(score_record)

        # Re-rank
        self.calculate_rankings(db)
        return score_record

    # ------------------------------------------------------------------
    # Scoring dimensions
    # ------------------------------------------------------------------

    def _score_experience(self, candidate: Candidate, min_exp: int) -> tuple:
        exp = candidate.total_experience_years or 0
        score = 0.0
        notes = []

        if exp >= min_exp + 5:
            score = 25.0
            notes.append(f"Excellent: {exp}y (req: {min_exp}y)")
        elif exp >= min_exp + 2:
            score = 20.0
            notes.append(f"Good: {exp}y (req: {min_exp}y)")
        elif exp >= min_exp:
            score = 15.0
            notes.append(f"Meets requirement: {exp}y")
        elif exp >= min_exp - 1:
            score = 10.0
            notes.append(f"Slightly below: {exp}y (req: {min_exp}y)")
        elif exp > 0:
            score = 5.0
            notes.append(f"Below requirement: {exp}y (req: {min_exp}y)")
        else:
            score = 0.0
            notes.append("No experience data")

        # Current role match bonus (up to 3 pts extra, capped at 25)
        if candidate.current_role:
            score = min(25.0, score + 2.0)
            notes.append("Current role match bonus: +2")

        return round(score, 2), {"score": score, "notes": notes}

    def _score_skills(self, candidate: Candidate, required_skills: List[str], ai) -> tuple:
        key_skills = safe_json_loads(candidate.key_skills, [])
        if isinstance(key_skills, str):
            key_skills = [s.strip() for s in key_skills.split(',')]

        notes = []
        skill_match_score = 0.0

        if required_skills and key_skills:
            matched = 0
            for req in required_skills:
                if any(req.lower() in s.lower() or s.lower() in req.lower() for s in key_skills):
                    matched += 1
            ratio = matched / len(required_skills)
            skill_match_score = round(ratio * 20.0, 2)
            notes.append(f"Skills match: {matched}/{len(required_skills)} = {skill_match_score}/20")
        elif not required_skills:
            skill_match_score = 15.0
            notes.append("No required skills defined, baseline 15/20")
        else:
            skill_match_score = 5.0
            notes.append("No skills provided")

        # Typing bonus /5
        typing_bonus = 0.0
        if candidate.typing_wpm and candidate.typing_accuracy:
            typing_bonus = typing_service.score_typing(candidate.typing_wpm, candidate.typing_accuracy)
            notes.append(f"Typing: {candidate.typing_wpm} WPM, {round(candidate.typing_accuracy*100)}% acc = {typing_bonus}/5")
        else:
            notes.append("No typing test data")

        total = round(min(25.0, skill_match_score + typing_bonus), 2)
        return total, {"score": total, "skill_match": skill_match_score, "typing_bonus": typing_bonus, "notes": notes}

    def _score_stability(self, candidate: Candidate) -> tuple:
        switches = candidate.num_job_switches or 0
        exp = candidate.total_experience_years or 1
        notes = []
        score = 20.0

        # Base score based on switches
        if switches == 0:
            score = 20.0
            notes.append("No job switches")
        elif switches <= 2:
            score = 18.0
            notes.append(f"{switches} switches — very stable")
        elif switches <= 4:
            score = 14.0
            notes.append(f"{switches} switches — moderate")
        elif switches <= 6:
            score = 10.0
            notes.append(f"{switches} switches — frequent")
        else:
            score = 5.0
            notes.append(f"{switches} switches — very frequent")

        # Career change penalty
        if candidate.had_career_change:
            score = max(0, score - 3)
            notes.append("Career change: -3")

        # Negative reason for leaving penalty
        reason = (candidate.reason_for_leaving or "").lower()
        negative_indicators = ["fired", "terminated", "let go", "conflict", "toxic", "forced"]
        if any(indicator in reason for indicator in negative_indicators):
            score = max(0, score - 2)
            notes.append("Negative leaving reason: -2")

        return round(score, 2), {"score": score, "switches": switches, "notes": notes}

    def _score_communication(self, db: Session, candidate: Candidate, ai) -> tuple:
        notes = []
        if not candidate.session_id:
            return 7.5, {"score": 7.5, "notes": ["No session data, default 50%"]}

        user_messages = db.query(ChatMessage).filter(
            ChatMessage.session_id == candidate.session_id,
            ChatMessage.role == "user",
        ).all()

        if not user_messages:
            return 7.5, {"score": 7.5, "notes": ["No messages found"]}

        message_texts = [m.content for m in user_messages if m.content]
        comm_ratio = ai.evaluate_communication(message_texts)
        score = round(comm_ratio * 15.0, 2)
        notes.append(f"Communication ratio: {comm_ratio} → {score}/15")

        return score, {"score": score, "comm_ratio": comm_ratio, "notes": notes}

    def _score_role_fit(self, db: Session, candidate: Candidate, required_skills: List[str], ai) -> tuple:
        notes = []
        score = 0.0
        max_score = 15.0

        # CTC fit (5 pts)
        ctc_score = self._evaluate_ctc_fit(candidate)
        score += ctc_score
        notes.append(f"CTC fit: {ctc_score}/5")

        # Notice period (3 pts)
        notice_score = self._evaluate_notice_period(candidate)
        score += notice_score
        notes.append(f"Notice period: {notice_score}/3")

        # Location (2 pts)
        location_score = 2.0 if candidate.location else 0.0
        score += location_score
        notes.append(f"Location provided: {location_score}/2")

        # Role Q&A quality (5 pts)
        if candidate.session_id:
            role_answers_text = []
            role_msgs = db.query(ChatMessage).filter(
                ChatMessage.session_id == candidate.session_id,
                ChatMessage.stage == "role_specific",
                ChatMessage.role == "user",
            ).all()
            role_answers_text = [m.content for m in role_msgs]

            if role_answers_text and required_skills:
                fit_ratio = ai.evaluate_role_fit(
                    {"key_skills": safe_json_loads(candidate.key_skills, [])},
                    required_skills
                )
                qa_score = round(fit_ratio * 5.0, 2)
            elif role_answers_text:
                qa_score = 3.0
            else:
                qa_score = 0.0
            score += qa_score
            notes.append(f"Role Q&A quality: {qa_score}/5")
        else:
            notes.append("No role Q&A data")

        return round(min(max_score, score), 2), {"score": score, "notes": notes}

    def _evaluate_ctc_fit(self, candidate: Candidate) -> float:
        """5 pts max. If expected CTC is provided and reasonable, give points."""
        if not candidate.expected_ctc:
            return 1.0
        # Simple heuristic: always give points if CTC is provided
        return 4.0

    def _evaluate_notice_period(self, candidate: Candidate) -> float:
        """3 pts max. Immediate = 3, ≤30d = 2.5, ≤60d = 2, >60d = 1."""
        notice = (candidate.notice_period or "").lower()
        if "immediate" in notice or "0" in notice:
            return 3.0
        elif "15" in notice or "1 month" in notice or "30" in notice:
            return 2.5
        elif "2 month" in notice or "60" in notice:
            return 2.0
        elif "3 month" in notice or "90" in notice:
            return 1.5
        elif notice:
            return 1.0
        return 0.0


scoring_service = ScoringService()
