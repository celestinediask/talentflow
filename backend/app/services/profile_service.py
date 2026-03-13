import json
from typing import Optional
from sqlalchemy.orm import Session

from ..models import Candidate, CandidateProfile, JobRole, ChatMessage
from ..utils.helpers import safe_json_loads, safe_json_dumps
from .ai_service import get_ai_service


class ProfileService:
    def generate_profile(self, db: Session, candidate_id: int) -> Optional[CandidateProfile]:
        candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
        if not candidate:
            return None

        ai = get_ai_service()
        role = db.query(JobRole).filter(JobRole.id == candidate.role_id).first()
        key_skills = safe_json_loads(candidate.key_skills, [])

        candidate_data = {
            "full_name": candidate.full_name,
            "email": candidate.email,
            "phone": candidate.phone,
            "location": candidate.location,
            "dob": candidate.dob,
            "highest_qualification": candidate.highest_qualification,
            "institution": candidate.institution,
            "graduation_year": candidate.graduation_year,
            "field_of_study": candidate.field_of_study,
            "total_experience_years": candidate.total_experience_years,
            "current_company": candidate.current_company,
            "current_role": candidate.current_role,
            "current_role_duration": candidate.current_role_duration,
            "key_skills": key_skills,
            "last_ctc": candidate.last_ctc,
            "in_hand_salary": candidate.in_hand_salary,
            "expected_ctc": candidate.expected_ctc,
            "notice_period": candidate.notice_period,
            "num_job_switches": candidate.num_job_switches,
            "reason_for_leaving": candidate.reason_for_leaving,
            "had_career_change": candidate.had_career_change,
            "role_name": role.name if role else "Unknown",
        }

        personal_summary = ai.generate_profile_summary(candidate_data, "personal")
        professional_summary = ai.generate_profile_summary(candidate_data, "professional")
        education_summary = ai.generate_profile_summary(candidate_data, "education")
        experience_summary = ai.generate_profile_summary(candidate_data, "experience")

        # Collect role-specific answers
        role_specific_answers = {}
        if candidate.session_id:
            bot_msgs = db.query(ChatMessage).filter(
                ChatMessage.session_id == candidate.session_id,
                ChatMessage.stage == "role_specific",
                ChatMessage.role == "bot",
            ).all()
            user_msgs = db.query(ChatMessage).filter(
                ChatMessage.session_id == candidate.session_id,
                ChatMessage.stage == "role_specific",
                ChatMessage.role == "user",
            ).all()
            for i, (bm, um) in enumerate(zip(bot_msgs, user_msgs)):
                role_specific_answers[f"q{i+1}"] = {"question": bm.content, "answer": um.content}

        ai_observations = {
            "communication_style": "professional" if len(professional_summary) > 50 else "brief",
            "experience_level": "senior" if (candidate.total_experience_years or 0) >= 5 else "junior",
            "stability_indicator": "stable" if (candidate.num_job_switches or 0) <= 2 else "frequent_changer",
            "typing_performance": f"{candidate.typing_wpm or 0} WPM, {round((candidate.typing_accuracy or 0)*100)}% accuracy",
        }

        profile = db.query(CandidateProfile).filter(CandidateProfile.candidate_id == candidate_id).first()
        if not profile:
            profile = CandidateProfile(candidate_id=candidate_id)
            db.add(profile)

        profile.personal_summary = personal_summary
        profile.professional_summary = professional_summary
        profile.education_summary = education_summary
        profile.experience_summary = experience_summary
        profile.ai_observations = safe_json_dumps(ai_observations)
        profile.role_specific_answers = safe_json_dumps(role_specific_answers)
        profile.work_history = safe_json_dumps([])

        db.commit()
        db.refresh(profile)
        return profile


profile_service = ProfileService()
