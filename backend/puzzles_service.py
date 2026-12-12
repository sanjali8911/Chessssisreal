from __future__ import annotations

import json
import random
import threading
from pathlib import Path

import chess
import httpx

from config import BASE_DIR
from models import PuzzlePayload, PuzzleStatusResponse, PuzzleSyncResponse
from scripts.fetch_lichess_puzzles import sync_lichess_puzzles

LICHESS_PUZZLES_PATH = BASE_DIR / "data" / "puzzles.json"
BUNDLED_PUZZLES_PATH = BASE_DIR.parent / "frontend" / "src" / "data" / "tacticsPuzzles.json"

_LOCK = threading.Lock()
_LOADED = False
_PUZZLES: list[PuzzlePayload] = []
_IS_SYNCED = False


def load_puzzles(force: bool = False) -> None:
    global _LOADED, _PUZZLES, _IS_SYNCED
    with _LOCK:
        if _LOADED and not force:
            return
        loaded: list[PuzzlePayload] = []
        synced = False

        if LICHESS_PUZZLES_PATH.exists():
            try:
                raw = json.loads(LICHESS_PUZZLES_PATH.read_text(encoding="utf-8"))
                if isinstance(raw, list) and raw:
                    loaded = [PuzzlePayload.model_validate(item) for item in raw]
                    synced = True
            except Exception:
                loaded = []
                synced = False

        if not loaded and BUNDLED_PUZZLES_PATH.exists():
            try:
                raw = json.loads(BUNDLED_PUZZLES_PATH.read_text(encoding="utf-8"))
                if isinstance(raw, list):
                    loaded = [PuzzlePayload.model_validate(item) for item in raw]
                    synced = False
            except Exception:
                loaded = []

        _PUZZLES = loaded
        _IS_SYNCED = synced
        _LOADED = True


def get_puzzles_status() -> PuzzleStatusResponse:
    load_puzzles()
    return PuzzleStatusResponse(
        count=len(_PUZZLES),
        synced=_IS_SYNCED,
        source="lichess_db" if _IS_SYNCED else "bundled",
    )


def get_random_puzzle(
    min_rating: int | None = None,
    max_rating: int | None = None,
    theme: str | None = None,
    exclude_ids: set[str] | None = None,
) -> PuzzlePayload:
    load_puzzles()
    if not _PUZZLES:
        raise ValueError("No puzzles available.")

    clean_theme = (theme or "").strip()
    if clean_theme.lower() == "all":
        clean_theme = ""

    def matches(p: PuzzlePayload, ignore_excluded: bool = False) -> bool:
        if not ignore_excluded and exclude_ids and p.id in exclude_ids:
            return False
        if min_rating is not None and p.rating < min_rating:
            return False
        if max_rating is not None and p.rating > max_rating:
            return False
        if clean_theme and clean_theme not in p.themes:
            return False
        return True

    pool = [p for p in _PUZZLES if matches(p, ignore_excluded=False)]
    if not pool:
        pool = [p for p in _PUZZLES if matches(p, ignore_excluded=True)]
    if not pool and clean_theme:
        # Relax theme if current rating/theme combo is empty
        pool = [
            p
            for p in _PUZZLES
            if (min_rating is None or p.rating >= min_rating)
            and (max_rating is None or p.rating <= max_rating)
        ]
    if not pool:
        pool = _PUZZLES

    return random.choice(pool)


def run_puzzle_sync() -> PuzzleSyncResponse:
    count = sync_lichess_puzzles(output_path=LICHESS_PUZZLES_PATH)
    load_puzzles(force=True)
    return PuzzleSyncResponse(
        count=count,
        synced=True,
        source="lichess_db",
        message=f"Downloaded and loaded {count} Lichess puzzles.",
    )


async def fetch_daily_puzzle() -> PuzzlePayload:
    headers = {
        "User-Agent": "SanjaliReviews/1.0 (https://localhost; daily-puzzle)",
        "Accept": "application/json",
    }
    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True, headers=headers) as client:
            resp = await client.get("https://lichess.org/api/puzzle/daily")
            resp.raise_for_status()
            data = resp.json()
    except httpx.TimeoutException as exc:
        raise RuntimeError("Timed out contacting Lichess daily puzzle API.") from exc
    except httpx.RequestError as exc:
        raise RuntimeError(f"Network error contacting Lichess daily puzzle API: {exc}") from exc
    except httpx.HTTPStatusError as exc:
        raise RuntimeError(f"Lichess daily puzzle API returned HTTP {exc.response.status_code}.") from exc

    puzzle_raw = data.get("puzzle") or {}
    game_raw = data.get("game") or {}
    pid = str(puzzle_raw.get("id") or "daily")
    rating = int(puzzle_raw.get("rating") or 1500)
    themes = [str(t) for t in (puzzle_raw.get("themes") or [])]
    solution = [str(m) for m in (puzzle_raw.get("solution") or [])]

    pgn_tokens = str(game_raw.get("pgn") or "").split()
    initial_ply = puzzle_raw.get("initialPly")
    last_move = puzzle_raw.get("lastMove")

    fen_before_setup: str | None = None
    setup_uci: str | None = None

    if isinstance(initial_ply, int) and len(pgn_tokens) > initial_ply >= 0:
        board = chess.Board()
        for tok in pgn_tokens[:initial_ply]:
            board.push_san(tok)
        fen_before_setup = board.fen()
        mv = board.parse_san(pgn_tokens[initial_ply])
        setup_uci = mv.uci()

    if fen_before_setup and setup_uci and solution:
        return PuzzlePayload(
            id=f"daily_{pid}",
            fen=fen_before_setup,
            moves=[setup_uci, *solution],
            rating=rating,
            themes=themes,
        )

    # Fallback if daily API omits PGN
    fallback_fen = str(puzzle_raw.get("fen") or chess.STARTING_FEN)
    if last_move and solution:
        return PuzzlePayload(
            id=f"daily_{pid}",
            fen=fallback_fen,
            moves=[*solution],
            rating=rating,
            themes=themes,
        )
    raise RuntimeError("Unexpected response format from Lichess daily puzzle API.")
