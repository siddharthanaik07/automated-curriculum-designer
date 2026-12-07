"""Configuration loader using python-dotenv."""

from pathlib import Path
import os
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BACKEND_DIR / ".env"

# Load backend/.env if present without overriding existing process env vars
load_dotenv(dotenv_path=ENV_PATH, override=False)


def get_groq_api_key() -> str:
    """Return the configured Groq API key (empty string if unset)."""
    load_dotenv(dotenv_path=ENV_PATH, override=False)
    return os.getenv("GROQ_API_KEY", "").strip()


def get_groq_model() -> str:
    """Return the configured Groq model identifier."""
    load_dotenv(dotenv_path=ENV_PATH, override=False)
    return os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip() or "llama-3.3-70b-versatile"


def get_db_path() -> Path:
    """Return the SQLite database file path."""
    override = os.getenv("CURRICULUM_DB_PATH", "").strip()
    if override:
        return Path(override)
    return BACKEND_DIR / "curriculum.db"
