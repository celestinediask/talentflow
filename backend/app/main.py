from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from .database import create_tables, engine
from .routers import chat, candidates, scoring, interviews, uploads, export, roles
from .routers import stage_config
from .services.seed_service import seed_default_roles, seed_stage_configs

app = FastAPI(
    title="HR Chatbot API",
    description="AI-powered HR chatbot for automated candidate screening",
    version="1.0.0",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount uploads as static files
uploads_dir = os.path.join(os.path.dirname(__file__), "..", "uploads")
os.makedirs(uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

# Include routers
app.include_router(chat.router, prefix="/api/chat", tags=["chat"])
app.include_router(candidates.router, prefix="/api/candidates", tags=["candidates"])
app.include_router(scoring.router, prefix="/api/scoring", tags=["scoring"])
app.include_router(interviews.router, prefix="/api/interviews", tags=["interviews"])
app.include_router(uploads.router, prefix="/api/upload", tags=["uploads"])
app.include_router(export.router, prefix="/api/export", tags=["export"])
app.include_router(roles.router, prefix="/api/roles", tags=["roles"])
app.include_router(stage_config.router, prefix="/api/stage-config", tags=["stage-config"])


@app.on_event("startup")
async def startup_event():
    create_tables()
    _run_migrations()
    seed_default_roles()
    seed_stage_configs()


def _run_migrations():
    """Apply incremental schema changes to existing DBs."""
    from sqlalchemy import text

    with engine.connect() as conn:
        # Candidate column additions
        for sql in [
            "ALTER TABLE candidates ADD COLUMN custom_answers TEXT DEFAULT '{}'",
            "ALTER TABLE candidates ADD COLUMN document_paths TEXT DEFAULT '{}'",
        ]:
            try:
                conn.execute(text(sql))
                conn.commit()
            except Exception:
                pass

        # StageSettings column additions
        for sql in [
            "ALTER TABLE stage_settings ADD COLUMN label TEXT DEFAULT ''",
            "ALTER TABLE stage_settings ADD COLUMN stage_type TEXT DEFAULT 'field_collection'",
            "ALTER TABLE stage_settings ADD COLUMN is_system INTEGER DEFAULT 1",
            "ALTER TABLE stage_settings ADD COLUMN order_index INTEGER DEFAULT 0",
        ]:
            try:
                conn.execute(text(sql))
                conn.commit()
            except Exception:
                pass

        # Back-fill labels and order_index for existing system stage rows
        _DEFAULT_STAGE_META = [
            ("personal_details", "Personal Details",  "field_collection", 0),
            ("education",        "Education",          "field_collection", 1),
            ("work_experience",  "Work Experience",    "field_collection", 2),
            ("compensation",     "Compensation",       "field_collection", 3),
            ("career_stability", "Career Stability",   "field_collection", 4),
            ("typing_test",      "Typing Test",        "typing_test",      5),
            ("document_upload",  "Document Upload",    "document_upload",  6),
        ]
        try:
            for stage, label, stype, idx in _DEFAULT_STAGE_META:
                conn.execute(text(
                    "UPDATE stage_settings SET label=:label, stage_type=:stype, "
                    "is_system=1, order_index=:idx "
                    "WHERE stage=:stage AND (label='' OR label IS NULL)"
                ), {"label": label, "stype": stype, "idx": idx, "stage": stage})
            conn.commit()
        except Exception:
            pass


        # Ensure interview_timer row exists for existing DBs
        try:
            conn.execute(text(
                "INSERT OR IGNORE INTO stage_settings "
                "(stage, label, stage_type, is_system, order_index, is_enabled, settings_json) "
                "VALUES ('interview_timer','Interview Timer','timer',1,-1,0,'{\"duration_seconds\":5,\"total_duration_minutes\":5}')"
            ))
            conn.commit()
        except Exception:
            pass

        # Update interview_timer defaults if still using old values
        try:
            conn.execute(text(
                "UPDATE stage_settings SET settings_json='{\"duration_seconds\":5,\"total_duration_minutes\":5}' "
                "WHERE stage='interview_timer' AND ("
                "  settings_json='{\"duration_seconds\":10}' OR "
                "  settings_json='{\"duration_seconds\": 10, \"total_duration_minutes\": 30}' OR "
                "  settings_json='{\"duration_seconds\":10,\"total_duration_minutes\":30}'"
                ")"
            ))
            conn.commit()
        except Exception:
            pass

        # Ensure fixed bookend stage rows exist for existing DBs
        _BOOKEND_INSERTS = [
            ("greeting", "Greeting", "greeting", -100,
             '{"welcome":"Hello! I\'m the HR Assistant. I\'ll be conducting your initial screening interview today. This should take about 15\u201320 minutes. Shall we begin?","role_select":"Great! Which role are you applying for? Here are the available positions:\\n{roles_list}","role_confirm":"Excellent! You\'re applying for the **{role_name}** position. Let\'s get started."}'),
            ("interview_ready", "Interview Ready", "interview_ready", 800,
             '{"message":"Screening complete! Get ready \u2014 your interview is about to begin."}'),
            ("role_specific", "Role Interview", "role_specific", 900,
             '{"intro_message":"Excellent! Now I\'d like to ask you some role-specific questions for the **{role_name}** position."}'),
            ("closing", "Closing", "closing", 1000,
             '{"complete":"Thank you, {name}! We\'ve completed your initial screening for the **{role_name}** position. Our team will review your responses and get back to you within 3\u20135 business days.","farewell":"Have a great day! We\'ll be in touch soon."}'),
            ("feedback", "Feedback", "feedback", 1100,
             '{"after_message":"Thank you for your feedback! We truly appreciate you sharing your experience."}'),
        ]
        for _stage, _label, _stype, _idx, _settings in _BOOKEND_INSERTS:
            try:
                conn.execute(text(
                    "INSERT OR IGNORE INTO stage_settings "
                    "(stage,label,stage_type,is_system,order_index,is_enabled,settings_json) "
                    "VALUES (:stage,:label,:stype,1,:idx,1,:settings)"
                ), {"stage": _stage, "label": _label, "stype": _stype, "idx": _idx, "settings": _settings})
                conn.commit()
            except Exception:
                pass

        # Migrate feedback stage: rename 'question' key → 'after_message'
        try:
            conn.execute(text(
                "UPDATE stage_settings "
                "SET settings_json = '{\"after_message\":\"Thank you for your feedback! We truly appreciate you sharing your experience.\"}' "
                "WHERE stage = 'feedback' AND settings_json LIKE '%\"question\"%'"
            ))
            conn.commit()
        except Exception:
            pass


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "HR Chatbot API"}
