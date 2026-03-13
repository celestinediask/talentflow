"""
ChatEngine - Core state machine for HR interview.

Stages (in order):
  greeting → personal_details → education → work_experience →
  compensation → career_stability → role_specific → typing_test →
  document_upload → closing → completed
"""
import json
import random
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from ..models import ChatSession, ChatMessage, Candidate, JobRole, RoleQuestion
from ..utils.helpers import safe_json_loads, safe_json_dumps
from ..utils.validators import validate_email, validate_phone
from .ai_service import get_ai_service, TYPING_SAMPLES

STAGE_ORDER = [
    "greeting",
    "personal_details",
    "education",
    "work_experience",
    "compensation",
    "career_stability",
    "role_specific",
    "typing_test",
    "document_upload",
    "closing",
    "completed",
]

# Hardcoded fallbacks (used when DB config is unavailable)
STAGE_FIELDS = {
    "personal_details": ["full_name", "dob", "email", "phone", "location"],
    "education": ["highest_qualification", "institution", "graduation_year", "field_of_study"],
    "work_experience": ["total_experience", "current_company", "current_role", "current_duration", "key_skills"],
    "compensation": ["last_ctc", "in_hand_salary", "expected_ctc", "notice_period"],
    "career_stability": ["num_switches", "reason_leaving", "career_change"],
}

ENTITY_TYPES = {
    "full_name": "text",
    "dob": "date",
    "email": "email",
    "phone": "phone",
    "location": "text",
    "highest_qualification": "text",
    "institution": "text",
    "graduation_year": "year",
    "field_of_study": "text",
    "total_experience": "number",
    "current_company": "text",
    "current_role": "text",
    "current_duration": "text",
    "key_skills": "skills_list",
    "last_ctc": "salary",
    "in_hand_salary": "salary",
    "expected_ctc": "salary",
    "notice_period": "notice_period",
    "num_switches": "number",
    "reason_leaving": "text",
    "career_change": "boolean",
}

# Stages that can be enabled/disabled via config
CONFIGURABLE_STAGES = {
    "personal_details", "education", "work_experience",
    "compensation", "career_stability", "typing_test", "document_upload",
}


class StageConfigLoader:
    """Loads stage configuration from DB once; provides helpers for the chat engine."""

    def __init__(self, db: Session):
        self._enabled: Dict[str, bool] = {}
        self._fields: Dict[str, List] = {}
        self._settings: Dict[str, Dict] = {}
        self._stage_order: List[str] = []          # configurable stages in configured order
        self._stage_meta: Dict[str, Dict] = {}     # stage → {label, stage_type, is_system}

        try:
            from ..models.stage_config import StageSettings, StageFieldConfig

            for row in db.query(StageSettings).order_by(StageSettings.order_index).all():
                self._enabled[row.stage] = row.is_enabled
                self._settings[row.stage] = safe_json_loads(row.settings_json or "{}", {})
                self._stage_meta[row.stage] = {
                    "label": row.label or row.stage.replace("_", " ").title(),
                    "stage_type": row.stage_type or "field_collection",
                    "is_system": bool(row.is_system),
                }
                self._stage_order.append(row.stage)

            for row in (
                db.query(StageFieldConfig)
                .filter(StageFieldConfig.is_enabled == True)
                .order_by(StageFieldConfig.stage, StageFieldConfig.order_index)
                .all()
            ):
                self._fields.setdefault(row.stage, []).append(row)
        except Exception:
            pass  # Fall back to hardcoded defaults silently

    def get_fields(self, stage: str) -> List:
        return self._fields.get(stage, [])

    def is_stage_enabled(self, stage: str) -> bool:
        return self._enabled.get(stage, True)

    def get_settings(self, stage: str) -> Dict:
        return self._settings.get(stage, {})

    def get_ordered_stages(self) -> List[str]:
        """Configurable stages in their configured order (for building full interview flow).

        Fixed bookend stages (greeting, role_specific, closing, interview_ready, timer) are
        excluded here because _next_stage() places them at fixed positions in full_order.
        """
        _FIXED_STAGE_TYPES = {"greeting", "role_specific", "closing", "interview_ready", "timer", "feedback"}
        if not self._stage_order:
            return list(STAGE_FIELDS.keys()) + ["typing_test", "document_upload"]
        return [
            s for s in self._stage_order
            if self._stage_meta.get(s, {}).get("stage_type", "") not in _FIXED_STAGE_TYPES
        ]

    def is_configurable(self, stage: str) -> bool:
        """True if this stage is managed by the DB config system."""
        return stage in self._stage_meta

    def get_stage_type(self, stage: str) -> str:
        # Only return "field_collection" if the stage is actually in the DB config
        return self._stage_meta.get(stage, {}).get("stage_type", "")


