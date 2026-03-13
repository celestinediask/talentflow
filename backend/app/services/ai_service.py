import re
import random
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional, Tuple
from ..config import settings


class AIServiceInterface(ABC):
    @abstractmethod
    def generate_bot_message(self, stage: str, field_key: str, context: Dict[str, Any]) -> str:
        pass

    @abstractmethod
    def extract_entity(self, user_input: str, entity_type: str) -> Tuple[Any, float]:
        """Returns (extracted_value, confidence 0-1)"""
        pass

    @abstractmethod
    def evaluate_communication(self, messages: List[str]) -> float:
        """Returns score 0-1"""
        pass

    @abstractmethod
    def generate_profile_summary(self, candidate_data: Dict[str, Any], summary_type: str) -> str:
        pass

    @abstractmethod
    def evaluate_role_fit(self, answers: Dict[str, Any], required_skills: List[str]) -> float:
        """Returns score 0-1"""
        pass


TYPING_SAMPLES = [
    "The quick brown fox jumps over the lazy dog near the river bank on a sunny afternoon in the park.",
    "Effective communication is the cornerstone of every successful professional relationship in the workplace.",
    "Technology continues to reshape the modern workplace with innovative tools and streamlined processes.",
    "Data-driven decision making helps organizations achieve better outcomes and sustainable long-term results.",
    "Collaboration between cross-functional teams leads to creative solutions and improved overall productivity.",
    "Strategic planning and consistent execution are essential skills for any growth-oriented business professional.",
]

BOT_MESSAGES = {
    "greeting": {
        "welcome": "Hello! I'm the HR Assistant. I'll be conducting your initial screening interview today. This should take about 15-20 minutes. Shall we begin?",
        "role_select": "Great! Which role are you applying for? Here are the available positions:\n{roles_list}",
        "role_confirm": "Excellent! You're applying for the **{role_name}** position. Let's get started with some basic information.",
    },
    "personal_details": {
        "full_name": "Could you please share your full name?",
        "dob": "Thank you, {name}! What is your date of birth? (DD/MM/YYYY format)",
        "email": "What is your email address?",
        "phone": "What is your phone number?",
        "location": "What is your current location (city, state)?",
        "complete": "Perfect! I've noted your personal details.",
    },
    "education": {
        "highest_qualification": "What is your highest educational qualification?",
        "institution": "Which institution did you attend?",
        "graduation_year": "What year did you graduate?",
        "field_of_study": "What was your field of study or major?",
        "complete": "Great, thank you for sharing your educational background!",
    },
    "work_experience": {
        "total_experience": "How many years of total work experience do you have?",
        "current_company": "What is the name of your current or most recent employer?",
        "current_role": "What is/was your job title or role there?",
        "current_duration": "How long have you been/were you in this role?",
        "key_skills": "What are your key technical and professional skills? Please list your top skills.",
        "complete": "Excellent! Thank you for sharing your work experience.",
    },
    "compensation": {
        "last_ctc": "What is/was your last drawn CTC (annual package)?",
        "in_hand_salary": "What is your current in-hand or take-home salary per month?",
        "expected_ctc": "What is your expected CTC for the new role?",
        "notice_period": "What is your current notice period?",
        "complete": "Got it, thank you!",
    },
    "career_stability": {
        "num_switches": "How many companies have you worked for in your career so far?",
        "reason_leaving": "What is your primary reason for looking for a new opportunity?",
        "career_change": "Have you ever made a significant career change (switching domains/industries)?",
        "complete": "Thank you for sharing that.",
    },
    "role_specific": {
        "intro": "I have a few questions specifically related to the **{role_name}** position.",
        "complete": "Wonderful! You've answered all the role-specific questions.",
    },
    "typing_test": {
        "intro": "We'd like to assess your typing speed and accuracy. A typing test widget will appear below. Click 'Start Test' when you're ready.",
        "complete": "Great job on the typing test!",
    },
    "document_upload": {
        "intro": "Please upload your resume (PDF or Word document, max 10MB).",
        "complete": "Document received, thank you!",
    },
    "closing": {
        "complete": "Thank you so much for your time, {name}! Your application for the **{role_name}** position has been received. Our HR team will review your profile and get back to you within 3-5 business days. Is there anything you'd like to ask?",
        "farewell": "Thank you for your question! We'll make sure to address it. Have a great day and best of luck!",
    },
}


