from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DEFAULT_STOCKFISH_SETTING = r"C:\stockfish-windows-x86-64-universal"
DEFAULT_GEMINI_MODEL = "gemini-3.6-flash"
DEFAULT_GEMINI_FALLBACK_MODELS = [
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-3.7-flash",
    "gemini-3.8-flash",
]


def get_env_str(key: str, default: str = "") -> str:
    return os.getenv(key, default).strip()


GEMINI_MODEL = get_env_str("GEMINI_MODEL", DEFAULT_GEMINI_MODEL) or DEFAULT_GEMINI_MODEL


def get_env_int(key: str, default: int) -> int:
    raw = os.getenv(key, "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def resolve_stockfish_path(override: str | None = None) -> str:
    """Resolve Stockfish executable path from an explicit file or directory."""
    raw = (override or get_env_str("STOCKFISH_PATH", DEFAULT_STOCKFISH_SETTING)).strip('"').strip("'")
    p = Path(raw)

    if p.is_file():
        return str(p)

    if p.is_dir():
        # Prefer stockfish*.exe inside the directory tree
        matches = sorted(p.rglob("stockfish*.exe"))
        if matches:
            return str(matches[0])
        any_exe = sorted(p.rglob("*.exe"))
        if any_exe:
            return str(any_exe[0])

    return str(p)


def get_default_depth() -> int:
    return max(6, min(26, get_env_int("DEFAULT_ENGINE_DEPTH", 16)))


def get_engine_threads() -> int:
    return max(1, min(16, get_env_int("ENGINE_THREADS", 2)))


def get_engine_hash_mb() -> int:
    return max(16, min(2048, get_env_int("ENGINE_HASH_MB", 128)))


def _split_csv_or_lines(raw: str) -> list[str]:
    items: list[str] = []
    for part in raw.replace("\n", ",").replace(";", ",").split(","):
        cleaned = part.strip()
        if cleaned and cleaned not in items:
            items.append(cleaned)
    return items


def get_gemini_api_keys(header_key: str | None = None) -> list[str]:
    """Return all configured Gemini API keys (header key(s) first, then .env keys)."""
    keys: list[str] = []
    if header_key:
        for k in _split_csv_or_lines(header_key):
            if k not in keys:
                keys.append(k)
    for env_var in ("GEMINI_API_KEY", "GEMINI_API_KEYS"):
        for k in _split_csv_or_lines(get_env_str(env_var, "")):
            if k not in keys:
                keys.append(k)
    return keys


def get_gemini_api_key(header_key: str | None = None) -> str:
    keys = get_gemini_api_keys(header_key)
    return keys[0] if keys else ""


def get_gemini_models() -> list[str]:
    """Return ordered list of Gemini models to try (primary first, then fast fallbacks)."""
    models: list[str] = [GEMINI_MODEL]
    env_fallbacks = _split_csv_or_lines(get_env_str("GEMINI_FALLBACK_MODELS", ""))
    for m in (env_fallbacks or DEFAULT_GEMINI_FALLBACK_MODELS):
        if m not in models:
            models.append(m)
    return models


def get_lichess_token(header_token: str | None = None) -> str:
    if header_token and header_token.strip():
        return header_token.strip()
    return get_env_str("LICHESS_API_TOKEN", "")