class ChatEngine:
    def __init__(self, db: Session):
        self.db = db
        self.ai = get_ai_service()
        self.config = StageConfigLoader(db)

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def _fmt(self, template: str, ctx: dict) -> str:
        """Format a template string with ctx, returning template unchanged on error."""
        try:
            return template.format(**ctx)
        except (KeyError, ValueError):
            return template

    def start_session(self, role_id: Optional[int] = None) -> Tuple[ChatSession, str, Optional[Dict]]:
        """Create a new session and return (session, greeting_text, special_action)."""
        session = ChatSession(role_id=role_id, current_stage="greeting", stage_data="{}")
        self.db.add(session)
        self.db.flush()

        special_action = None
        g_settings = self.config.get_settings("greeting")

        if role_id:
            role = self.db.query(JobRole).filter(JobRole.id == role_id).first()
            role_confirm_tmpl = g_settings.get("role_confirm", "")
            if role_confirm_tmpl:
                greeting = self._fmt(role_confirm_tmpl, {"role_name": role.name if role else "the position"})
            else:
                greeting = self.ai.generate_bot_message(
                    "greeting", "role_confirm",
                    {"role_name": role.name if role else "the position"}
                )
            next_stage = self._next_stage("greeting")
            session.current_stage = next_stage
            session.stage_data = safe_json_dumps(self._initial_stage_data(next_stage))
            intro, special_action = self._stage_intro(session, next_stage)
            if intro:
                greeting += "\n\n" + intro
        else:
            roles = self.db.query(JobRole).filter(JobRole.is_active == True).all()
            roles_list = "\n".join(f"{i+1}. {r.name}" for i, r in enumerate(roles))
            welcome_tmpl = g_settings.get("welcome", "")
            role_select_tmpl = g_settings.get("role_select", "")
            greeting = (
                self._fmt(welcome_tmpl, {}) if welcome_tmpl
                else self.ai.generate_bot_message("greeting", "welcome", {})
            )
            greeting += "\n\n" + (
                self._fmt(role_select_tmpl, {"roles_list": roles_list}) if role_select_tmpl
                else self.ai.generate_bot_message("greeting", "role_select", {"roles_list": roles_list})
            )
            session.stage_data = safe_json_dumps({"pending_field": "role_select", "roles": [
                {"id": r.id, "name": r.name} for r in roles
            ]})

        self._save_message(session.id, "bot", greeting, "greeting")
        self.db.commit()
        return session, greeting, special_action

    def process_message(
        self, session_id: str, content: str,
        message_type: str = "text",
        message_metadata: Optional[Dict] = None
    ) -> Tuple[str, Optional[Dict], bool]:
        """
        Process user message, return (bot_reply, special_action, is_complete).
        special_action: {"type": "typing_test"|"file_upload"|"calendly_embed", "payload": {...}}
        """
        session = self.db.query(ChatSession).filter(ChatSession.id == session_id).first()
        if not session:
            return "Session not found.", None, False

        if session.is_complete:
            return "Your interview is already complete. Thank you!", None, True

        stage_data = safe_json_loads(session.stage_data, {})

        self._save_message(session_id, "user", content, session.current_stage, message_metadata)

        if session.current_stage == "greeting":
            return self._handle_greeting(session, stage_data, content)
        elif session.current_stage == "personal_details":
            return self._handle_field_collection(session, stage_data, content, "personal_details")
        elif session.current_stage == "education":
            return self._handle_field_collection(session, stage_data, content, "education")
        elif session.current_stage == "work_experience":
            return self._handle_field_collection(session, stage_data, content, "work_experience")
        elif session.current_stage == "compensation":
            return self._handle_field_collection(session, stage_data, content, "compensation")
        elif session.current_stage == "career_stability":
            return self._handle_field_collection(session, stage_data, content, "career_stability")
        elif session.current_stage == "interview_ready":
            return self._handle_interview_ready(session, stage_data, content)
        elif session.current_stage == "role_specific":
            return self._handle_role_specific(session, stage_data, content)
        elif session.current_stage == "typing_test":
            return self._handle_typing_test(session, stage_data, content, message_metadata)
        elif session.current_stage == "document_upload":
            return self._handle_document_upload(session, stage_data, content, message_metadata)
        elif session.current_stage == "closing":
            return self._handle_closing(session, stage_data, content)
        elif self.config.is_configurable(session.current_stage):
            # Custom user-created stage — treat as field collection
            return self._handle_field_collection(session, stage_data, content, session.current_stage)
        else:
            return "Thank you! Your interview is complete.", None, True

    # ------------------------------------------------------------------
    # Stage Handlers
    # ------------------------------------------------------------------

    def _handle_greeting(self, session: ChatSession, stage_data: Dict, content: str) -> Tuple[str, Optional[Dict], bool]:
        roles = self.db.query(JobRole).filter(JobRole.is_active == True).all()

        selected_role = None
        content_lower = content.lower().strip()

        import re
        num_match = re.search(r'\b(\d+)\b', content)
        if num_match:
            idx = int(num_match.group(1)) - 1
            if 0 <= idx < len(roles):
                selected_role = roles[idx]

        if not selected_role:
            for role in roles:
                if role.name.lower() in content_lower or role.slug in content_lower:
                    selected_role = role
                    break

        if not selected_role:
            roles_list = "\n".join(f"{i+1}. {r.name}" for i, r in enumerate(roles))
            reply = f"I didn't catch that. Please choose a role by typing its number:\n{roles_list}"
            self._save_message(session.id, "bot", reply, "greeting")
            self.db.commit()
            return reply, None, False

        session.role_id = selected_role.id
        g_settings = self.config.get_settings("greeting")
        role_confirm_tmpl = g_settings.get("role_confirm", "")
        reply = (
            self._fmt(role_confirm_tmpl, {"role_name": selected_role.name}) if role_confirm_tmpl
            else self.ai.generate_bot_message("greeting", "role_confirm", {"role_name": selected_role.name})
        )

        next_stage = self._next_stage("greeting")
        session.current_stage = next_stage
        session.stage_data = safe_json_dumps(self._initial_stage_data(next_stage))
        intro, special_action = self._stage_intro(session, next_stage)
        if intro:
            reply += "\n\n" + intro

        self._save_message(session.id, "bot", reply, session.current_stage)
        self.db.commit()
        return reply, special_action, False

    def _handle_field_collection(
        self, session: ChatSession, stage_data: Dict, content: str, stage: str
    ) -> Tuple[str, Optional[Dict], bool]:
        field_keys, field_map = self._stage_field_info(stage)

        if not field_keys:
            # No fields configured — skip to next stage
            next_stage = self._next_stage(stage)
            session.current_stage = next_stage
            session.stage_data = safe_json_dumps(self._initial_stage_data(next_stage))
            reply, special_action = self._stage_intro(session, next_stage)
            self._save_message(session.id, "bot", reply, next_stage)
            self.db.commit()
            return reply, special_action, False

        pending_field = stage_data.get("pending_field", field_keys[0])
        if pending_field not in field_keys:
            pending_field = field_keys[0]
            stage_data = {"pending_field": field_keys[0], "collected": {}}
        collected = stage_data.get("collected", {})

        # Extract entity
        fi = field_map.get(pending_field, {})
        entity_type = fi.get("entity_type") or ENTITY_TYPES.get(pending_field, "text")
        value, confidence = self.ai.extract_entity(content, entity_type)

        # Validate critical fields
        if pending_field == "email" and value and not validate_email(str(value)):
            reply = "That doesn't look like a valid email address. Please enter a valid email (e.g., name@example.com)."
            self._save_message(session.id, "bot", reply, stage)
            self.db.commit()
            return reply, None, False

        if pending_field == "phone" and value and not validate_phone(str(value)):
            reply = "Please enter a valid phone number (e.g., +91 9876543210)."
            self._save_message(session.id, "bot", reply, stage)
            self.db.commit()
            return reply, None, False

        collected[pending_field] = value if value is not None else content.strip()

        current_idx = field_keys.index(pending_field)
        next_idx = current_idx + 1

        if next_idx < len(field_keys):
            next_field = field_keys[next_idx]
            stage_data["pending_field"] = next_field
            stage_data["collected"] = collected

            ctx = {}
            if "full_name" in collected:
                ctx["name"] = collected["full_name"].split()[0] if isinstance(collected["full_name"], str) else "there"

            reply = self._field_question(stage, next_field, ctx)
            session.stage_data = safe_json_dumps(stage_data)
            self._save_message(session.id, "bot", reply, stage)
            self.db.commit()
            return reply, None, False
        else:
            # Stage complete — persist and advance
            self._persist_stage_data(session, stage, collected)
            next_stage = self._next_stage(stage)
            session.current_stage = next_stage
            session.stage_data = safe_json_dumps(self._initial_stage_data(next_stage))

            from .ai_service import BOT_MESSAGES
            if stage in BOT_MESSAGES and "complete" in BOT_MESSAGES[stage]:
                transition_reply = self.ai.generate_bot_message(stage, "complete", {})
            else:
                transition_reply = "Thank you! Let's continue."
            reply, special_action = self._stage_intro(session, next_stage)
            full_reply = (transition_reply + "\n\n" + reply) if reply else transition_reply

            self._save_message(session.id, "bot", full_reply, next_stage)
            self.db.commit()
            return full_reply, special_action, False

    def _handle_role_specific(self, session: ChatSession, stage_data: Dict, content: str) -> Tuple[str, Optional[Dict], bool]:
        questions = self.db.query(RoleQuestion).filter(
            RoleQuestion.role_id == session.role_id
        ).order_by(RoleQuestion.order_index).all()

        current_q_idx = stage_data.get("current_question", 0)
        answers = stage_data.get("answers", {})

        if questions and current_q_idx < len(questions):
            q = questions[current_q_idx]
            answers[q.question_key] = content
            current_q_idx += 1

        if current_q_idx < len(questions):
            next_q = questions[current_q_idx]
            stage_data["current_question"] = current_q_idx
            stage_data["answers"] = answers
            session.stage_data = safe_json_dumps(stage_data)
            self._save_message(session.id, "bot", next_q.question_text, "role_specific")
            self.db.commit()
            return next_q.question_text, None, False
        else:
            self._persist_role_answers(session, answers)
            transition = self.ai.generate_bot_message("role_specific", "complete", {})

            next_stage = self._next_stage("role_specific")
            session.current_stage = next_stage
            session.stage_data = safe_json_dumps({})

            next_reply, special_action = self._stage_intro(session, next_stage)
            full_reply = (transition + "\n\n" + next_reply) if next_reply else transition
            self._save_message(session.id, "bot", full_reply, next_stage)
            self.db.commit()
            return full_reply, special_action, False

    def _handle_typing_test(
        self, session: ChatSession, stage_data: Dict, content: str, metadata: Optional[Dict]
    ) -> Tuple[str, Optional[Dict], bool]:
        if metadata and "wpm" in metadata:
            wpm = int(metadata.get("wpm", 0))
            accuracy = float(metadata.get("accuracy", 0))

            candidate = self._get_or_create_candidate(session)
            candidate.typing_wpm = wpm
            candidate.typing_accuracy = accuracy

            transition = self.ai.generate_bot_message("typing_test", "complete", {})
            next_stage = self._next_stage("typing_test")
            session.current_stage = next_stage
            session.stage_data = safe_json_dumps({})

            next_reply, special_action = self._stage_intro(session, next_stage)
            full_reply = (transition + "\n\n" + next_reply) if next_reply else transition
            self._save_message(session.id, "bot", full_reply, next_stage)
            self.db.commit()
            return full_reply, special_action, False
        else:
            sample_texts = self.config.get_settings("typing_test").get("sample_texts", TYPING_SAMPLES) or TYPING_SAMPLES
            sample_text = stage_data.get("sample_text", random.choice(sample_texts))
            reply = "Please complete the typing test using the widget below."
            self._save_message(session.id, "bot", reply, "typing_test")
            self.db.commit()
            duration_seconds = int(self.config.get_settings("typing_test").get("duration_seconds", 60))
            return reply, {"type": "typing_test", "payload": {"sample_text": sample_text, "duration_seconds": duration_seconds}}, False

    def _handle_document_upload(
        self, session: ChatSession, stage_data: Dict, content: str, metadata: Optional[Dict]
    ) -> Tuple[str, Optional[Dict], bool]:
        docs = self._doc_upload_list()
        current_idx = stage_data.get("current_idx", 0)
        collected = stage_data.get("collected", {})
        doc_settings = self.config.get_settings("document_upload")
        max_mb = int(doc_settings.get("max_size_mb", 2))
        file_upload_action = {"type": "file_upload", "payload": {"max_size_mb": max_mb}}

        if metadata and metadata.get("file_uploaded"):
            file_path = metadata.get("resume_path", "")
            current_doc = docs[current_idx] if current_idx < len(docs) else None
            if current_doc and file_path:
                collected[current_doc["key"]] = file_path
            current_idx += 1

            if current_idx < len(docs):
                # More documents to collect
                next_doc = docs[current_idx]
                stage_data["current_idx"] = current_idx
                stage_data["collected"] = collected
                session.stage_data = safe_json_dumps(stage_data)
                reply = f"Got it! Now please upload your {next_doc['label']} (PDF only, max {max_mb}MB)."
                self._save_message(session.id, "bot", reply, "document_upload")
                self.db.commit()
                return reply, file_upload_action, False
            else:
                # All documents collected — persist and close
                candidate = self._get_or_create_candidate(session)
                candidate.document_paths = safe_json_dumps(collected)
                # Keep resume_path pointing to the first document for backward compat
                first_key = docs[0]["key"] if docs else "resume"
                if first_key in collected:
                    candidate.resume_path = collected[first_key]

                transition = self.ai.generate_bot_message("document_upload", "complete", {})
                session.current_stage = "closing"
                session.stage_data = safe_json_dumps({})

                role = self.db.query(JobRole).filter(JobRole.id == session.role_id).first()
                ctx = {
                    "name": (candidate.full_name or "").split()[0] if candidate.full_name else "there",
                    "role_name": role.name if role else "the position",
                }
                closing_settings = self.config.get_settings("closing")
                complete_tmpl = closing_settings.get("complete", "")
                closing = (
                    self._fmt(complete_tmpl, ctx) if complete_tmpl
                    else self.ai.generate_bot_message("closing", "complete", ctx)
                )
                full_reply = transition + "\n\n" + closing
                self._save_message(session.id, "bot", full_reply, "closing")

                candidate.status = "completed"
                self.db.commit()
                return full_reply, None, False
        else:
            # Re-prompt for the current document
            current_doc = docs[current_idx] if current_idx < len(docs) else {"label": "document"}
            reply = f"Please upload your {current_doc['label']} using the upload button below."
            self._save_message(session.id, "bot", reply, "document_upload")
            self.db.commit()
            return reply, file_upload_action, False

    def _handle_interview_ready(self, session: ChatSession, stage_data: Dict, content: str) -> Tuple[str, Optional[Dict], bool]:
        """Timer has elapsed — advance to role_specific."""
        next_stage = self._next_stage("interview_ready")
        session.current_stage = next_stage
        session.stage_data = safe_json_dumps(self._initial_stage_data(next_stage))
        reply, special_action = self._stage_intro(session, next_stage)
        self._save_message(session.id, "bot", reply, next_stage)
        self.db.commit()
        return reply, special_action, False

    def _handle_closing(self, session: ChatSession, stage_data: Dict, content: str) -> Tuple[str, Optional[Dict], bool]:
        feedback_msg = self.config.get_settings("feedback").get("after_message", "")
        if not feedback_msg:
            closing_settings = self.config.get_settings("closing")
            farewell_tmpl = closing_settings.get("farewell", "")
            feedback_msg = farewell_tmpl or self.ai.generate_bot_message("closing", "farewell", {})
        session.current_stage = "completed"
        session.is_complete = True
        self._save_message(session.id, "bot", feedback_msg, "completed")
        self.db.commit()
        return feedback_msg, None, True

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _next_stage(self, current: str) -> str:
        """Return the next enabled stage after current, respecting configured order."""
        configurable = self.config.get_ordered_stages()
        full_order = ["greeting"] + configurable + ["interview_ready", "role_specific", "closing", "completed"]
        try:
            idx = full_order.index(current)
        except ValueError:
            return "completed"
        for i in range(idx + 1, len(full_order)):
            stage = full_order[i]
            if self.config.is_configurable(stage) and not self.config.is_stage_enabled(stage):
                continue
            # Skip interview_ready if timer is disabled
            if stage == "interview_ready" and not self.config.is_stage_enabled("interview_timer"):
                continue
            return stage
        return "completed"

    def _stage_intro(self, session: ChatSession, stage: str) -> Tuple[str, Optional[Dict]]:
        """Return (intro_message, special_action) for the new stage."""
        is_field_collection = (
            stage in STAGE_FIELDS
            or self.config.get_stage_type(stage) == "field_collection"
        )
        if is_field_collection:
            first_key = self._first_field_key(stage)
            if not first_key:
                # No fields configured yet — skip to next
                next_s = self._next_stage(stage)
                session.current_stage = next_s
                session.stage_data = safe_json_dumps(self._initial_stage_data(next_s))
                return self._stage_intro(session, next_s)
            first_q = self._field_question(stage, first_key, {})
            intro_msg = self.config.get_settings(stage).get("intro_message", "")
            if intro_msg:
                return intro_msg + "\n\n" + first_q, None
            return first_q, None

        elif stage == "role_specific":
            role = self.db.query(JobRole).filter(JobRole.id == session.role_id).first()
            questions = self.db.query(RoleQuestion).filter(
                RoleQuestion.role_id == session.role_id
            ).order_by(RoleQuestion.order_index).all()

            session.stage_data = safe_json_dumps({"current_question": 0, "answers": {}})

            if questions:
                rs_settings = self.config.get_settings("role_specific")
                intro_tmpl = rs_settings.get("intro_message", "")
                if intro_tmpl:
                    intro = self._fmt(intro_tmpl, {"role_name": role.name if role else "this"})
                else:
                    intro = self.ai.generate_bot_message("role_specific", "intro", {"role_name": role.name if role else "this"})
                return intro + "\n\n" + questions[0].question_text, None
            else:
                # No role questions → skip to next
                next_stage = self._next_stage("role_specific")
                session.current_stage = next_stage
                session.stage_data = safe_json_dumps({})
                return self._stage_intro(session, next_stage)

        elif stage == "typing_test":
            tt_settings = self.config.get_settings("typing_test")
            sample_texts = tt_settings.get("sample_texts", TYPING_SAMPLES) or TYPING_SAMPLES
            sample_text = random.choice(sample_texts)
            duration_seconds = int(tt_settings.get("duration_seconds", 60))
            session.stage_data = safe_json_dumps({"sample_text": sample_text})
            intro_msg = tt_settings.get("intro_message", "")
            base_msg = self.ai.generate_bot_message("typing_test", "intro", {})
            msg = (intro_msg + "\n\n" + base_msg) if intro_msg else base_msg
            return msg, {
                "type": "typing_test", "payload": {"sample_text": sample_text, "duration_seconds": duration_seconds}
            }

        elif stage == "document_upload":
            docs = self._doc_upload_list()
            first = docs[0] if docs else {"key": "resume", "label": "Resume"}
            session.stage_data = safe_json_dumps({"current_idx": 0, "collected": {}})
            doc_settings = self.config.get_settings("document_upload")
            max_mb = int(doc_settings.get("max_size_mb", 2))
            intro_msg = doc_settings.get("intro_message", "")
            base_msg = f"Please upload your {first['label']} (PDF only, max {max_mb}MB)."
            msg = (intro_msg + "\n\n" + base_msg) if intro_msg else base_msg
            return msg, {"type": "file_upload", "payload": {"max_size_mb": max_mb}}

        elif stage == "interview_ready":
            timer_settings = self.config.get_settings("interview_timer")
            duration_seconds = int(timer_settings.get("duration_seconds", 10))
            return "", {"type": "interview_timer", "payload": {"duration_seconds": duration_seconds}}

        elif stage == "closing":
            role = self.db.query(JobRole).filter(JobRole.id == session.role_id).first()
            candidate = self._get_or_create_candidate(session)
            ctx = {
                "name": (candidate.full_name or "").split()[0] if candidate.full_name else "there",
                "role_name": role.name if role else "the position",
            }
            closing_settings = self.config.get_settings("closing")
            complete_tmpl = closing_settings.get("complete", "")
            if complete_tmpl:
                return self._fmt(complete_tmpl, ctx), None
            return self.ai.generate_bot_message("closing", "complete", ctx), None

        return "Thank you!", None

    def _initial_stage_data(self, stage: str) -> Dict:
        """Return the initial stage_data dict for a stage."""
        is_field_collection = (
            stage in STAGE_FIELDS
            or self.config.get_stage_type(stage) == "field_collection"
        )
        if is_field_collection:
            first_key = self._first_field_key(stage)
            if first_key:
                return {"pending_field": first_key, "collected": {}}
        return {}

    def _stage_field_info(self, stage: str) -> Tuple[List[str], Dict]:
        """Return (field_keys, field_map) where field_map[key] = {"entity_type", "label", "is_system"}."""
        field_configs = self.config.get_fields(stage)
        if field_configs:
            field_keys = [f.field_key for f in field_configs]
            field_map = {
                f.field_key: {
                    "entity_type": f.entity_type,
                    "label": f.label,
                    "is_system": f.is_system,
                }
                for f in field_configs
            }
            return field_keys, field_map
        # Fallback
        fallback_keys = STAGE_FIELDS.get(stage, [])
        field_map = {
            k: {"entity_type": ENTITY_TYPES.get(k, "text"), "label": None, "is_system": True}
            for k in fallback_keys
        }
        return fallback_keys, field_map

    def _first_field_key(self, stage: str) -> str:
        field_configs = self.config.get_fields(stage)
        if field_configs:
            return field_configs[0].field_key
        fallback = STAGE_FIELDS.get(stage, [])
        return fallback[0] if fallback else ""

    def _field_question(self, stage: str, field_key: str, ctx: Dict) -> str:
        """Return question text for a field, using DB label with fallback to ai service."""
        field_configs = self.config.get_fields(stage)
        for fc in field_configs:
            if fc.field_key == field_key:
                try:
                    return fc.label.format(**ctx)
                except KeyError:
                    return fc.label
        # Fallback to ai service
        return self.ai.generate_bot_message(stage, field_key, ctx)

    def _doc_upload_list(self) -> List[Dict]:
        """Return the configured list of documents to collect, with fallback."""
        settings = self.config.get_settings("document_upload")
        # New format: {"documents": [{"key": "resume", "label": "Resume"}, ...]}
        if "documents" in settings:
            docs = settings["documents"]
            return docs if docs else [{"key": "resume", "label": "Resume"}]
        # Legacy format: {"document_label": "Resume"}
        label = settings.get("document_label", "Resume")
        return [{"key": "resume", "label": label}]

    def _persist_stage_data(self, session: ChatSession, stage: str, collected: Dict):
        """Write collected stage data to the Candidate model."""
        candidate = self._get_or_create_candidate(session)

        if stage == "personal_details":
            candidate.full_name = collected.get("full_name")
            candidate.dob = collected.get("dob")
            candidate.email = str(collected.get("email", "")) if collected.get("email") else None
            candidate.phone = str(collected.get("phone", "")) if collected.get("phone") else None
            candidate.location = collected.get("location")

        elif stage == "education":
            candidate.highest_qualification = collected.get("highest_qualification")
            candidate.institution = collected.get("institution")
            candidate.graduation_year = str(collected.get("graduation_year", "")) if collected.get("graduation_year") else None
            candidate.field_of_study = collected.get("field_of_study")

        elif stage == "work_experience":
            exp = collected.get("total_experience")
            try:
                candidate.total_experience_years = float(exp) if exp else None
            except (ValueError, TypeError):
                candidate.total_experience_years = None
            candidate.current_company = collected.get("current_company")
            candidate.current_role = collected.get("current_role")
            candidate.current_role_duration = collected.get("current_duration")
            skills = collected.get("key_skills", [])
            candidate.key_skills = safe_json_dumps(skills if isinstance(skills, list) else [skills])

        elif stage == "compensation":
            candidate.last_ctc = str(collected.get("last_ctc", "")) if collected.get("last_ctc") else None
            candidate.in_hand_salary = str(collected.get("in_hand_salary", "")) if collected.get("in_hand_salary") else None
            candidate.expected_ctc = str(collected.get("expected_ctc", "")) if collected.get("expected_ctc") else None
            candidate.notice_period = str(collected.get("notice_period", "")) if collected.get("notice_period") else None

        elif stage == "career_stability":
            num = collected.get("num_switches")
            try:
                candidate.num_job_switches = int(float(num)) if num is not None else None
            except (ValueError, TypeError):
                candidate.num_job_switches = None
            candidate.reason_for_leaving = collected.get("reason_leaving")
            career_change = collected.get("career_change")
            candidate.had_career_change = bool(career_change) if career_change is not None else None

        # Store custom fields (is_system=False) into custom_answers JSON
        field_configs = self.config.get_fields(stage)
        custom_fields = [f for f in field_configs if not f.is_system]
        if custom_fields:
            existing = safe_json_loads(getattr(candidate, "custom_answers", "{}") or "{}", {})
            for f in custom_fields:
                if f.field_key in collected:
                    existing[f.field_key] = collected[f.field_key]
            candidate.custom_answers = safe_json_dumps(existing)

        self.db.flush()

    def _persist_role_answers(self, session: ChatSession, answers: Dict):
        """Save role-specific answers to stage_data for later profile generation."""
        pass

    def _get_or_create_candidate(self, session: ChatSession) -> "Candidate":
        from ..models import Candidate
        c = self.db.query(Candidate).filter(Candidate.session_id == session.id).first()
        if c:
            return c
        candidate = Candidate(session_id=session.id, role_id=session.role_id)
        self.db.add(candidate)
        self.db.flush()
        return candidate

    def _save_message(self, session_id: str, role: str, content: str, stage: str, metadata: Optional[Dict] = None):
        msg = ChatMessage(
            session_id=session_id,
            role=role,
            content=content,
            stage=stage,
            message_metadata=safe_json_dumps(metadata or {}),
        )
        self.db.add(msg)
        self.db.flush()
        return msg
