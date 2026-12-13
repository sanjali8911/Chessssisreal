from __future__ import annotations

import chess

from eval_math import PIECE_VALUES

PIECE_NAMES = {
    chess.PAWN: "pawn",
    chess.KNIGHT: "knight",
    chess.BISHOP: "bishop",
    chess.ROOK: "rook",
    chess.QUEEN: "queen",
    chess.KING: "king",
}


def format_eval(cp: int | None, mate: int | None) -> str:
    if mate is not None:
        if mate > 0:
            return f"+M{mate}"
        if mate < 0:
            return f"-M{abs(mate)}"
        return "M0"
    if cp is None:
        return "0.00"
    val = cp / 100.0
    sign = "+" if val > 0 else ""
    return f"{sign}{val:.2f}"


def _material_score(board: chess.Board, color: chess.Color) -> int:
    total = 0
    for pt, val in PIECE_VALUES.items():
        if pt == chess.KING:
            continue
        total += len(board.pieces(pt, color)) * val
    return total


def _hanging_or_underdefended(board: chess.Board, color: chess.Color) -> list[str]:
    """Find pieces belonging to `color` that are attacked and undefended or attacked by lesser pieces."""
    opp = not color
    issues: list[str] = []
    for sq in chess.SQUARES:
        pc = board.piece_at(sq)
        if not pc or pc.color != color or pc.piece_type == chess.KING:
            continue
        attackers = board.attackers(opp, sq)
        if not attackers:
            continue
        defenders = board.attackers(color, sq)
        sq_name = chess.square_name(sq)
        piece_name = PIECE_NAMES[pc.piece_type]
        val = PIECE_VALUES[pc.piece_type]
        min_atk = min(
            PIECE_VALUES[board.piece_at(a).piece_type]
            for a in attackers
            if board.piece_at(a) is not None and board.piece_at(a).piece_type != chess.KING
        ) if any(board.piece_at(a).piece_type != chess.KING for a in attackers if board.piece_at(a)) else 99
        if not defenders:
            issues.append(f"undefended {piece_name} on {sq_name}")
        elif min_atk < val:
            issues.append(f"{piece_name} on {sq_name} attacked by a lesser piece")
    return issues[:4]


def _pv_to_san_string(board: chess.Board, pv_moves: list[chess.Move]) -> str:
    temp = board.copy()
    parts: list[str] = []
    for i, mv in enumerate(pv_moves):
        if mv not in temp.legal_moves:
            break
        num = temp.fullmove_number
        san = temp.san(mv)
        if temp.turn == chess.WHITE:
            parts.append(f"{num}. {san}")
        elif i == 0:
            parts.append(f"{num}...{san}")
        else:
            parts.append(san)
        temp.push(mv)
    return " ".join(parts)


def _material_breakdown(board: chess.Board, color: chess.Color) -> str:
    """Summarize piece counts and squares concisely for grounding."""
    pieces_total = len(board.piece_map())
    order = [chess.KING, chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT, chess.PAWN]
    parts: list[str] = []
    for pt in order:
        sqs = sorted(board.pieces(pt, color))
        if not sqs:
            continue
        if pt == chess.KING and pieces_total > 12:
            continue
        if pieces_total <= 12:
            sq_list = ", ".join(chess.square_name(s) for s in sqs)
            parts.append(f"{PIECE_NAMES[pt]}({sq_list})")
        else:
            parts.append(f"{len(sqs)} {PIECE_NAMES[pt]}{'s' if len(sqs) > 1 else ''}")
    return ", ".join(parts) if parts else "none"


