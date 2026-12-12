from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Literal

import chess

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

PIECE_VALUES = {
    chess.PAWN: 1,
    chess.KNIGHT: 3,
    chess.BISHOP: 3,
    chess.ROOK: 5,
    chess.QUEEN: 9,
    chess.KING: 0,
}


def cp_to_win_percent(cp: float) -> float:
    """Convert centipawns (from a side's POV) to Win% [0, 100] via Lichess/Chess.com logistic curve."""
    clamped = max(-4000.0, min(4000.0, float(cp)))
    return 50.0 + 50.0 * (2.0 / (1.0 + math.exp(-0.00368208 * clamped)) - 1.0)


def eval_to_win_percent(cp: int | None, mate: int | None, pov_white: bool = True) -> float:
    """Return Win% [0, 100] from White's POV (or Black's POV if pov_white=False).

    Inputs `cp` and `mate` are always stored in White's POV.
    """
    sign = 1 if pov_white else -1
    if mate is not None:
        if mate == 0:
            return 100.0 if pov_white else 0.0
        m = mate * sign
        return 100.0 if m > 0 else 0.0
    if cp is None:
        return 50.0
    return cp_to_win_percent(cp * sign)


def eval_to_expected_points(cp: int | None, mate: int | None, mover_is_white: bool) -> float:
    """Expected points in [0.0, 1.0] from the mover's perspective."""
    return eval_to_win_percent(cp, mate, pov_white=mover_is_white) / 100.0


def move_accuracy_from_win_loss(win_loss: float) -> float:
    """Compute Chess.com-style move accuracy [0, 100] from Win% drop."""
    wl = max(0.0, float(win_loss))
    acc = 103.1668 * math.exp(-0.04354 * wl) - 3.1669
    return round(max(0.0, min(100.0, acc)), 1)


def _material_balance(board: chess.Board, color: chess.Color) -> int:
    total = 0
    for pt, val in PIECE_VALUES.items():
        if pt == chess.KING:
            continue
        total += len(board.pieces(pt, color)) * val
        total -= len(board.pieces(pt, not color)) * val
    return total


def _is_meaningful_sacrifice(board_before: chess.Board, move: chess.Move, mover_color: chess.Color) -> bool:
    """Heuristic check for Brilliant move detection: did the move offer/sacrifice material?"""
    board_after = board_before.copy()
    captured = board_before.piece_at(move.to_square)
    captured_val = PIECE_VALUES.get(captured.piece_type, 0) if captured else 0
    moving_piece = board_before.piece_at(move.from_square)
    if not moving_piece or moving_piece.piece_type == chess.PAWN:
        return False
    moving_val = PIECE_VALUES.get(moving_piece.piece_type, 0)

    board_after.push(move)
    if board_after.is_checkmate():
        return False

    # Check if the moved piece landed on a square attacked by opponent and worth more than any captured piece,
    # OR if any non-pawn piece of mover is newly hanging/under-defended after the move.
    opp_color = not mover_color
    if moving_val > captured_val + 1:
        attackers = board_after.attackers(opp_color, move.to_square)
        defenders = board_after.attackers(mover_color, move.to_square)
        # Attacked by a lesser piece or undefended
        if attackers:
            min_attacker_val = min(
                PIECE_VALUES.get(board_after.piece_at(sq).piece_type, 9)
                for sq in attackers
                if board_after.piece_at(sq) is not None
            )
            if min_attacker_val < moving_val or not defenders:
                return True

    # Also check if another valuable piece (N/B/R/Q) is left en prise on an attacked square
    for sq in chess.SQUARES:
        pc = board_after.piece_at(sq)
        if not pc or pc.color != mover_color or pc.piece_type in (chess.PAWN, chess.KING):
            continue
        val = PIECE_VALUES[pc.piece_type]
        if val <= captured_val + 1:
            continue
        attackers = board_after.attackers(opp_color, sq)
        if not attackers:
            continue
        defenders = board_after.attackers(mover_color, sq)
        min_atk = min(
            PIECE_VALUES.get(board_after.piece_at(a).piece_type, 9)
            for a in attackers
            if board_after.piece_at(a) is not None
        )
        if min_atk < val or (len(attackers) > len(defenders) and val >= 3):
            return True

    return False


