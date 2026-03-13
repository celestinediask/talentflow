from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./hrbot.db"
    AI_BACKEND: str = "mock"  # "mock" or "openai"
    OPENAI_API_KEY: Optional[str] = None
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USERNAME: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    CALENDLY_URL: str = "https://calendly.com/your-org/interview"
    SHORTLIST_TOP_N: int = 10
    SECRET_KEY: str = "change-me-in-production"
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_SIZE_MB: int = 10

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
