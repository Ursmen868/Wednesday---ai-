import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / "config" / ".env", override=False)


def env_bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {
        "1", "true", "yes", "on"
    }


@dataclass
class Settings:
    ai_mode: str
    local_enabled: bool
    local_base_url: str
    local_model: str
    cloud_enabled: bool
    cloud_base_url: str
    cloud_model: str
    cloud_api_key: str

    @property
    def local_configured(self):
        return (
            self.local_enabled
            and bool(self.local_base_url)
            and bool(self.local_model)
        )

    @property
    def cloud_configured(self):
        return (
            self.cloud_enabled
            and bool(self.cloud_base_url)
            and bool(self.cloud_model)
            and bool(self.cloud_api_key)
        )


def get_settings() -> Settings:
    mode = os.getenv("AI_MODE", "hybrid").strip().lower()
    if mode not in {"local", "cloud", "hybrid"}:
        mode = "hybrid"

    return Settings(
        ai_mode=mode,
        local_enabled=env_bool("LOCAL_AI_ENABLED"),
        local_base_url=os.getenv(
            "LOCAL_AI_BASE_URL", "http://127.0.0.1:8080/v1"
        ).rstrip("/"),
        local_model=os.getenv("LOCAL_AI_MODEL", "").strip(),
        cloud_enabled=env_bool("CLOUD_AI_ENABLED"),
        cloud_base_url=os.getenv(
            "CLOUD_AI_BASE_URL", "https://api.openai.com/v1"
        ).rstrip("/"),
        cloud_model=os.getenv("CLOUD_AI_MODEL", "").strip(),
        cloud_api_key=os.getenv("CLOUD_AI_API_KEY", "").strip(),
    )


def get_allowed_origins() -> list[str]:
    raw = os.getenv("HELLBOT_ALLOWED_ORIGINS", "").strip()

    if not raw:
        return [
            "http://127.0.0.1:5173",
            "http://localhost:5173",
        ]

    origins = [item.strip().rstrip("/") for item in raw.split(",")]
    return list(dict.fromkeys(item for item in origins if item))


def get_session_secret_key() -> str:
    return os.getenv("SESSION_SECRET_KEY", "").strip()