@dataclass
class MoveClassificationResult:
    classification: Classification
    ep_before: float
    ep_after: float
    ep_loss: float
    win_loss: float
    accuracy: float


def classify_move(
    board_before: chess.Board,
    move: chess.Move,
    cp_before: int | None,
    mate_before: int | None,
    cp_after: int | None,
    mate_after: int | None,
    best_move_uci: str | None,
    second_cp_before: int | None = None,
    second_mate_before: int | None = None,
    is_book: bool = False,
) -> MoveClassificationResult:
    """Classify a move using Expected Points / Win% drop."""
    mover_is_white = board_before.turn == chess.WHITE
    ep_before = eval_to_expected_points(cp_before, mate_before, mover_is_white)
    ep_after = eval_to_expected_points(cp_after, mate_after, mover_is_white)

    # Handle mate-to-mate nuances: keeping a forced mate for the mover shouldn't incur large loss
    mover_sign = 1 if mover_is_white else -1
    had_forced_mate = mate_before is not None and (mate_before * mover_sign) > 0
    kept_forced_mate = mate_after is not None and (mate_after * mover_sign) > 0

    if is_book:
        return MoveClassificationResult(
            classification="Book",
            ep_before=round(ep_before, 4),
            ep_after=round(ep_after, 4),
            ep_loss=0.0,
            win_loss=0.0,
            accuracy=100.0,
        )

    is_top_engine_move = bool(best_move_uci and move.uci() == best_move_uci)

    if had_forced_mate and kept_forced_mate:
        ep_loss = 0.0
    elif is_top_engine_move:
        ep_loss = 0.0
    else:
        ep_loss = max(0.0, ep_before - ep_after)

    win_loss = ep_loss * 100.0
    accuracy = move_accuracy_from_win_loss(win_loss)

    ep_second = (
        eval_to_expected_points(second_cp_before, second_mate_before, mover_is_white)
        if (second_cp_before is not None or second_mate_before is not None)
        else None
    )

    # Determine classification
    classification: Classification
    if win_loss <= 1.8 and ep_before < 0.92 and ep_after >= 0.45 and _is_meaningful_sacrifice(board_before, move, board_before.turn):
        classification = "Brilliant"
    elif (
        (is_top_engine_move or win_loss <= 1.0)
        and ep_second is not None
        and (ep_before - ep_second) * 100.0 >= 15.0
        and ep_before < 0.93
        and ep_after >= 0.42
    ):
        classification = "Great"
    elif is_top_engine_move or win_loss <= 0.5:
        classification = "Best"
    elif win_loss <= 2.5:
        classification = "Excellent"
    elif win_loss <= 6.0:
        classification = "Good"
    elif win_loss <= 12.0:
        classification = "Inaccuracy"
    else:
        # Distinguish Miss vs Mistake vs Blunder:
        # Miss: mover had a clear winning advantage (ep_before >= 0.75 or forced mate),
        # dropped >= 18% Win%, yet remains equal or better (ep_after >= 0.45).
        if (ep_before >= 0.75 or had_forced_mate) and win_loss >= 18.0 and ep_after >= 0.45:
            classification = "Miss"
        elif win_loss <= 22.0:
            classification = "Mistake"
        else:
            classification = "Blunder"

    return MoveClassificationResult(
        classification=classification,
        ep_before=round(ep_before, 4),
        ep_after=round(ep_after, 4),
        ep_loss=round(ep_loss, 4),
        win_loss=round(win_loss, 2),
        accuracy=accuracy,
    )
