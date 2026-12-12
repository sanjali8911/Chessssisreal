from __future__ import annotations

import re
from urllib.parse import unquote

import httpx

from models import ChessComGameSummary, ChessComGamesResponse

CHESSCOM_USER_AGENT = "ChessGameReviewLocal/1.0 (https://localhost; contact: local-user@localhost)"


def _extract_opening_from_eco_url(eco_url: str | None) -> str | None:
    if not eco_url:
        return None
    slug = eco_url.rstrip("/").split("/")[-1]
    slug = unquote(slug)
    # Remove trailing move suffixes sometimes appended, replace dashes with spaces
    cleaned = re.sub(r"-+", " ", slug).strip()
    return cleaned or None


async def fetch_recent_chesscom_games(username: str, limit: int = 25) -> ChessComGamesResponse:
    clean_user = username.strip().lower()
    if not clean_user:
        raise ValueError("Username cannot be empty.")

    headers = {
        "User-Agent": CHESSCOM_USER_AGENT,
        "Accept": "application/json",
    }

    try:
        async with httpx.AsyncClient(headers=headers, timeout=30.0, follow_redirects=True) as client:
            archives_url = f"https://api.chess.com/pub/player/{clean_user}/games/archives"
            resp = await client.get(archives_url)
            if resp.status_code == 404:
                raise ValueError(f"Chess.com user '{username}' was not found.")
            if resp.status_code == 429:
                raise RuntimeError("Chess.com API rate limit reached. Please wait a moment and try again.")
            resp.raise_for_status()

            archives: list[str] = resp.json().get("archives", [])
            if not archives:
                return ChessComGamesResponse(username=username.strip(), games=[])

            collected: list[ChessComGameSummary] = []
            # Walk newest archives backwards until we collect `limit` standard chess games with PGN
            for archive_url in reversed(archives[-3:]):
                arch_resp = await client.get(archive_url)
                if arch_resp.status_code != 200:
                    continue
                raw_games = arch_resp.json().get("games", [])
                for g in reversed(raw_games):
                    pgn = g.get("pgn")
                    rules = g.get("rules", "chess")
                    if not pgn or rules != "chess":
                        continue
                    white = g.get("white") or {}
                    black = g.get("black") or {}
                    eco_url = g.get("eco")
                    collected.append(
                        ChessComGameSummary(
                            id=str(g.get("uuid") or g.get("url") or len(collected)),
                            url=g.get("url", ""),
                            pgn=pgn,
                            end_time=int(g.get("end_time", 0)),
                            time_class=g.get("time_class", "unknown"),
                            time_control=str(g.get("time_control", "")),
                            white_username=white.get("username", "White"),
                            white_rating=white.get("rating"),
                            white_result=white.get("result", ""),
                            black_username=black.get("username", "Black"),
                            black_rating=black.get("rating"),
                            black_result=black.get("result", ""),
                            eco_url=eco_url,
                            opening_name=_extract_opening_from_eco_url(eco_url),
                            rated=bool(g.get("rated", True)),
                        )
                    )
                    if len(collected) >= limit:
                        break
                if len(collected) >= limit:
                    break
    except httpx.TimeoutException as exc:
        raise RuntimeError("Timed out contacting Chess.com API. Please try again.") from exc
    except httpx.RequestError as exc:
        raise RuntimeError(f"Network error contacting Chess.com API: {exc}") from exc

    return ChessComGamesResponse(username=username.strip(), games=collected)
