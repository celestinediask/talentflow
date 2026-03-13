import json
from ..database import SessionLocal
from ..models import JobRole, RoleQuestion
from ..models.stage_config import StageSettings, StageFieldConfig


DEFAULT_ROLES = [
    {
        "name": "Software Engineer",
        "slug": "software-engineer",
        "required_skills": ["Python", "JavaScript", "REST API", "SQL", "Git"],
        "min_experience": 2,
        "description": "Full-stack or backend software engineer role",
        "questions": [
            {"question_text": "Can you describe a challenging technical problem you solved recently?", "question_key": "tech_challenge", "order_index": 0},
            {"question_text": "What programming languages and frameworks are you most proficient in?", "question_key": "languages", "order_index": 1},
            {"question_text": "Have you worked with cloud platforms like AWS, GCP, or Azure?", "question_key": "cloud_experience", "order_index": 2},
        ]
    },
    {
        "name": "Data Analyst",
        "slug": "data-analyst",
        "required_skills": ["SQL", "Python", "Excel", "Tableau", "Statistics"],
        "min_experience": 1,
        "description": "Data analysis and business intelligence role",
        "questions": [
            {"question_text": "What tools do you use for data visualization?", "question_key": "viz_tools", "order_index": 0},
            {"question_text": "Describe your experience with SQL and complex queries.", "question_key": "sql_experience", "order_index": 1},
            {"question_text": "Have you worked with large datasets? How did you handle performance?", "question_key": "large_data", "order_index": 2},
        ]
    },
    {
        "name": "Product Manager",
        "slug": "product-manager",
        "required_skills": ["Product Roadmap", "Agile", "Stakeholder Management", "Analytics", "Communication"],
        "min_experience": 3,
        "description": "Product management and strategy role",
        "questions": [
            {"question_text": "How do you prioritize features when resources are limited?", "question_key": "prioritization", "order_index": 0},
            {"question_text": "Describe a product you owned from concept to launch.", "question_key": "product_launch", "order_index": 1},
            {"question_text": "How do you handle conflicting stakeholder requirements?", "question_key": "stakeholder_conflict", "order_index": 2},
        ]
    },
    {
        "name": "HR Manager",
        "slug": "hr-manager",
        "required_skills": ["Recruitment", "Employee Relations", "HRIS", "Performance Management", "Compliance"],
        "min_experience": 4,
        "description": "Human resources management role",
        "questions": [
            {"question_text": "What strategies have you used to improve employee retention?", "question_key": "retention", "order_index": 0},
            {"question_text": "Describe your experience with performance management systems.", "question_key": "perf_mgmt", "order_index": 1},
            {"question_text": "How do you handle sensitive employee relations issues?", "question_key": "sensitive_issues", "order_index": 2},
        ]
    },
]


def seed_default_roles():
    db = SessionLocal()
    try:
        if db.query(JobRole).count() > 0:
            return
        for role_data in DEFAULT_ROLES:
            questions = role_data.pop("questions", [])
            role = JobRole(
                name=role_data["name"],
                slug=role_data["slug"],
                required_skills=json.dumps(role_data["required_skills"]),
                min_experience=role_data["min_experience"],
                description=role_data["description"],
                is_active=True,
            )
            db.add(role)
            db.flush()
            for q in questions:
                db.add(RoleQuestion(role_id=role.id, **q))
        db.commit()
        print(f"[Seed] Created {len(DEFAULT_ROLES)} default job roles")
    except Exception as e:
        db.rollback()
        print(f"[Seed] Error: {e}")
    finally:
        db.close()


# Default field seeds: (field_key, label, entity_type)
_STAGE_FIELD_SEEDS = {
    "personal_details": [
        ("full_name", "Could you please share your full name?", "text"),
        ("dob", "Thank you! What is your date of birth? (DD/MM/YYYY format)", "date"),
        ("email", "What is your email address?", "email"),
        ("phone", "What is your phone number?", "phone"),
        ("location", "What is your current location (city, state)?", "text"),
    ],
    "education": [
        ("highest_qualification", "What is your highest educational qualification?", "text"),
        ("institution", "Which institution did you attend?", "text"),
        ("graduation_year", "What year did you graduate?", "year"),
        ("field_of_study", "What was your field of study or major?", "text"),
    ],
    "work_experience": [
        ("total_experience", "How many years of total work experience do you have?", "number"),
        ("current_company", "What is the name of your current or most recent employer?", "text"),
        ("current_role", "What is/was your job title or role there?", "text"),
        ("current_duration", "How long have you been/were you in this role?", "text"),
        ("key_skills", "What are your key technical and professional skills? Please list your top skills.", "skills_list"),
    ],
    "compensation": [
        ("last_ctc", "What is/was your last drawn CTC (annual package)?", "salary"),
        ("in_hand_salary", "What is your current in-hand or take-home salary per month?", "salary"),
        ("expected_ctc", "What is your expected CTC for the new role?", "salary"),
        ("notice_period", "What is your current notice period?", "notice_period"),
    ],
    "career_stability": [
        ("num_switches", "How many companies have you worked for in your career so far?", "number"),
        ("reason_leaving", "What is your primary reason for looking for a new opportunity?", "text"),
        ("career_change", "Have you ever made a significant career change (switching domains/industries)?", "boolean"),
    ],
}

