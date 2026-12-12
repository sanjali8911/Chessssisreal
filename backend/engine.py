from __future__ import annotations

import io
import threading
import uuid
from dataclasses import dataclass
from typing import Callable

import chess
import chess.engine
import chess.pgn

from config import get_default_depth, get_engine_hash_mb, get_engine_threads, resolve_stockfish_path
from eco import eco_book
from eval_math import classify_move, eval_to_win_percent
from models import (
    AnalyzeGameResponse,
    AnalyzePositionResponse,
    DrillNodePayload,
    GameSummaryPayload,
    MoveNodePayload,
    OpeningPayload,
    ParsePgnTreeResponse,
)
from tactics import generate_short_explanation


class AnalysisCancelledError(Exception):
    """Raised when a streaming game analysis is cancelled by the client."""


@dataclass
class EvalResult:
    cp: int | None
    mate: int | None
    best_move_uci: str | None
    best_move_san: str | None
    pv_uci: list[str]
    pv_san: list[str]
    second_cp: int | None = None
    second_mate: int | None = None


def _score_to_white_pov(score: chess.engine.PovScore) -> tuple[int | None, int | None]:
    w = score.white()
    if w.is_mate():
        return None, w.mate()
    return w.score(), None


def _pv_to_lists(board: chess.Board, pv: list[chess.Move], max_plies: int = 8) -> tuple[list[str], list[str]]:
    temp = board.copy()
    ucis: list[str] = []
    sans: list[str] = []
    for mv in pv[:max_plies]:
        if mv not in temp.legal_moves:
            break
        ucis.append(mv.uci())
        sans.append(temp.san(mv))
        temp.push(mv)
    return ucis, sans


