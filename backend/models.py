from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

Classification = Literal[
    "Book",
    "Brilliant",
    "Great",
    "Best",
    "Excellent",
    "Good",
    "Inaccuracy",
    "Mistake",
    "Miss",
    "Blunder",
]


class OpeningPayload(BaseModel):
    eco: str
    name: str


class MoveNodePayload(BaseModel):
    id: str
    parent_id: str | None = None
    children: list[str] = Field(default_factory=list)
    ply: int
    move_number: int
    mover_color: Literal["w", "b"] | None = None
    side_to_move: Literal["w", "b"]
    uci: str | None = None
    san: str | None = None
    from_sq: str | None = None
    to_sq: str | None = None
    fen: str
    eval_cp: int | None = None
    eval_mate: int | None = None
    win_pct_white: float = 50.0
    classification: Classification | None = None
    win_loss: float = 0.0
    accuracy: float | None = None
    best_move_uci: str | None = None
    best_move_san: str | None = None
    best_eval_cp: int | None = None
    best_eval_mate: int | None = None
    pv_uci: list[str] = Field(default_factory=list)
    pv_san: list[str] = Field(default_factory=list)
    opening_eco: str | None = None
    opening_name: str | None = None
    is_book: bool = False
    is_mainline: bool = True
    is_first_out_of_book: bool = False
    short_explanation: str | None = None


class GameSummaryPayload(BaseModel):
    white_accuracy: float
    black_accuracy: float
    white_counts: dict[str, int]
    black_counts: dict[str, int]


class AnalyzeGameRequest(BaseModel):
    pgn: str | None = None
    fen: str | None = None
    depth: int | None = Field(default=None, ge=6, le=26)


class AnalyzeGameResponse(BaseModel):
    root_id: str
    nodes: dict[str, MoveNodePayload]
    headers: dict[str, str]
    opening: OpeningPayload | None = None
    summary: GameSummaryPayload
    depth: int
    first_out_of_book_id: str | None = None


class AnalyzeBranchRequest(BaseModel):
    parent_fen: str
    move_uci: str
    parent_id: str
    parent_ply: int
    parent_is_book: bool = False
    depth: int | None = Field(default=None, ge=6, le=26)
    node_id: str | None = None


class AnalyzePositionRequest(BaseModel):
    fen: str
    depth: int | None = Field(default=None, ge=6, le=28)


class AnalyzePositionResponse(BaseModel):
    fen: str
    depth: int
    eval_cp: int | None = None
    eval_mate: int | None = None
    win_pct_white: float
    best_move_uci: str | None = None
    best_move_san: str | None = None
    pv_uci: list[str] = Field(default_factory=list)
    pv_san: list[str] = Field(default_factory=list)


class ExplainRequest(BaseModel):
    fen_before: str
    move_uci: str | None = None
    fen_after: str | None = None
    classification: Classification | None = None
    depth: int | None = Field(default=None, ge=8, le=26)
    opening_name: str | None = None
    opening_eco: str | None = None
    endgame_title: str | None = None
    endgame_goal: Literal["win", "draw"] | None = None
    move_history_san: list[str] | None = None
    last_move_uci: str | None = None
    explain_mode: Literal["default", "opening_idea", "endgame", "book_move"] = "default"


class RefutationStep(BaseModel):
    ply_offset: int
    move_number: int
    turn: Literal["w", "b"]
    uci: str
    san: str
    from_sq: str
    to_sq: str
    fen: str


class ExplainResponse(BaseModel):
    explanation: str
    cached: bool
    model: str
    fallback_used: bool = False
    fallback_reason: str | None = None
    line_start_fen: str
    line_label: str
    steps: list[RefutationStep]
    tactical_facts: list[str]
    best_move_uci: str | None = None
    best_move_san: str | None = None
    eval_before_text: str
    eval_after_text: str


class ChessComGameSummary(BaseModel):
    id: str
    url: str
    pgn: str
    end_time: int
    time_class: str
    time_control: str
    white_username: str
    white_rating: int | None = None
    white_result: str
    black_username: str
    black_rating: int | None = None
    black_result: str
    eco_url: str | None = None
    opening_name: str | None = None
    rated: bool = True


class ChessComGamesResponse(BaseModel):
    username: str
    games: list[ChessComGameSummary]


class HealthResponse(BaseModel):
    status: str
    stockfish_path: str
    stockfish_ready: bool
    stockfish_error: str | None = None
    eco_positions_loaded: int
    default_depth: int
    gemini_configured_in_env: bool
    gemini_model: str
    lichess_token_configured: bool = False


class ExplorerOpening(BaseModel):
    eco: str | None = None
    name: str | None = None


class ExplorerMove(BaseModel):
    uci: str
    san: str
    white: int
    draws: int
    black: int
    total: int
    average_rating: int | None = None
    opening: ExplorerOpening | None = None


class ExplorerResponse(BaseModel):
    fen: str
    db: Literal["lichess", "masters"]
    white: int
    draws: int
    black: int
    total: int
    opening: ExplorerOpening | None = None
    moves: list[ExplorerMove] = Field(default_factory=list)
    requires_token: bool = False
    notice: str | None = None


class DrillNodePayload(BaseModel):
    id: str
    parent_id: str | None = None
    children: list[str] = Field(default_factory=list)
    ply: int
    move_number: int
    mover_color: Literal["w", "b"] | None = None
    side_to_move: Literal["w", "b"]
    uci: str | None = None
    san: str | None = None
    from_sq: str | None = None
    to_sq: str | None = None
    fen: str


class ParsePgnTreeRequest(BaseModel):
    pgn: str


class ParsePgnTreeResponse(BaseModel):
    root_id: str
    nodes: dict[str, DrillNodePayload]
    headers: dict[str, str]
    opening: OpeningPayload | None = None
    total_lines: int


class BlunderPuzzlePayload(BaseModel):
    id: str
    fen: str
    moverColor: Literal["w", "b"]
    moveNumber: int = 1
    badMoveUci: str
    badMoveSan: str
    bestMoveUci: str
    bestMoveSan: str
    evalSwing: float = 0.0
    classification: str = "Blunder"
    openingName: str | None = None
    solvedCount: int = 0
    createdAt: int = 0


class GameHistoryEntry(BaseModel):
    id: str
    date: str
    opening: str
    eco: str | None = None
    color: Literal["w", "b", "both"] = "both"
    overallAccuracy: float
    openingAccuracy: float | None = None
    middlegameAccuracy: float | None = None
    endgameAccuracy: float | None = None


class EndgameProgressEntry(BaseModel):
    completed: bool = False
    attempts: int = 0
    bestResult: str | None = None
    updatedAt: int = 0


class ProgressPayload(BaseModel):
    blunderPuzzles: list[BlunderPuzzlePayload] = Field(default_factory=list)
    solvedTacticIds: list[str] = Field(default_factory=list)
    gameHistory: list[GameHistoryEntry] = Field(default_factory=list)
    endgameProgress: dict[str, EndgameProgressEntry] = Field(default_factory=dict)


class RecordGameProgressRequest(BaseModel):
    game: GameHistoryEntry | None = None
    blunders: list[BlunderPuzzlePayload] = Field(default_factory=list)


class PuzzlePayload(BaseModel):
    id: str
    fen: str
    moves: list[str]
    rating: int
    themes: list[str] = Field(default_factory=list)


class PuzzleStatusResponse(BaseModel):
    count: int
    synced: bool
    source: Literal["lichess_db", "bundled"]


class PuzzleSyncResponse(BaseModel):
    count: int
    synced: bool
    source: Literal["lichess_db", "bundled"]
    message: str