def extract_position_facts(
    board: chess.Board,
    last_move: chess.Move | None = None,
    board_before_last: chess.Board | None = None,
) -> list[str]:
    """Extract verified python-chess facts for a position (turn, material, last move, hanging pieces)."""
    facts: list[str] = []
    turn_name = "White" if board.turn == chess.WHITE else "Black"
    facts.append(f"Side to move: {turn_name}.")

    w_mat = _material_score(board, chess.WHITE)
    b_mat = _material_score(board, chess.BLACK)
    diff = w_mat - b_mat
    if diff > 0:
        bal = f"White +{diff}"
    elif diff < 0:
        bal = f"Black +{abs(diff)}"
    else:
        bal = "Equal"
    facts.append(
        f"Material balance: {bal} (White {w_mat} pts: {_material_breakdown(board, chess.WHITE)}; "
        f"Black {b_mat} pts: {_material_breakdown(board, chess.BLACK)})."
    )

    if last_move is not None and board_before_last is not None and last_move in board_before_last.legal_moves:
        mover_name = "White" if board_before_last.turn == chess.WHITE else "Black"
        san = board_before_last.san(last_move)
        moving_pc = board_before_last.piece_at(last_move.from_square)
        piece_label = PIECE_NAMES[moving_pc.piece_type] if moving_pc else "piece"
        from_sq = chess.square_name(last_move.from_square)
        to_sq = chess.square_name(last_move.to_square)
        captured = board_before_last.piece_at(last_move.to_square)
        is_ep = board_before_last.is_en_passant(last_move)
        details: list[str] = []
        if is_ep:
            details.append("captures a pawn en passant")
        elif captured:
            details.append(f"captures {PIECE_NAMES[captured.piece_type]} on {to_sq}")
        if last_move.promotion:
            details.append(f"promotes to {PIECE_NAMES[last_move.promotion]}")
        if board_before_last.is_castling(last_move):
            details.append("castles")
        if board.is_checkmate():
            details.append("delivers checkmate")
        elif board.is_check():
            details.append("gives check")
        suffix = f" ({'; '.join(details)})" if details else ""
        facts.append(f"Last move: {mover_name} played {san} ({piece_label} from {from_sq} to {to_sq}){suffix}.")
    elif board.is_checkmate():
        facts.append(f"{turn_name} is in checkmate.")
    elif board.is_check():
        facts.append(f"{turn_name} is in check.")

    white_hanging = _hanging_or_underdefended(board, chess.WHITE)
    black_hanging = _hanging_or_underdefended(board, chess.BLACK)
    facts.append(f"White undefended/hanging pieces: {', '.join(white_hanging) if white_hanging else 'none'}.")
    facts.append(f"Black undefended/hanging pieces: {', '.join(black_hanging) if black_hanging else 'none'}.")
    return facts


def extract_tactical_facts(
    board_before: chess.Board,
    played_move: chess.Move,
    cp_before: int | None,
    mate_before: int | None,
    cp_after: int | None,
    mate_after: int | None,
    win_loss: float,
    best_move: chess.Move | None,
    best_pv: list[chess.Move],
    refutation_pv: list[chess.Move],
) -> tuple[list[str], str, str]:
    """Extract verified python-chess facts for Gemini coaching without hallucination."""
    mover = board_before.turn
    mover_name = "White" if mover == chess.WHITE else "Black"
    opp_name = "Black" if mover == chess.WHITE else "White"

    played_san = board_before.san(played_move)
    board_after = board_before.copy()
    board_after.push(played_move)

    # 1. Core position facts after played move (turn, material balance, last move from/to/capture/check, hanging pieces)
    facts = extract_position_facts(board_after, last_move=played_move, board_before_last=board_before)

    # 2. Eval swing
    ev_before = format_eval(cp_before, mate_before)
    ev_after = format_eval(cp_after, mate_after)
    if win_loss > 0.5:
        facts.append(f"Evaluation shifts from {ev_before} to {ev_after} (White POV), costing {mover_name} {win_loss:.1f}% winning chances.")
    else:
        facts.append(f"Evaluation remains {ev_after} (from {ev_before}, White POV).")

    # 3. Inspect refutation / continuation PV (from board_after, top 5 moves)
    refutation_line_str = _pv_to_san_string(board_after, refutation_pv[:5])
    if refutation_pv:
        temp = board_after.copy()
        mat_before_pv = _material_score(temp, mover) - _material_score(temp, not mover)
        pv_events: list[str] = []
        for idx, mv in enumerate(refutation_pv[:5]):
            if mv not in temp.legal_moves:
                break
            cap = temp.piece_at(mv.to_square)
            san = temp.san(mv)
            temp.push(mv)
            if temp.is_checkmate():
                pv_events.append(f"{san} delivers checkmate")
                break
            if idx == 0 and cap:
                pv_events.append(f"{opp_name} immediately captures the {PIECE_NAMES[cap.piece_type]} with {san}")
            elif idx == 0 and temp.is_check():
                pv_events.append(f"{opp_name} checks with {san}")
        mat_after_pv = _material_score(temp, mover) - _material_score(temp, not mover)
        mat_diff = mat_after_pv - mat_before_pv
        if mat_diff <= -2:
            facts.append(f"Along the engine line ({refutation_line_str}), {mover_name} loses {abs(mat_diff)} points of material.")
        elif mat_diff >= 2:
            facts.append(f"Along the engine line ({refutation_line_str}), {mover_name} gains {mat_diff} points of material.")
        if pv_events:
            facts.append(f"Key tactical detail: {'; '.join(pv_events)}.")

    # 4. Best alternative PV (from board_before, top 5 moves)
    best_line_str = ""
    if best_move and best_move != played_move and best_move in board_before.legal_moves:
        best_san = board_before.san(best_move)
        best_line_str = _pv_to_san_string(board_before, best_pv[:5])
        temp_b = board_before.copy()
        mat_start = _material_score(temp_b, mover) - _material_score(temp_b, not mover)
        for mv in best_pv[:5]:
            if mv not in temp_b.legal_moves:
                break
            temp_b.push(mv)
        mat_end = _material_score(temp_b, mover) - _material_score(temp_b, not mover)
        if temp_b.is_checkmate():
            facts.append(f"The best move {best_san} leads to forced checkmate ({best_line_str}).")
        elif mat_end - mat_start >= 2:
            facts.append(f"The best move {best_san} wins {mat_end - mat_start} points of material ({best_line_str}).")
        else:
            facts.append(f"Stockfish's best move was {best_san} (line: {best_line_str}).")

    return facts, refutation_line_str, best_line_str


