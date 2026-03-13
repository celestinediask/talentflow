import os
import uuid
import json
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Candidate, ChatSession
from ..models.stage_config import StageSettings
from ..config import settings
from ..services.chat_engine import ChatEngine

router = APIRouter()

ALLOWED_EXTENSIONS = {".pdf"}


def _get_max_size_bytes(db: Session) -> int:
    row = db.query(StageSettings).filter(StageSettings.stage == "document_upload").first()
    if row:
        try:
            cfg = json.loads(row.settings_json or "{}")
            mb = int(cfg.get("max_size_mb", settings.MAX_UPLOAD_SIZE_MB))
            return mb * 1024 * 1024
        except (ValueError, TypeError):
            pass
    return settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024


@router.post("/resume")
async def upload_resume(
    file: UploadFile = File(...),
    session_id: str = Form(...),
    db: Session = Depends(get_db),
):
    # Validate extension
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    # Read and validate size
    max_bytes = _get_max_size_bytes(db)
    max_mb = max_bytes // (1024 * 1024)
    content = await file.read()
    if len(content) > max_bytes:
        raise HTTPException(status_code=413, detail=f"File too large. Max {max_mb}MB")

    # Determine save path
    upload_dir = os.path.join(os.path.dirname(__file__), "..", "..", "uploads")
    os.makedirs(upload_dir, exist_ok=True)

    unique_name = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(upload_dir, unique_name)

    with open(file_path, "wb") as f:
        f.write(content)

    relative_path = f"uploads/{unique_name}"

    # Notify chat engine that file was uploaded
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if session and session.current_stage == "document_upload":
        engine = ChatEngine(db)
        bot_reply, special_action, is_complete = engine.process_message(
            session_id=session_id,
            content="[File uploaded]",
            message_type="file_uploaded",
            message_metadata={"file_uploaded": True, "resume_path": relative_path, "filename": file.filename},
        )
        return {
            "path": relative_path,
            "filename": file.filename,
            "bot_reply": bot_reply,
            "special_action": special_action,
            "session_complete": is_complete,
        }

    return {"path": relative_path, "filename": file.filename}
