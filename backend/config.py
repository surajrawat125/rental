import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


class Config:
    SECRET_KEY = os.environ.get("RENTMATE_SECRET_KEY", "rentmate-dev-secret-key-change-in-prod")
    DATABASE_URL = os.environ.get(
        "DATABASE_URL",
        f"sqlite:///{(BASE_DIR / 'rentmate.db').as_posix()}",
    )
    UPLOAD_FOLDER = Path(os.environ.get("RENTMATE_UPLOAD_DIR", BASE_DIR / "uploads"))
    MAX_CONTENT_LENGTH = 8 * 1024 * 1024  # 8 MB upload cap
    TOKEN_EXPIRY_SECONDS = int(os.environ.get("RENTMATE_TOKEN_EXPIRY", 60 * 60 * 24 * 7))
