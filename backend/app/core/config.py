from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    APP_NAME: str = "TripPix AI API"
    APP_ENV: str = "development"
    DEBUG: bool = False

    DATABASE_URL: str = "sqlite:///./trippix_dev.db"

    SECRET_KEY: str = "dev-only-change-me-in-production-trippix-secret-key-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    BACKEND_CORS_ORIGINS: str = "http://localhost:8081,http://localhost:19006,http://localhost:3000"

    S3_BUCKET_NAME: str = "trippix-ai-private-dev"
    S3_REGION: str = "us-east-1"
    MAX_UPLOAD_SIZE_MB: int = 25

    INVITE_BASE_URL: str = "https://trippix.app/invite"
    BIOMETRIC_POLICY_VERSION: str = "2026-12-v1"
    FACE_MODEL_NAME: str = "arcface_r100"
    FACE_MODEL_VERSION: str = "insightface-buffalo_l-v1"

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        if len(value) < 24:
            raise ValueError("SECRET_KEY must be at least 24 characters long.")
        return value

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.BACKEND_CORS_ORIGINS.split(",") if origin.strip()]

    def validate_for_production(self) -> None:
        if self.APP_ENV.lower() == "production":
            if "dev-only" in self.SECRET_KEY or "replace" in self.SECRET_KEY:
                raise RuntimeError("Refusing to start in production with a placeholder SECRET_KEY.")
            if "*" in self.cors_origins:
                raise RuntimeError("Wildcard CORS origin '*' is forbidden in production.")
            if self.DATABASE_URL.startswith("sqlite"):
                raise RuntimeError("SQLite is not allowed in production; configure PostgreSQL DATABASE_URL.")


@lru_cache
def get_settings() -> Settings:
    return Settings()