_TYPING_SAMPLES = [
    "The quick brown fox jumps over the lazy dog near the river bank on a sunny afternoon in the park.",
    "Effective communication is the cornerstone of every successful professional relationship in the workplace.",
    "Technology continues to reshape the modern workplace with innovative tools and streamlined processes.",
    "Data-driven decision making helps organizations achieve better outcomes and sustainable long-term results.",
    "Collaboration between cross-functional teams leads to creative solutions and improved overall productivity.",
    "Strategic planning and consistent execution are essential skills for any growth-oriented business professional.",
]


def seed_stage_configs():
    db = SessionLocal()
    try:
        # Always ensure interview_timer exists (may be missing on existing DBs)
        if not db.query(StageSettings).filter(StageSettings.stage == "interview_timer").first():
            db.add(StageSettings(
                stage="interview_timer",
                label="Interview Timer",
                stage_type="timer",
                is_system=True,
                order_index=-1,
                is_enabled=True,
                settings_json=json.dumps({"duration_seconds": 3, "total_duration_minutes": 5}),
            ))
            db.commit()

        # Always ensure fixed bookend stage rows exist
        _FIXED_BOOKENDS = [
            ("greeting", "Greeting", "greeting", -100, {
                "welcome": "Hello! I'm the HR Assistant. I'll be conducting your initial screening interview today. This should take about 15\u201320 minutes. Shall we begin?",
                "role_select": "Great! Which role are you applying for? Here are the available positions:\n{roles_list}",
                "role_confirm": "Excellent! You're applying for the **{role_name}** position. Let's get started.",
            }),
            ("interview_ready", "Interview Ready", "interview_ready", 800, {
                "message": "Screening complete! Get ready \u2014 your interview is about to begin.",
            }),
            ("role_specific", "Role Interview", "role_specific", 900, {
                "intro_message": "Excellent! Now I'd like to ask you some role-specific questions for the **{role_name}** position.",
            }),
            ("closing", "Closing", "closing", 1000, {
                "complete": "Thank you, {name}! We've completed your initial screening for the **{role_name}** position. Our team will review your responses and get back to you within 3\u20135 business days.",
                "farewell": "Have a great day! We'll be in touch soon.",
            }),
            ("feedback", "Feedback", "feedback", 1100, {
                "after_message": "Thank you for your feedback! We truly appreciate you sharing your experience.",
            }),
        ]
        _bookend_changed = False
        for stage_key, label, stype, order_idx, settings_data in _FIXED_BOOKENDS:
            if not db.query(StageSettings).filter(StageSettings.stage == stage_key).first():
                db.add(StageSettings(
                    stage=stage_key, label=label, stage_type=stype,
                    is_system=True, order_index=order_idx,
                    is_enabled=True, settings_json=json.dumps(settings_data),
                ))
                _bookend_changed = True
        if _bookend_changed:
            db.commit()

        # Already seeded the configurable stages?
        if db.query(StageSettings).filter(StageSettings.stage == "personal_details").first():
            return

        # Field-collection stages
        _FIELD_STAGE_ORDER = list(_STAGE_FIELD_SEEDS.keys())
        _STAGE_LABELS = {
            "personal_details": "Personal Details",
            "education": "Education",
            "work_experience": "Work Experience",
            "compensation": "Compensation",
            "career_stability": "Career Stability",
        }
        for order_idx, stage in enumerate(_FIELD_STAGE_ORDER):
            fields = _STAGE_FIELD_SEEDS[stage]
            db.add(StageSettings(
                stage=stage,
                label=_STAGE_LABELS[stage],
                stage_type="field_collection",
                is_system=True,
                order_index=order_idx,
                is_enabled=True,
                settings_json="{}",
            ))
            for idx, (field_key, label, entity_type) in enumerate(fields):
                db.add(StageFieldConfig(
                    stage=stage,
                    field_key=field_key,
                    label=label,
                    entity_type=entity_type,
                    order_index=idx,
                    is_enabled=True,
                    is_system=True,
                ))

        # typing_test — settings hold sample texts
        db.add(StageSettings(
            stage="typing_test",
            label="Typing Test",
            stage_type="typing_test",
            is_system=True,
            order_index=5,
            is_enabled=True,
            settings_json=json.dumps({"sample_texts": _TYPING_SAMPLES, "duration_seconds": 60}),
        ))

        # document_upload
        db.add(StageSettings(
            stage="document_upload",
            label="Document Upload",
            stage_type="document_upload",
            is_system=True,
            order_index=6,
            is_enabled=True,
            settings_json=json.dumps({"documents": [{"key": "resume", "label": "Resume", "is_enabled": True}], "max_size_mb": 2}),
        ))

        # interview_timer (not part of interview flow — controls pre-interview countdown)
        db.add(StageSettings(
            stage="interview_timer",
            label="Interview Timer",
            stage_type="timer",
            is_system=True,
            order_index=-1,
            is_enabled=False,
            settings_json=json.dumps({"duration_seconds": 3, "total_duration_minutes": 5}),
        ))

        db.commit()
        print("[Seed] Created default stage configs")
    except Exception as e:
        db.rollback()
        print(f"[Seed] Stage config error: {e}")
    finally:
        db.close()