class StockfishManager:
    """Thread-safe persistent Stockfish wrapper with per-(fen, depth) evaluation caching."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._engine: chess.engine.SimpleEngine | None = None
        self._current_path: str | None = None
        self._eval_cache: dict[tuple[str, int, int], EvalResult] = {}

    def _ensure_engine(self) -> chess.engine.SimpleEngine:
        path = resolve_stockfish_path()
        if self._engine is not None and self._current_path == path:
            return self._engine
        if self._engine is not None:
            try:
                self._engine.quit()
            except Exception:
                pass
            self._engine = None

        engine = chess.engine.SimpleEngine.popen_uci(path)
        try:
            engine.configure({"Threads": get_engine_threads(), "Hash": get_engine_hash_mb()})
        except Exception:
            pass
        self._engine = engine
        self._current_path = path
        return engine

    def health_check(self) -> tuple[bool, str | None, str]:
        path = resolve_stockfish_path()
        with self._lock:
            try:
                self._ensure_engine()
                return True, None, path
            except Exception as exc:
                return False, str(exc), path

    def close(self) -> None:
        with self._lock:
            if self._engine is not None:
                try:
                    self._engine.quit()
                except Exception:
                    pass
                self._engine = None

    def evaluate_fen(self, fen: str, depth: int, multipv: int = 2) -> EvalResult:
        board = chess.Board(fen)
        if board.is_game_over():
            if board.is_checkmate():
                # Side to move is checkmated
                mate_val = -1 if board.turn == chess.WHITE else 1
                cp_val = -30000 if board.turn == chess.WHITE else 30000
                return EvalResult(
                    cp=cp_val,
                    mate=mate_val,
                    best_move_uci=None,
                    best_move_san=None,
                    pv_uci=[],
                    pv_san=[],
                )
            return EvalResult(cp=0, mate=None, best_move_uci=None, best_move_san=None, pv_uci=[], pv_san=[])

        cache_key = (board.fen(), depth, multipv)
        cached = self._eval_cache.get(cache_key)
        if cached is not None:
            return cached

        with self._lock:
            cached = self._eval_cache.get(cache_key)
            if cached is not None:
                return cached

            engine = self._ensure_engine()
            try:
                infos = engine.analyse(board, chess.engine.Limit(depth=depth), multipv=multipv)
            except chess.engine.EngineTerminatedError:
                self._engine = None
                engine = self._ensure_engine()
                infos = engine.analyse(board, chess.engine.Limit(depth=depth), multipv=multipv)

            if not isinstance(infos, list):
                infos = [infos]

            top = infos[0]
            cp, mate = _score_to_white_pov(top["score"])
            pv = top.get("pv") or []
            pv_uci, pv_san = _pv_to_lists(board, pv, max_plies=10)
            best_uci = pv_uci[0] if pv_uci else None
            best_san = pv_san[0] if pv_san else None

            second_cp = None
            second_mate = None
            if len(infos) > 1:
                second_cp, second_mate = _score_to_white_pov(infos[1]["score"])

            result = EvalResult(
                cp=cp,
                mate=mate,
                best_move_uci=best_uci,
                best_move_san=best_san,
                pv_uci=pv_uci,
                pv_san=pv_san,
                second_cp=second_cp,
                second_mate=second_mate,
            )
            if len(self._eval_cache) > 8000:
                self._eval_cache.clear()
            self._eval_cache[cache_key] = result
            return result


stockfish_manager = StockfishManager()


def _init_counts() -> dict[str, int]:
    return {
        "Book": 0,
        "Brilliant": 0,
        "Great": 0,
        "Best": 0,
        "Excellent": 0,
        "Good": 0,
        "Inaccuracy": 0,
        "Mistake": 0,
        "Miss": 0,
        "Blunder": 0,
    }


def _build_node_from_eval(
    node_id: str,
    parent_id: str | None,
    ply: int,
    board_before: chess.Board | None,
    move: chess.Move | None,
    board_after: chess.Board,
    eval_before: EvalResult | None,
    eval_after: EvalResult,
    parent_is_book: bool,
    is_mainline: bool,
) -> tuple[MoveNodePayload, bool]:
    """Create a MoveNodePayload and return (node, this_node_is_book)."""
    opening = eco_book.lookup_board(board_after)
    is_book = False
    if move is not None and parent_is_book and eco_book.is_in_book(board_after):
        is_book = True

    if move is None or board_before is None or eval_before is None:
        return (
            MoveNodePayload(
                id=node_id,
                parent_id=parent_id,
                children=[],
                ply=ply,
                move_number=board_after.fullmove_number,
                mover_color=None,
                side_to_move="w" if board_after.turn == chess.WHITE else "b",
                fen=board_after.fen(),
                eval_cp=eval_after.cp,
                eval_mate=eval_after.mate,
                win_pct_white=round(eval_to_win_percent(eval_after.cp, eval_after.mate, True), 2),
                pv_uci=eval_after.pv_uci,
                pv_san=eval_after.pv_san,
                best_move_uci=eval_after.best_move_uci,
                best_move_san=eval_after.best_move_san,
                opening_eco=opening.eco if opening else None,
                opening_name=opening.name if opening else None,
                is_book=board_after.fen().split(" ")[0] == chess.STARTING_FEN.split(" ")[0],
                is_mainline=is_mainline,
            ),
            board_after.fen().split(" ")[0] == chess.STARTING_FEN.split(" ")[0],
        )

    san = board_before.san(move)
    cls_res = classify_move(
        board_before=board_before,
        move=move,
        cp_before=eval_before.cp,
        mate_before=eval_before.mate,
        cp_after=eval_after.cp,
        mate_after=eval_after.mate,
        best_move_uci=eval_before.best_move_uci,
        second_cp_before=eval_before.second_cp,
        second_mate_before=eval_before.second_mate,
        is_book=is_book,
    )

    best_move_obj = (
        chess.Move.from_uci(eval_before.best_move_uci)
        if eval_before.best_move_uci
        else None
    )
    best_pv_objs = [chess.Move.from_uci(u) for u in eval_before.pv_uci]
    ref_pv_objs = [chess.Move.from_uci(u) for u in eval_after.pv_uci]
    short_explanation = generate_short_explanation(
        board_before=board_before,
        played_move=move,
        classification=cls_res.classification,
        win_loss=cls_res.win_loss,
        best_move=best_move_obj,
        best_pv=best_pv_objs,
        refutation_pv=ref_pv_objs,
        opening_name=opening.name if opening else None,
    )

    node = MoveNodePayload(
        id=node_id,
        parent_id=parent_id,
        children=[],
        ply=ply,
        move_number=board_before.fullmove_number,
        mover_color="w" if board_before.turn == chess.WHITE else "b",
        side_to_move="w" if board_after.turn == chess.WHITE else "b",
        uci=move.uci(),
        san=san,
        from_sq=chess.square_name(move.from_square),
        to_sq=chess.square_name(move.to_square),
        fen=board_after.fen(),
        eval_cp=eval_after.cp,
        eval_mate=eval_after.mate,
        win_pct_white=round(eval_to_win_percent(eval_after.cp, eval_after.mate, True), 2),
        classification=cls_res.classification,
        win_loss=cls_res.win_loss,
        accuracy=cls_res.accuracy,
        best_move_uci=eval_before.best_move_uci,
        best_move_san=eval_before.best_move_san,
        best_eval_cp=eval_before.cp,
        best_eval_mate=eval_before.mate,
        pv_uci=eval_after.pv_uci,
        pv_san=eval_after.pv_san,
        opening_eco=opening.eco if opening else None,
        opening_name=opening.name if opening else None,
        is_book=is_book,
        is_mainline=is_mainline,
        short_explanation=short_explanation,
    )
    return node, is_book


def _count_pgn_nodes(pgn_node: chess.pgn.GameNode) -> int:
    total = 0
    for child in pgn_node.variations:
        total += 1 + _count_pgn_nodes(child)
    return total


def analyze_game_tree(
    pgn_text: str | None = None,
    fen_text: str | None = None,
    depth: int | None = None,
    progress_cb: Callable[[int, int], None] | None = None,
    cancel_check: Callable[[], bool] | None = None,
) -> AnalyzeGameResponse:
    effective_depth = depth or get_default_depth()
    eco_book.load()

    headers: dict[str, str] = {}
    if fen_text and fen_text.strip() and not (pgn_text and pgn_text.strip()):
        board = chess.Board(fen_text.strip())
        game = chess.pgn.Game.from_board(board)
        headers = {k: v for k, v in game.headers.items() if v and v != "?"}
        headers["FEN"] = board.fen()
    elif pgn_text and pgn_text.strip():
        pgn_io = io.StringIO(pgn_text.strip())
        parsed = chess.pgn.read_game(pgn_io)
        if parsed is None:
            raise ValueError("Could not parse PGN. Please check the PGN syntax.")
        game = parsed
        headers = {k: v for k, v in game.headers.items()}
    else:
        raise ValueError("Provide either a PGN or a FEN string.")

    total_moves = _count_pgn_nodes(game)
    if cancel_check and cancel_check():
        raise AnalysisCancelledError("Analysis cancelled.")

    root_board = game.board()
    root_fen = root_board.fen()
    root_eval = stockfish_manager.evaluate_fen(root_fen, effective_depth, multipv=2)

    if progress_cb:
        progress_cb(0, total_moves)

    nodes: dict[str, MoveNodePayload] = {}
    root_id = "root"
    root_is_standard = root_board.fen().split(" ")[0] == chess.STARTING_FEN.split(" ")[0]
    root_node, root_book = _build_node_from_eval(
        node_id=root_id,
        parent_id=None,
        ply=0,
        board_before=None,
        move=None,
        board_after=root_board,
        eval_before=None,
        eval_after=root_eval,
        parent_is_book=root_is_standard,
        is_mainline=True,
    )
    nodes[root_id] = root_node

    white_accs: list[float] = []
    black_accs: list[float] = []
    white_counts = _init_counts()
    black_counts = _init_counts()
    deepest_opening: OpeningPayload | None = None
    if root_node.opening_eco and root_node.opening_name:
        deepest_opening = OpeningPayload(eco=root_node.opening_eco, name=root_node.opening_name)

    first_out_of_book_id: str | None = None
    counter = 0

    def walk(
        pgn_node: chess.pgn.GameNode,
        parent_id: str,
        board_before: chess.Board,
        eval_before: EvalResult,
        ply: int,
        parent_is_book: bool,
        branch_is_mainline: bool,
    ) -> None:
        nonlocal counter, deepest_opening, first_out_of_book_id
        for idx, child_pgn in enumerate(pgn_node.variations):
            if cancel_check and cancel_check():
                raise AnalysisCancelledError("Analysis cancelled.")
            counter += 1
            child_id = f"m{counter}"
            move = child_pgn.move
            board_after = board_before.copy()
            board_after.push(move)
            eval_after = stockfish_manager.evaluate_fen(board_after.fen(), effective_depth, multipv=2)
            child_mainline = branch_is_mainline and idx == 0

            node_payload, child_book = _build_node_from_eval(
                node_id=child_id,
                parent_id=parent_id,
                ply=ply + 1,
                board_before=board_before,
                move=move,
                board_after=board_after,
                eval_before=eval_before,
                eval_after=eval_after,
                parent_is_book=parent_is_book,
                is_mainline=child_mainline,
            )
            if child_mainline and root_is_standard and not child_book and first_out_of_book_id is None:
                node_payload.is_first_out_of_book = True
                first_out_of_book_id = child_id

            nodes[child_id] = node_payload
            nodes[parent_id].children.append(child_id)

            if progress_cb:
                progress_cb(counter, total_moves)

            if child_mainline:
                if node_payload.opening_eco and node_payload.opening_name:
                    deepest_opening = OpeningPayload(eco=node_payload.opening_eco, name=node_payload.opening_name)
                if node_payload.classification and node_payload.accuracy is not None:
                    if node_payload.mover_color == "w":
                        white_accs.append(node_payload.accuracy)
                        white_counts[node_payload.classification] = white_counts.get(node_payload.classification, 0) + 1
                    elif node_payload.mover_color == "b":
                        black_accs.append(node_payload.accuracy)
                        black_counts[node_payload.classification] = black_counts.get(node_payload.classification, 0) + 1

            walk(
                pgn_node=child_pgn,
                parent_id=child_id,
                board_before=board_after,
                eval_before=eval_after,
                ply=ply + 1,
                parent_is_book=child_book,
                branch_is_mainline=child_mainline,
            )

    walk(
        pgn_node=game,
        parent_id=root_id,
        board_before=root_board,
        eval_before=root_eval,
        ply=0,
        parent_is_book=root_book,
        branch_is_mainline=True,
    )

    white_acc = round(sum(white_accs) / len(white_accs), 1) if white_accs else 100.0
    black_acc = round(sum(black_accs) / len(black_accs), 1) if black_accs else 100.0

    # Fallback opening from PGN headers if ECO dataset had no match (e.g., non-standard starting FEN)
    if deepest_opening is None and headers.get("ECO") and headers.get("Opening"):
        deepest_opening = OpeningPayload(eco=headers["ECO"], name=headers["Opening"])

    return AnalyzeGameResponse(
        root_id=root_id,
        nodes=nodes,
        headers=headers,
        opening=deepest_opening,
        summary=GameSummaryPayload(
            white_accuracy=white_acc,
            black_accuracy=black_acc,
            white_counts=white_counts,
            black_counts=black_counts,
        ),
        depth=effective_depth,
        first_out_of_book_id=first_out_of_book_id,
    )


def parse_pgn_repertoire(pgn_text: str) -> ParsePgnTreeResponse:
    """Parse a PGN (with optional sub-variations) into a lightweight move tree for Opening Drill Mode."""
    if not pgn_text or not pgn_text.strip():
        raise ValueError("Please paste a PGN repertoire first.")
    eco_book.load()

    parsed = chess.pgn.read_game(io.StringIO(pgn_text.strip()))
    if parsed is None:
        raise ValueError("Could not parse PGN. Please check the PGN syntax.")

    headers = {k: v for k, v in parsed.headers.items()}
    root_board = parsed.board()
    root_id = "root"
    nodes: dict[str, DrillNodePayload] = {
        root_id: DrillNodePayload(
            id=root_id,
            parent_id=None,
            children=[],
            ply=0,
            move_number=root_board.fullmove_number,
            mover_color=None,
            side_to_move="w" if root_board.turn == chess.WHITE else "b",
            fen=root_board.fen(),
        )
    }

    counter = 0
    total_lines = 0
    deepest_opening: OpeningPayload | None = None
    root_op = eco_book.lookup_board(root_board)
    if root_op:
        deepest_opening = OpeningPayload(eco=root_op.eco, name=root_op.name)

    def walk(pgn_node: chess.pgn.GameNode, parent_id: str, board_before: chess.Board, ply: int) -> None:
        nonlocal counter, total_lines, deepest_opening
        if not pgn_node.variations:
            if parent_id != root_id:
                total_lines += 1
            return
        for child_pgn in pgn_node.variations:
            counter += 1
            cid = f"d{counter}"
            mv = child_pgn.move
            san = board_before.san(mv)
            board_after = board_before.copy()
            board_after.push(mv)
            op = eco_book.lookup_board(board_after)
            if op:
                deepest_opening = OpeningPayload(eco=op.eco, name=op.name)
            nodes[cid] = DrillNodePayload(
                id=cid,
                parent_id=parent_id,
                children=[],
                ply=ply + 1,
                move_number=board_before.fullmove_number,
                mover_color="w" if board_before.turn == chess.WHITE else "b",
                side_to_move="w" if board_after.turn == chess.WHITE else "b",
                uci=mv.uci(),
                san=san,
                from_sq=chess.square_name(mv.from_square),
                to_sq=chess.square_name(mv.to_square),
                fen=board_after.fen(),
            )
            nodes[parent_id].children.append(cid)
            walk(child_pgn, cid, board_after, ply + 1)

    walk(parsed, root_id, root_board, 0)
    if counter == 0:
        raise ValueError("This PGN has no moves to drill.")

    if deepest_opening is None and headers.get("ECO") and headers.get("Opening"):
        deepest_opening = OpeningPayload(eco=headers["ECO"], name=headers["Opening"])

    return ParsePgnTreeResponse(
        root_id=root_id,
        nodes=nodes,
        headers=headers,
        opening=deepest_opening,
        total_lines=max(1, total_lines),
    )


def analyze_branch_move(
    parent_fen: str,
    move_uci: str,
    parent_id: str,
    parent_ply: int,
    parent_is_book: bool = False,
    depth: int | None = None,
    node_id: str | None = None,
) -> MoveNodePayload:
    effective_depth = depth or get_default_depth()
    eco_book.load()

    board_before = chess.Board(parent_fen)
    move = chess.Move.from_uci(move_uci)
    if move not in board_before.legal_moves:
        raise ValueError(f"Illegal move {move_uci} for position.")

    eval_before = stockfish_manager.evaluate_fen(board_before.fen(), effective_depth, multipv=2)
    board_after = board_before.copy()
    board_after.push(move)
    eval_after = stockfish_manager.evaluate_fen(board_after.fen(), effective_depth, multipv=2)

    nid = node_id or f"b_{uuid.uuid4().hex[:10]}"
    node, _ = _build_node_from_eval(
        node_id=nid,
        parent_id=parent_id,
        ply=parent_ply + 1,
        board_before=board_before,
        move=move,
        board_after=board_after,
        eval_before=eval_before,
        eval_after=eval_after,
        parent_is_book=parent_is_book,
        is_mainline=False,
    )
    return node


def analyze_single_position(fen: str, depth: int | None = None) -> AnalyzePositionResponse:
    effective_depth = depth or min(24, get_default_depth() + 4)
    board = chess.Board(fen)
    ev = stockfish_manager.evaluate_fen(board.fen(), effective_depth, multipv=2)
    return AnalyzePositionResponse(
        fen=board.fen(),
        depth=effective_depth,
        eval_cp=ev.cp,
        eval_mate=ev.mate,
        win_pct_white=round(eval_to_win_percent(ev.cp, ev.mate, True), 2),
        best_move_uci=ev.best_move_uci,
        best_move_san=ev.best_move_san,
        pv_uci=ev.pv_uci,
        pv_san=ev.pv_san,
    )