def _describe_best_move(
    board_before: chess.Board,
    best_move: chess.Move | None,
    best_pv: list[chess.Move],
) -> str:
    """Return a concise grounded clause explaining what the best move would have achieved."""
    if not best_move or best_move not in board_before.legal_moves:
        return ""
    mover = board_before.turn
    best_san = board_before.san(best_move)
    best_line = _pv_to_san_string(board_before, best_pv[:4])

    temp = board_before.copy()
    mat_start = _material_score(temp, mover) - _material_score(temp, not mover)
    delivers_mate = False
    for mv in best_pv[:6]:
        if mv not in temp.legal_moves:
            break
        temp.push(mv)
        if temp.is_checkmate():
            delivers_mate = True
            break
    mat_gain = (_material_score(temp, mover) - _material_score(temp, not mover)) - mat_start

    line_hint = f" ({best_line})" if best_line and len(best_pv) > 1 else ""
    if delivers_mate:
        return f"Best was {best_san}, leading to forced checkmate{line_hint}."
    if mat_gain >= 2:
        return f"Best was {best_san}, winning {mat_gain} points of material{line_hint}."

    cap = board_before.piece_at(best_move.to_square)
    board_best_after = board_before.copy()
    board_best_after.push(best_move)
    if board_best_after.is_checkmate():
        return f"Best was {best_san}, delivering immediate checkmate!"
    if board_before.is_en_passant(best_move):
        return f"Best was {best_san}, capturing en passant{line_hint}."
    if cap:
        cap_name = PIECE_NAMES[cap.piece_type]
        sq = chess.square_name(best_move.to_square)
        return f"Best was {best_san}, capturing the {cap_name} on {sq}{line_hint}."
    if board_best_after.is_check():
        return f"Best was {best_san}, giving check to keep the initiative{line_hint}."
    if board_before.is_castling(best_move):
        return f"Best was {best_san}, castling the king to safety{line_hint}."
    return f"Best was {best_san}{line_hint}."


def _describe_refutation_reason(
    board_before: chess.Board,
    played_move: chess.Move,
    board_after: chess.Board,
    refutation_pv: list[chess.Move],
) -> str:
    """Return a concise grounded sentence explaining why a weak move loses ground."""
    mover = board_before.turn
    opp_name = "Black" if mover == chess.WHITE else "White"
    ref_short = _pv_to_san_string(board_after, refutation_pv[:4])

    if refutation_pv and refutation_pv[0] in board_after.legal_moves:
        first_reply = refutation_pv[0]
        reply_san = board_after.san(first_reply)
        cap_piece = board_after.piece_at(first_reply.to_square)
        is_ep_cap = board_after.is_en_passant(first_reply)

        temp = board_after.copy()
        mat_start = _material_score(temp, mover) - _material_score(temp, not mover)
        mate_found = False
        first_gives_check = False
        for idx, mv in enumerate(refutation_pv[:6]):
            if mv not in temp.legal_moves:
                break
            temp.push(mv)
            if idx == 0 and temp.is_check():
                first_gives_check = True
            if temp.is_checkmate():
                mate_found = True
                break
        mat_diff = (_material_score(temp, mover) - _material_score(temp, not mover)) - mat_start

        if mate_found:
            return f"Allows forced checkmate starting with {ref_short or reply_san}."

        if is_ep_cap:
            return f"Walks into an en passant capture ({reply_san}), shifting the advantage to {opp_name}."

        if cap_piece:
            piece_name = PIECE_NAMES[cap_piece.piece_type]
            cap_sq = chess.square_name(first_reply.to_square)
            defenders = board_after.attackers(mover, first_reply.to_square)
            attacker_pc = board_after.piece_at(first_reply.from_square)
            attacker_val = PIECE_VALUES.get(attacker_pc.piece_type, 9) if attacker_pc else 9
            cap_val = PIECE_VALUES.get(cap_piece.piece_type, 1)
            loses_on_trade = not defenders or attacker_val < cap_val or mat_diff <= -1
            if loses_on_trade:
                if first_reply.to_square == played_move.to_square:
                    if not defenders:
                        return f"Leaves your {piece_name} on {cap_sq} undefended — {opp_name} captures it immediately with {reply_san}."
                    return f"Places your {piece_name} on {cap_sq} where {opp_name} wins material with {reply_san}."
                if not defenders:
                    return f"Leaves your {piece_name} on {cap_sq} hanging to {reply_san}."
                return f"Allows {opp_name} to win material on {cap_sq} starting with {reply_san}."

        if first_gives_check and mat_diff <= -2:
            return f"Walks into {reply_san} with check and loses {abs(mat_diff)} points of material along {ref_short}."

        if mat_diff <= -2:
            return f"Runs into a tactic ({ref_short}) that loses {abs(mat_diff)} points of material."

        issues = _hanging_or_underdefended(board_after, mover)
        if issues:
            return f"Creates a tactical weakness ({issues[0]}), which {opp_name} exploits via {ref_short}."

        if first_gives_check:
            return f"Allows {opp_name} to seize the initiative with check ({ref_short})."

        if ref_short:
            return f"Weakens the position and lets {opp_name} take control with {ref_short}."

    issues = _hanging_or_underdefended(board_after, mover)
    if issues:
        return f"Leaves a {issues[0]}."
    return f"Surrenders key squares and hands {opp_name} the advantage."


