import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip() or "gemini-3.8-flash"
DATA_PATH: Path = Path(os.getenv("DATA_PATH", str(BASE_DIR / "data" / "corridor.json")))
GEMINI_TIMEOUT_SEC: float = 8.0
MAX_INPUT_CHARS: int = 300
