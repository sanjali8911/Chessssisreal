from __future__ import annotations

import csv
import io
import json
import sys
from pathlib import Path

import httpx
import zstandard as zstd

LICHESS_PUZZLE_CSV_ZST_URL = "https://database.lichess.org/lichess_db_puzzle.csv.zst"
DEFAULT_OUTPUT_PATH = Path(__file__).resolve().parents[1] / "data" / "puzzles.json"


class _HttpxByteStream(io.RawIOBase):
    """Wrap an httpx byte iterator as a readable stream for zstandard.stream_reader."""

    def __init__(self, byte_iter) -> None:
        self._iter = byte_iter
        self._buf = b""

    def readable(self) -> bool:
        return True

    def readinto(self, b) -> int:
        while not self._buf:
            try:
                self._buf = next(self._iter)
            except StopIteration:
                return 0
        n = min(len(b), len(self._buf))
        b[:n] = self._buf[:n]
        self._buf = self._buf[n:]
        return n


def sync_lichess_puzzles(
    target_count: int = 5000,
    min_popularity: int = 85,
    min_plays: int = 500,
    min_rating: int = 900,
    max_rating: int = 1900,
    output_path: Path = DEFAULT_OUTPUT_PATH,
) -> int:
    """Stream Lichess puzzle CSV.zst and save filtered puzzles to output_path."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    collected: list[dict[str, object]] = []

    headers = {
        "User-Agent": "SanjaliReviews/1.0 (https://localhost; offline-puzzle-sync)",
    }

    with httpx.Client(timeout=60.0, follow_redirects=True, headers=headers) as client:
        with client.stream("GET", LICHESS_PUZZLE_CSV_ZST_URL) as resp:
            resp.raise_for_status()
            dctx = zstd.ZstdDecompressor()
            with dctx.stream_reader(_HttpxByteStream(resp.iter_bytes(65536))) as reader:
                text_stream = io.TextIOWrapper(reader, encoding="utf-8", errors="replace")
                csv_reader = csv.DictReader(text_stream)
                for row in csv_reader:
                    try:
                        rating = int(row.get("Rating") or 0)
                        popularity = int(row.get("Popularity") or 0)
                        nb_plays = int(row.get("NbPlays") or 0)
                    except ValueError:
                        continue

                    if popularity < min_popularity or nb_plays < min_plays:
                        continue
                    if rating < min_rating or rating > max_rating:
                        continue

                    pid = (row.get("PuzzleId") or "").strip()
                    fen = (row.get("FEN") or "").strip()
                    moves = (row.get("Moves") or "").strip().split()
                    themes = (row.get("Themes") or "").strip().split()
                    if not pid or not fen or len(moves) < 2:
                        continue

                    collected.append(
                        {
                            "id": pid,
                            "fen": fen,
                            "moves": moves,
                            "rating": rating,
                            "themes": themes,
                        }
                    )
                    if len(collected) >= target_count:
                        break

    if not collected:
        raise RuntimeError("No puzzles matched the filter criteria from Lichess database.")

    tmp_path = output_path.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(collected, separators=(",", ":")), encoding="utf-8")
    tmp_path.replace(output_path)
    return len(collected)


if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUTPUT_PATH
    count = sync_lichess_puzzles(output_path=out)
    print(f"Saved {count} puzzles to {out}")