def generate_short_explanation(
    board_before: chess.Board,
    played_move: chess.Move,
    classification: str | None,
    win_loss: float,
    best_move: chess.Move | None,
    best_pv: list[chess.Move],
    refutation_pv: list[chess.Move],
    opening_name: str | None = None,
) -> str:
    """Generate a fast, grounded 1-2 sentence explanation for any move without an API call."""
    played_san = board_before.san(played_move)
    board_after = board_before.copy()
    captured = board_before.piece_at(played_move.to_square)
    is_ep = board_before.is_en_passant(played_move)
    is_castling = board_before.is_castling(played_move)
    board_after.push(played_move)

    if board_after.is_checkmate():
        return f"{played_san} delivers checkmate!"

    cls = classification or "Good"
    ref_short = _pv_to_san_string(board_after, refutation_pv[:4])

    if cls == "Book":
        return f"Standard opening theory in the {opening_name}." if opening_name else "Standard opening theory move."

    if cls in ("Blunder", "Mistake", "Inaccuracy"):
        reason = _describe_refutation_reason(board_before, played_move, board_after, refutation_pv)
        best_clause = _describe_best_move(board_before, best_move, best_pv) if best_move != played_move else ""
        return f"{reason} {best_clause}".strip()

    if cls == "Miss":
        best_clause = _describe_best_move(board_before, best_move, best_pv)
        if best_clause:
            return f"Missed a much stronger continuation. {best_clause}"
        return "Missed a stronger tactical opportunity in this position."

    if cls == "Brilliant":
        line_note = f" ({ref_short})" if ref_short else ""
        return f"Brilliant sacrifice! {played_san} gives up material to launch a strong attack{line_note}."

    if cls == "Great":
        line_note = f" ({ref_short})" if ref_short else ""
        return f"Great find — {played_san} was the only move to maintain the advantage{line_note}."

    if cls == "Best":
        if is_ep:
            return f"Top engine choice, capturing en passant{f' ({ref_short})' if ref_short else ''}."
        if captured:
            cap_name = PIECE_NAMES[captured.piece_type]
            sq = chess.square_name(played_move.to_square)
            return f"Top engine choice, capturing the {cap_name} on {sq}{f' ({ref_short})' if ref_short else ''}."
        if board_after.is_check():
            return f"Top engine choice, giving check to keep the initiative{f' ({ref_short})' if ref_short else ''}."
        if is_castling:
            return f"Top engine choice, castling the king to safety{f' ({ref_short})' if ref_short else ''}."
        return f"Top engine choice{f', continuing {ref_short}' if ref_short else ''}."

    # Excellent / Good
    action_note = "Solid move"
    if is_castling:
        action_note = "Solid move, getting the king to safety"
    elif captured:
        action_note = f"Solid capture on {chess.square_name(played_move.to_square)}"
    elif board_after.is_check():
        action_note = "Solid check keeping pressure on the opponent"

    if best_move and best_move != played_move and best_move in board_before.legal_moves and win_loss >= 1.5:
        best_san = board_before.san(best_move)
        return f"{action_note}, though {best_san} was slightly stronger."
    return f"{action_note}{f' ({ref_short})' if ref_short else ''}."


