from __future__ import annotations

import time
from typing import Literal

import chess
import httpx

from config import get_lichess_token
from models import ExplorerMove, ExplorerOpening, ExplorerResponse

LICHESS_EXPLORER_USER_AGENT = "SanjaliReviews/1.0 (https://localhost; local-chess-review)"
CACHE_TTL_SECONDS = 300.0
MAX_CACHE_ITEMS = 512

# Keyed by (fen, db, has_token) -> (timestamp, ExplorerResponse)
_EXPLORER_CACHE: dict[tuple[str, str, bool], tuple[float, ExplorerResponse]] = {}


async def fetch_opening_explorer(
    fen: str,
    db: Literal["lichess", "masters"] = "masters",
    header_token: str | None = None,
) -> ExplorerResponse:
    try:
        board = chess.Board(fen.strip())
    except ValueError as exc:
        raise ValueError(f"Invalid FEN for Opening Explorer: {exc}") from exc

    clean_fen = board.fen()
    token = get_lichess_token(header_token)
    cache_key = (clean_fen, db, bool(token))
    now = time.monotonic()

    cached = _EXPLORER_CACHE.get(cache_key)
    if cached is not None and (now - cached[0]) < CACHE_TTL_SECONDS:
        return cached[1]

    if db == "masters":
        url = "https://explorer.lichess.org/masters"
        params = {
            "fen": clean_fen,
            "moves": "12",
            "topGames": "0",
        }
    else:
        url = "https://explorer.lichess.org/lichess"
        params = {
            "variant": "standard",
            "speeds": "rapid,classical,blitz",
            "ratings": "1200,1400,1600",
            "fen": clean_fen,
            "moves": "12",
            "topGames": "0",
            "recentGames": "0",
        }

    headers: dict[str, str] = {
        "User-Agent": LICHESS_EXPLORER_USER_AGENT,
        "Accept": "application/json",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"

    try:
        async with httpx.AsyncClient(headers=headers, timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(url, params=params)
    except httpx.TimeoutException as exc:
        raise RuntimeError("Timed out reaching Lichess Opening Explorer. Please try again.") from exc
    except httpx.RequestError as exc:
        raise RuntimeError(f"Network error contacting Lichess Opening Explorer: {exc}") from exc

    if resp.status_code == 401:
        return ExplorerResponse(
            fen=clean_fen,
            db=db,
            white=0,
            draws=0,
            black=0,
            total=0,
            moves=[],
            requires_token=True,
            notice=(
                "Lichess's Club Players database requires a free Lichess personal API token "
                "(lichess.org/account/oauth/token). Add it in Settings or switch to Masters."
            ),
        )

    if resp.status_code == 429:
        raise RuntimeError("Lichess Opening Explorer rate limit reached. Please wait a few seconds and retry.")

    if resp.status_code >= 400:
        raise RuntimeError(f"Lichess Opening Explorer returned HTTP {resp.status_code}.")

    data = resp.json()
    white_tot = int(data.get("white", 0) or 0)
    draws_tot = int(data.get("draws", 0) or 0)
    black_tot = int(data.get("black", 0) or 0)

    opening_raw = data.get("opening")
    opening = (
        ExplorerOpening(eco=opening_raw.get("eco"), name=opening_raw.get("name"))
        if isinstance(opening_raw, dict) and (opening_raw.get("eco") or opening_raw.get("name"))
        else None
    )

    moves: list[ExplorerMove] = []
    for m in data.get("moves", []):
        w = int(m.get("white", 0) or 0)
        d = int(m.get("draws", 0) or 0)
        b = int(m.get("black", 0) or 0)
        tot = w + d + b
        op_raw = m.get("opening")
        m_op = (
            ExplorerOpening(eco=op_raw.get("eco"), name=op_raw.get("name"))
            if isinstance(op_raw, dict) and (op_raw.get("eco") or op_raw.get("name"))
            else None
        )
        moves.append(
            ExplorerMove(
                uci=str(m.get("uci", "")),
                san=str(m.get("san", "")),
                white=w,
                draws=d,
                black=b,
                total=tot,
                average_rating=m.get("averageRating"),
                opening=m_op,
            )
        )

    result = ExplorerResponse(
        fen=clean_fen,
        db=db,
        white=white_tot,
        draws=draws_tot,
        black=black_tot,
        total=white_tot + draws_tot + black_tot,
        opening=opening,
        moves=moves,
        requires_token=False,
        notice=None,
    )

    if len(_EXPLORER_CACHE) >= MAX_CACHE_ITEMS:
        _EXPLORER_CACHE.clear()
    _EXPLORER_CACHE[cache_key] = (now, result)
    return result
