from __future__ import annotations

import csv
import re
from dataclasses import dataclass

import chess

from config import BASE_DIR

ECO_DIR = BASE_DIR / "data" / "eco"
_MOVE_NUM_RE = re.compile(r"^\d+\.+$")


@dataclass(frozen=True)
class OpeningInfo:
    eco: str
    name: str
    pgn: str


class EcoBook:
    """In-memory Lichess ECO opening database indexed by EPD position."""

    def __init__(self) -> None:
        self._by_epd: dict[str, OpeningInfo] = {}
        self._in_book_epds: set[str] = set()
        self._loaded = False

    def load(self) -> None:
        if self._loaded:
            return
        if not ECO_DIR.exists():
            self._loaded = True
            return

        for tsv_file in sorted(ECO_DIR.glob("*.tsv")):
            with tsv_file.open("r", encoding="utf-8", newline="") as f:
                reader = csv.DictReader(f, delimiter="\t")
                for row in reader:
                    eco = (row.get("eco") or "").strip()
                    name = (row.get("name") or "").strip()
                    pgn = (row.get("pgn") or "").strip()
                    if not eco or not name or not pgn:
                        continue
                    board = chess.Board()
                    path_epds: list[str] = []
                    valid = True
                    for token in pgn.split():
                        if _MOVE_NUM_RE.match(token):
                            continue
                        try:
                            board.push_san(token)
                            path_epds.append(board.epd())
                        except ValueError:
                            valid = False
                            break
                    if valid and path_epds:
                        self._in_book_epds.update(path_epds)
                        self._by_epd[path_epds[-1]] = OpeningInfo(eco=eco, name=name, pgn=pgn)
        self._loaded = True

    def lookup_board(self, board: chess.Board) -> OpeningInfo | None:
        if not self._loaded:
            self.load()
        return self._by_epd.get(board.epd())

    def is_in_book(self, board: chess.Board) -> bool:
        if not self._loaded:
            self.load()
        return board.epd() in self._in_book_epds

    def lookup_fen(self, fen: str) -> OpeningInfo | None:
        try:
            board = chess.Board(fen)
        except ValueError:
            return None
        return self.lookup_board(board)

    @property
    def size(self) -> int:
        if not self._loaded:
            self.load()
        return len(self._by_epd)


eco_book = EcoBook()