def generate_offline_explain_text(
    board_before: chess.Board,
    played_move: chess.Move,
    classification: str | None,
    cp_before: int | None,
    mate_before: int | None,
    cp_after: int | None,
    mate_after: int | None,
    win_loss: float,
    best_move: chess.Move | None,
    best_pv: list[chess.Move],
    refutation_pv: list[chess.Move],
    opening_name: str | None = None,
) -> str:
    """Build a multi-sentence Stockfish-grounded explanation when Gemini is unavailable."""
    short = generate_short_explanation(
        board_before=board_before,
        played_move=played_move,
        classification=classification,
        win_loss=win_loss,
        best_move=best_move,
        best_pv=best_pv,
        refutation_pv=refutation_pv,
        opening_name=opening_name,
    )
    ev_before = format_eval(cp_before, mate_before)
    ev_after = format_eval(cp_after, mate_after)
    mover_name = "White" if board_before.turn == chess.WHITE else "Black"

    if win_loss > 0.5:
        eval_sentence = f"The evaluation shifted from {ev_before} to {ev_after} ({win_loss:.1f}% win chance drop for {mover_name})."
    else:
        eval_sentence = f"The evaluation stands at {ev_after} (from {ev_before})."

    return f"{short} {eval_sentence} Step through the engine line below to see the concrete follow-up on the board."


def generate_offline_opening_idea_text(
    board_before: chess.Board,
    played_move: chess.Move,
    best_move: chess.Move | None,
    best_pv: list[chess.Move],
    refutation_pv: list[chess.Move],
    opening_name: str | None = None,
) -> str:
    """Build a strategic opening-plan explanation when Gemini is unavailable."""
    played_san = board_before.san(played_move)
    board_after = board_before.copy()
    board_after.push(played_move)
    opening_label = opening_name or "this opening structure"
    best_line = _pv_to_san_string(board_before, best_pv[:5])
    cont_line = _pv_to_san_string(board_after, refutation_pv[:5])

    best_clause = ""
    if best_move and best_move in board_before.legal_moves:
        best_san = board_before.san(best_move)
        if best_move != played_move:
            best_clause = f" Stockfish preferred {best_san} ({best_line}) to keep harmonious development and central control."
        else:
            best_clause = f" This matches Stockfish's top strategic plan, continuing {cont_line or best_line}."
    elif cont_line:
        best_clause = f" Typical engine continuation runs {cont_line}."

    return (
        f"{played_san} is the first move leaving known book theory in {opening_label}. "
        f"From here, focus on completing minor-piece development, fighting for central squares, and getting the king safely castled.{best_clause}"
    )


def generate_offline_book_move_text(
    board_before: chess.Board,
    played_move: chess.Move,
    best_pv: list[chess.Move],
    cont_pv: list[chess.Move],
    opening_name: str | None = None,
) -> str:
    """Build a grounded book-move explanation when Gemini is unavailable."""
    played_san = board_before.san(played_move)
    board_after = board_before.copy()
    board_after.push(played_move)
    opening_label = opening_name or "this opening"
    cont_line = _pv_to_san_string(board_after, cont_pv[:5]) or _pv_to_san_string(board_before, best_pv[:5])
    mover_name = "White" if board_before.turn == chess.WHITE else "Black"
    cont_clause = f" Stockfish's expected continuation from here is {cont_line}." if cont_line else ""
    return (
        f"{played_san} follows standard {opening_label} theory for {mover_name}, fighting for central influence "
        f"and preparing smooth piece development.{cont_clause}"
    )


def generate_offline_endgame_text(
    board: chess.Board,
    cp: int | None,
    mate: int | None,
    best_pv: list[chess.Move],
    endgame_title: str | None = None,
    endgame_goal: str | None = None,
) -> str:
    """Build a grounded Stockfish endgame plan when Gemini is unavailable."""
    turn_name = "White" if board.turn == chess.WHITE else "Black"
    ev_str = format_eval(cp, mate)
    pv_str = _pv_to_san_string(board, best_pv[:5])
    title_str = endgame_title or "this endgame"
    goal_str = f"Goal: {endgame_goal}." if endgame_goal else ""
    pv_clause = f" Stockfish's top continuation for {turn_name} is {pv_str}." if pv_str else ""
    return (
        f"In {title_str} (eval {ev_str}, {turn_name} to move), focus on king activity, opposition, and pawn/piece coordination. "
        f"{goal_str}{pv_clause}".strip()
    )