class MockAIService(AIServiceInterface):
    def generate_bot_message(self, stage: str, field_key: str, context: Dict[str, Any]) -> str:
        stage_msgs = BOT_MESSAGES.get(stage, {})
        template = stage_msgs.get(field_key, f"Please provide your {field_key.replace('_', ' ')}.")
        try:
            return template.format(**context)
        except KeyError:
            return template

    def extract_entity(self, user_input: str, entity_type: str) -> Tuple[Any, float]:
        text = user_input.strip()

        if entity_type == "email":
            match = re.search(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', text)
            if match:
                return match.group(), 0.99
            return None, 0.0

        elif entity_type == "phone":
            clean = re.sub(r'[^\d+\-\s]', '', text)
            match = re.search(r'[\d\+][\d\s\-]{6,14}\d', clean)
            if match:
                return match.group().strip(), 0.95
            return None, 0.0

        elif entity_type == "date":
            match = re.search(r'\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}', text)
            if match:
                return match.group(), 0.9
            match = re.search(r'\b(19|20)\d{2}\b', text)
            if match:
                return match.group(), 0.7
            return text if text else None, 0.5

        elif entity_type == "year":
            match = re.search(r'\b(19|20)\d{2}\b', text)
            if match:
                return match.group(), 0.95
            return None, 0.0

        elif entity_type == "number":
            match = re.search(r'\d+(?:\.\d+)?', text)
            if match:
                return float(match.group()), 0.9
            return None, 0.0

        elif entity_type == "salary":
            match = re.search(r'(\d+(?:\.\d+)?)\s*(?:lpa|l|lakh)', text.lower())
            if match:
                return f"{match.group(1)} LPA", 0.95
            match = re.search(r'(\d+(?:,\d+)*(?:\.\d+)?)', text)
            if match:
                val = float(match.group(1).replace(',', ''))
                if val > 100000:
                    return f"{round(val/100000, 2)} LPA", 0.8
                return f"{val} LPA", 0.7
            return text if text else None, 0.4

        elif entity_type == "boolean":
            lower = text.lower()
            if re.search(r'\b(yes|yeah|yep|sure|absolutely|indeed|affirmative|correct|true)\b', lower):
                return True, 0.95
            if re.search(r'\b(no|nope|not|never|negative|false)\b', lower):
                return False, 0.95
            return None, 0.3

        elif entity_type == "skills_list":
            parts = re.split(r'[,;]|\band\b|\n', text)
            skills = [p.strip() for p in parts if p.strip() and len(p.strip()) > 1]
            return skills if skills else [text], 0.8

        elif entity_type == "notice_period":
            lower = text.lower()
            if re.search(r'immediate|\bno\s+notice\b|\b0\s*days?\b', lower):
                return "Immediate", 0.95
            match = re.search(r'(\d+)\s*(days?|months?)', lower)
            if match:
                return f"{match.group(1)} {match.group(2)}", 0.9
            return text if text else None, 0.5

        return text if text else None, 0.6

    def evaluate_communication(self, messages: List[str]) -> float:
        if not messages:
            return 0.5
        total_words = sum(len(m.split()) for m in messages)
        avg_words = total_words / len(messages)
        if avg_words >= 20:
            length_score = 1.0
        elif avg_words >= 10:
            length_score = 0.8
        elif avg_words >= 5:
            length_score = 0.6
        else:
            length_score = 0.4
        keywords = ['because', 'therefore', 'experience', 'worked', 'responsible', 'achieved', 'managed']
        kw_count = sum(1 for kw in keywords for m in messages if kw in m.lower())
        completeness = min(1.0, kw_count / (len(messages) * 2))
        return round(length_score * 0.6 + completeness * 0.4, 2)

    def generate_profile_summary(self, candidate_data: Dict[str, Any], summary_type: str) -> str:
        name = candidate_data.get('full_name', 'The candidate')
        role = candidate_data.get('role_name', 'the position')
        exp = candidate_data.get('total_experience_years', 0)
        company = candidate_data.get('current_company', 'their current employer')

        if summary_type == "personal":
            return f"{name} is based in {candidate_data.get('location', 'N/A')} and can be reached at {candidate_data.get('email', 'N/A')}."
        elif summary_type == "professional":
            skills = candidate_data.get('key_skills', [])
            skills_str = ', '.join(skills[:5]) if skills else 'various skills'
            return (f"{name} has {exp} years of professional experience, currently working as "
                    f"{candidate_data.get('current_role', 'a professional')} at {company}. "
                    f"Key skills include {skills_str}.")
        elif summary_type == "education":
            return (f"{name} holds a {candidate_data.get('highest_qualification', 'degree')} in "
                    f"{candidate_data.get('field_of_study', 'their field')} from "
                    f"{candidate_data.get('institution', 'their institution')} "
                    f"({candidate_data.get('graduation_year', 'N/A')}).")
        elif summary_type == "experience":
            switches = candidate_data.get('num_job_switches', 0) or 0
            stability = "stable career trajectory" if switches <= 2 else f"{switches} job transitions"
            return (f"{name} brings {exp} years of experience with a {stability}. "
                    f"They expect {candidate_data.get('expected_ctc', 'N/A')} CTC with a "
                    f"{candidate_data.get('notice_period', 'N/A')} notice period.")
        return f"Profile summary for {name} applying for {role}."

    def evaluate_role_fit(self, answers: Dict[str, Any], required_skills: List[str]) -> float:
        if not required_skills:
            return 0.7
        candidate_skills_raw = answers.get('key_skills', [])
        if isinstance(candidate_skills_raw, str):
            candidate_skills = [s.strip().lower() for s in candidate_skills_raw.split(',')]
        else:
            candidate_skills = [s.lower() for s in candidate_skills_raw]
        matched = sum(
            1 for req in required_skills
            if any(req.lower() in skill or skill in req.lower() for skill in candidate_skills)
        )
        return round(min(1.0, matched / len(required_skills) + 0.1), 2)


class OpenAIService(AIServiceInterface):
    """Backed by openai SDK. Activate via AI_BACKEND=openai in .env."""

    def __init__(self):
        import openai
        self.client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)
        self.model = "gpt-4o"

    def _call(self, prompt: str, system: str = "") -> str:
        response = self.client.chat.completions.create(
            model=self.model,
            max_tokens=500,
            messages=[
                {"role": "system", "content": system or "You are an HR assistant. Be concise and professional."},
                {"role": "user", "content": prompt},
            ],
        )
        return response.choices[0].message.content

    def generate_bot_message(self, stage: str, field_key: str, context: Dict[str, Any]) -> str:
        prompt = f"Generate a brief, friendly HR chatbot question for stage='{stage}', field='{field_key}'. Context: {context}. Max 2 sentences."
        return self._call(prompt)

    def extract_entity(self, user_input: str, entity_type: str) -> Tuple[Any, float]:
        return MockAIService().extract_entity(user_input, entity_type)

    def evaluate_communication(self, messages: List[str]) -> float:
        if not messages:
            return 0.5
        text = "\n".join(messages[:10])
        prompt = f"Rate communication quality (0.0-1.0) for these candidate responses:\n{text}\nReturn only a decimal number."
        try:
            result = self._call(prompt)
            return float(re.search(r'0?\.\d+|1\.0|0|1', result).group())
        except Exception:
            return 0.6

    def generate_profile_summary(self, candidate_data: Dict[str, Any], summary_type: str) -> str:
        prompt = f"Write a professional {summary_type} summary for this HR candidate profile: {candidate_data}. Max 3 sentences."
        return self._call(prompt)

    def evaluate_role_fit(self, answers: Dict[str, Any], required_skills: List[str]) -> float:
        prompt = f"Rate role fit (0.0-1.0) for candidate with answers: {answers}. Required skills: {required_skills}. Return only a decimal."
        try:
            result = self._call(prompt)
            return float(re.search(r'0?\.\d+|1\.0|0|1', result).group())
        except Exception:
            return 0.6


def get_ai_service() -> AIServiceInterface:
    if settings.AI_BACKEND == "openai" and settings.OPENAI_API_KEY:
        return OpenAIService()
    return MockAIService()
