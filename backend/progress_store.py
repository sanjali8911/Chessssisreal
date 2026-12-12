from __future__ import annotations

import json
import threading
from pathlib import Path

from config import BASE_DIR
from models import (
    BlunderPuzzlePayload,
    GameHistoryEntry,
    ProgressPayload,
    RecordGameProgressRequest,
)

PROGRESS_FILE = BASE_DIR / "data" / "progress.json"
_LOCK = threading.Lock()


def _ensure_file() -> None:
    PROGRESS_FILE.parent.mkdir(parents=True, exist_ok=True)
    if not PROGRESS_FILE.exists():
        default_payload = ProgressPayload()
        PROGRESS_FILE.write_text(default_payload.model_dump_json(indent=2), encoding="utf-8")


def load_progress() -> ProgressPayload:
    with _LOCK:
        _ensure_file()
        try:
            raw = PROGRESS_FILE.read_text(encoding="utf-8")
            data = json.loads(raw) if raw.strip() else {}
            return ProgressPayload.model_validate(data)
        except Exception:
            fallback = ProgressPayload()
            PROGRESS_FILE.write_text(fallback.model_dump_json(indent=2), encoding="utf-8")
            return fallback


def save_progress(payload: ProgressPayload) -> ProgressPayload:
    with _LOCK:
        PROGRESS_FILE.parent.mkdir(parents=True, exist_ok=True)
        tmp = PROGRESS_FILE.with_suffix(".json.tmp")
        tmp.write_text(payload.model_dump_json(indent=2), encoding="utf-8")
        tmp.replace(PROGRESS_FILE)
        return payload


def record_game_and_blunders(req: RecordGameProgressRequest) -> ProgressPayload:
    with _LOCK:
        _ensure_file()
        try:
            raw = PROGRESS_FILE.read_text(encoding="utf-8")
            current = ProgressPayload.model_validate(json.loads(raw) if raw.strip() else {})
        except Exception:
            current = ProgressPayload()

        if req.game is not None:
            existing_ids = {g.id for g in current.gameHistory}
            if req.game.id not in existing_ids:
                current.gameHistory.insert(0, req.game)
                current.gameHistory = current.gameHistory[:200]

        by_fen: dict[str, BlunderPuzzlePayload] = {b.fen: b for b in current.blunderPuzzles}
        for bp in req.blunders:
            if bp.fen not in by_fen:
                current.blunderPuzzles.insert(0, bp)
                by_fen[bp.fen] = bp

        tmp = PROGRESS_FILE.with_suffix(".json.tmp")
        tmp.write_text(current.model_dump_json(indent=2), encoding="utf-8")
        tmp.replace(PROGRESS_FILE)
        return current
