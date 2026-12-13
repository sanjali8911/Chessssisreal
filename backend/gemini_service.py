from __future__ import annotations

import chess
from google import genai
from google.genai import types

from config import (
    get_default_depth,
    get_gemini_api_keys,
    get_gemini_models,
)
from engine import stockfish_manager
from eval_math import eval_to_expected_points
from models import ExplainRequest, ExplainResponse, RefutationStep
from tactics import (
    _pv_to_san_string,
    extract_position_facts,
    extract_tactical_facts,
    format_eval,
    generate_offline_book_move_text,
    generate_offline_endgame_text,
    generate_offline_explain_text,
    generate_offline_opening_idea_text,
)

_GROUNDED_CORE = (
    "You are a chess coach translating engine data. Only reference pieces, squares, and moves "
    "explicitly provided in the facts and Stockfish PV. Never invent variations or calculate your own lines. "
    "Explain the strategic idea in 2–4 clear, concise sentences."
)

SYSTEM_PROMPT = f"""{_GROUNDED_CORE}
For weak moves (Inaccuracy, Mistake, Miss, Blunder), explain why the played move loses ground and what the provided Stockfish best move/line achieves."""

OPENING_IDEA_SYSTEM_PROMPT = f"""{_GROUNDED_CORE}
Focus on the strategic opening transition (center control, piece development, king safety, and pawn breaks) shown by the facts and Stockfish PV."""

BOOK_MOVE_SYSTEM_PROMPT = f"""{_GROUNDED_CORE}
Focus on why this standard opening move is played (central influence, development, king safety, or pawn structure) grounded strictly in the opening context, position facts, and Stockfish PV."""

ENDGAME_SYSTEM_PROMPT = f"""{_GROUNDED_CORE}
Translate the endgame evaluation and Stockfish PV into the concrete winning or drawing endgame technique (king activity, opposition, passed pawns, or piece coordination)."""

# In-memory cache keyed by (fen_before, move_uci, depth, explain_mode, context_tag)
_EXPLAIN_CACHE: dict[tuple[str, str, int, str, str], ExplainResponse] = {}


def _build_steps(start_board: chess.Board, pv_uci: list[str], max_steps: int = 8) -> tuple[list[RefutationStep], list[chess.Move]]:
    temp = start_board.copy()
    steps: list[RefutationStep] = []
    moves: list[chess.Move] = []
    for idx, uci in enumerate(pv_uci[:max_steps]):
        mv = chess.Move.from_uci(uci)
        if mv not in temp.legal_moves:
            break
        san = temp.san(mv)
        move_num = temp.fullmove_number
        turn = "w" if temp.turn == chess.WHITE else "b"
        temp.push(mv)
        steps.append(
            RefutationStep(
                ply_offset=idx + 1,
                move_number=move_num,
                turn=turn,
                uci=uci,
                san=san,
                from_sq=chess.square_name(mv.from_square),
                to_sq=chess.square_name(mv.to_square),
                fen=temp.fen(),
            )
        )
        moves.append(mv)
    return steps, moves


def _is_auth_error(exc_text: str) -> bool:
    upper = exc_text.upper()
    return any(tok in upper for tok in ("API_KEY_INVALID", "API KEY NOT VALID", "PERMISSION_DENIED", "UNAUTHENTICATED", "401", "403"))


def _is_not_found_error(exc_text: str) -> bool:
    upper = exc_text.upper()
    return "404" in upper or "NOT_FOUND" in upper


def _is_quota_error(exc_text: str) -> bool:
    upper = exc_text.upper()
    return "429" in upper or "RESOURCE_EXHAUSTED" in upper or "QUOTA" in upper


def _call_gemini_with_fallback(
    api_keys: list[str],
    models: list[str],
    prompt_text: str,
    system_instruction: str = SYSTEM_PROMPT,
) -> tuple[str | None, str | None, str | None]:
    """Try Gemini models/keys in order. Returns (text, model_used, failure_reason)."""
    if not api_keys:
        return None, None, "No Gemini API key configured — showing Stockfish Coach breakdown."

    last_error = "Gemini service temporarily unavailable"
    dead_models: set[str] = set()
    http_opts = types.HttpOptions(
        timeout=12000,
        retry_options=types.HttpRetryOptions(attempts=1),
    )

    for key in api_keys:
        client = genai.Client(api_key=key, http_options=http_opts)
        for model_name in models:
            if model_name in dead_models:
                continue
            for use_thinking_budget in (True, False):
                try:
                    cfg_kwargs: dict[str, object] = {
                        "system_instruction": system_instruction,
                        "temperature": 0.2,
                        "max_output_tokens": 450,
                    }
                    if use_thinking_budget:
                        cfg_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)

                    response = client.models.generate_content(
                        model=model_name,
                        contents=prompt_text,
                        config=types.GenerateContentConfig(**cfg_kwargs),
                    )
                    text = (response.text or "").strip()
                    if text:
                        return text, model_name, None
                    last_error = f"{model_name} returned an empty response"
                    break
                except Exception as exc:
                    err_str = str(exc)
                    last_error = err_str
                    # Only retry without thinking_config if the model rejected thinking_config specifically
                    if use_thinking_budget and ("thinking" in err_str.lower() or "INVALID_ARGUMENT" in err_str.upper()):
                        continue
                    if _is_auth_error(err_str):
                        # Broken key: advance to the next API key immediately
                        dead_key = True
                    else:
                        dead_key = False
                    if _is_not_found_error(err_str):
                        dead_models.add(model_name)
                    break
            else:
                dead_key = False
            if dead_key:
                break

    if _is_quota_error(last_error):
        return None, None, "Gemini API quota reached (429) — showing Stockfish Coach breakdown. You can add another API key in Settings."
    if "503" in last_error or "UNAVAILABLE" in last_error.upper():
        return None, None, "Gemini models are currently busy (503) — showing Stockfish Coach breakdown."
    if _is_auth_error(last_error):
        return None, None, "Gemini API key was rejected — showing Stockfish Coach breakdown. Check your key in Settings."
    return None, None, "Gemini could not be reached right now — showing Stockfish Coach breakdown."


def _explain_position_only(req: ExplainRequest, effective_depth: int, header_api_key: str | None) -> ExplainResponse:
    """Grounded explanation for a board position without a specific pending move transition (e.g., Endgame Lab)."""
    board = chess.Board(req.fen_before)
    explain_mode = req.explain_mode or "endgame"
    context_tag = f"{req.opening_eco or ''}|{req.opening_name or ''}|{req.endgame_title or ''}|{req.endgame_goal or ''}"
    cache_key = (board.fen(), "", effective_depth, explain_mode, context_tag)
    if cache_key in _EXPLAIN_CACHE:
        cached_resp = _EXPLAIN_CACHE[cache_key]
        return cached_resp.model_copy(update={"cached": True})

    eval_res = stockfish_manager.evaluate_fen(board.fen(), effective_depth, multipv=1)
    pv_moves = [chess.Move.from_uci(u) for u in eval_res.pv_uci[:5]]
    pv_san_str = _pv_to_san_string(board, pv_moves[:5])
    steps, _ = _build_steps(board, eval_res.pv_uci, max_steps=5)

    facts = extract_position_facts(board)
    if req.move_history_san:
        facts.append(f"Recent moves played: {' '.join(req.move_history_san[-8:])}.")

    eval_text = format_eval(eval_res.cp, eval_res.mate)
    prompt_lines = [
        f"Position (FEN): {board.fen()}",
        f"Stockfish evaluation (depth {effective_depth}, White POV): {eval_text}",
    ]
    if req.endgame_title:
        goal_part = f" (Player goal: {req.endgame_goal})" if req.endgame_goal else ""
        prompt_lines.append(f"Endgame lesson: {req.endgame_title}{goal_part}")
    if req.opening_name or req.opening_eco:
        eco_part = f"{req.opening_eco} " if req.opening_eco else ""
        prompt_lines.append(f"Opening: {eco_part}{req.opening_name or ''}".strip())
    if pv_san_str:
        prompt_lines.append(f"Stockfish Principal Variation (top moves in SAN): {pv_san_str}")
    prompt_lines.append("Verified python-chess facts:")
    for f in facts:
        prompt_lines.append(f"- {f}")
    prompt_lines.append("\nTranslate these verified facts and Stockfish PV into the strategic plan for this position.")

    sys_prompt = ENDGAME_SYSTEM_PROMPT if explain_mode == "endgame" else BOOK_MOVE_SYSTEM_PROMPT
    api_keys = get_gemini_api_keys(header_api_key)
    models = get_gemini_models()
    explanation_text, model_used, fallback_reason = _call_gemini_with_fallback(
        api_keys=api_keys,
        models=models,
        prompt_text="\n".join(prompt_lines),
        system_instruction=sys_prompt,
    )

    fallback_used = False
    if not explanation_text:
        fallback_used = True
        model_used = "stockfish-coach"
        explanation_text = generate_offline_endgame_text(
            board=board,
            cp=eval_res.cp,
            mate=eval_res.mate,
            best_pv=pv_moves,
            endgame_title=req.endgame_title,
            endgame_goal=req.endgame_goal,
        )

    result = ExplainResponse(
        explanation=explanation_text,
        cached=False,
        model=model_used or "stockfish-coach",
        fallback_used=fallback_used,
        fallback_reason=fallback_reason,
        line_start_fen=board.fen(),
        line_label="Best Continuation" if steps else "Engine Line",
        steps=steps,
        tactical_facts=facts,
        best_move_uci=eval_res.best_move_uci,
        best_move_san=eval_res.best_move_san,
        eval_before_text=eval_text,
        eval_after_text=eval_text,
    )
    if not fallback_used:
        _EXPLAIN_CACHE[cache_key] = result
    return result


def explain_move(req: ExplainRequest, header_api_key: str | None = None) -> ExplainResponse:
    effective_depth = req.depth or 14
    if not req.move_uci:
        return _explain_position_only(req, effective_depth, header_api_key)

    board_before = chess.Board(req.fen_before)
    played_move = chess.Move.from_uci(req.move_uci)
    if played_move not in board_before.legal_moves:
        raise ValueError(f"Illegal move {req.move_uci} for given fen_before.")

    explain_mode = req.explain_mode or "default"
    context_tag = f"{req.opening_eco or ''}|{req.opening_name or ''}|{req.endgame_title or ''}|{req.endgame_goal or ''}"
    cache_key = (board_before.fen(), req.move_uci, effective_depth, explain_mode, context_tag)
    if cache_key in _EXPLAIN_CACHE:
        cached_resp = _EXPLAIN_CACHE[cache_key]
        return cached_resp.model_copy(update={"cached": True})

    board_after = board_before.copy()
    played_san = board_before.san(played_move)
    board_after.push(played_move)

    eval_before = stockfish_manager.evaluate_fen(board_before.fen(), effective_depth, multipv=2)
    eval_after = stockfish_manager.evaluate_fen(board_after.fen(), effective_depth, multipv=1)

    mover_is_white = board_before.turn == chess.WHITE
    ep_before = eval_to_expected_points(eval_before.cp, eval_before.mate, mover_is_white)
    ep_after = eval_to_expected_points(eval_after.cp, eval_after.mate, mover_is_white)
    win_loss = max(0.0, (ep_before - ep_after) * 100.0)
    if eval_before.best_move_uci == req.move_uci:
        win_loss = 0.0

    best_move = chess.Move.from_uci(eval_before.best_move_uci) if eval_before.best_move_uci else None
    best_pv_moves = [chess.Move.from_uci(u) for u in eval_before.pv_uci[:5]]
    refutation_pv_moves = [chess.Move.from_uci(u) for u in eval_after.pv_uci[:5]]

    facts, refutation_line_str, best_line_str = extract_tactical_facts(
        board_before=board_before,
        played_move=played_move,
        cp_before=eval_before.cp,
        mate_before=eval_before.mate,
        cp_after=eval_after.cp,
        mate_after=eval_after.mate,
        win_loss=win_loss,
        best_move=best_move,
        best_pv=best_pv_moves,
        refutation_pv=refutation_pv_moves,
    )

    cls_label = req.classification or "Move"
    # Choose which line the user steps through in Explain Mode:
    # - For a Miss, step through the missed winning best line from fen_before.
    # - For Blunder / Mistake / Inaccuracy, step through opponent's refutation from fen_after (if non-empty), else best line.
    # - For strong / book moves, step through the engine continuation from fen_after.
    if cls_label == "Miss" and eval_before.pv_uci:
        line_start_fen = board_before.fen()
        line_label = "Missed Winning Line"
        steps, _ = _build_steps(board_before, eval_before.pv_uci, max_steps=6)
    elif cls_label in ("Blunder", "Mistake", "Inaccuracy") and eval_after.pv_uci:
        line_start_fen = board_after.fen()
        line_label = "Engine Refutation"
        steps, _ = _build_steps(board_after, eval_after.pv_uci, max_steps=6)
    elif eval_after.pv_uci:
        line_start_fen = board_after.fen()
        line_label = "Best Continuation"
        steps, _ = _build_steps(board_after, eval_after.pv_uci, max_steps=6)
    else:
        line_start_fen = board_before.fen()
        line_label = "Engine Line"
        steps, _ = _build_steps(board_before, eval_before.pv_uci, max_steps=6)

    mover_name = "White" if mover_is_white else "Black"
    eval_before_text = format_eval(eval_before.cp, eval_before.mate)
    eval_after_text = format_eval(eval_after.cp, eval_after.mate)

    prompt_lines = [
        f"Position before move (FEN): {board_before.fen()}",
        f"Move played: {board_before.fullmove_number}{'.' if mover_is_white else '...'} {played_san} (Classification: {cls_label})",
        f"Evaluation change (depth {effective_depth}, White POV): {eval_before_text} -> {eval_after_text} (Win% loss for {mover_name}: {win_loss:.1f}%)",
    ]
    if req.opening_name or req.opening_eco:
        eco_part = f"{req.opening_eco} " if req.opening_eco else ""
        prompt_lines.append(f"Opening: {eco_part}{req.opening_name or ''}".strip())
    if req.endgame_title:
        goal_part = f" (Player goal: {req.endgame_goal})" if req.endgame_goal else ""
        prompt_lines.append(f"Endgame: {req.endgame_title}{goal_part}")
    if req.move_history_san:
        prompt_lines.append(f"Move history so far: {' '.join(req.move_history_san[-8:])}")
    if eval_before.best_move_san:
        prompt_lines.append(f"Stockfish best move before this turn: {eval_before.best_move_san}")
    if best_line_str:
        prompt_lines.append(f"Stockfish best PV (top moves in SAN): {best_line_str}")
    if refutation_line_str:
        prompt_lines.append(f"Stockfish PV after {played_san} (top moves in SAN): {refutation_line_str}")
    prompt_lines.append("Verified python-chess facts:")
    for f in facts:
        prompt_lines.append(f"- {f}")
    if explain_mode == "opening_idea":
        prompt_lines.append(
            "\nThis is the FIRST out-of-book move where the game leaves opening theory. "
            "Explain the strategic opening plan here (center control, piece development, king safety, and typical pawn breaks) "
            "grounded in the position facts, opening name, and Stockfish PV above."
        )
    elif explain_mode == "book_move":
        prompt_lines.append(
            "\nExplain why this book opening move is played, referencing only the opening context, verified facts, and Stockfish PV above."
        )
    elif explain_mode == "endgame":
        prompt_lines.append(
            "\nExplain the strategic endgame idea here, referencing only the verified facts, endgame goal, and Stockfish PV above."
        )
    else:
        prompt_lines.append(
            "\nExplain why this move received this classification, referencing only the concrete lines and facts above."
        )

    api_keys = get_gemini_api_keys(header_api_key)
    models = get_gemini_models()
    if explain_mode == "opening_idea":
        sys_prompt = OPENING_IDEA_SYSTEM_PROMPT
    elif explain_mode == "book_move":
        sys_prompt = BOOK_MOVE_SYSTEM_PROMPT
    elif explain_mode == "endgame":
        sys_prompt = ENDGAME_SYSTEM_PROMPT
    else:
        sys_prompt = SYSTEM_PROMPT

    explanation_text, model_used, fallback_reason = _call_gemini_with_fallback(
        api_keys=api_keys,
        models=models,
        prompt_text="\n".join(prompt_lines),
        system_instruction=sys_prompt,
    )

    fallback_used = False
    if not explanation_text:
        fallback_used = True
        model_used = "stockfish-coach"
        if explain_mode == "opening_idea":
            explanation_text = generate_offline_opening_idea_text(
                board_before=board_before,
                played_move=played_move,
                best_move=best_move,
                best_pv=best_pv_moves,
                refutation_pv=refutation_pv_moves,
                opening_name=req.opening_name,
            )
        elif explain_mode == "book_move":
            explanation_text = generate_offline_book_move_text(
                board_before=board_before,
                played_move=played_move,
                best_pv=best_pv_moves,
                cont_pv=refutation_pv_moves,
                opening_name=req.opening_name,
            )
        elif explain_mode == "endgame":
            explanation_text = generate_offline_endgame_text(
                board=board_after,
                cp=eval_after.cp,
                mate=eval_after.mate,
                best_pv=refutation_pv_moves,
                endgame_title=req.endgame_title,
                endgame_goal=req.endgame_goal,
            )
        else:
            explanation_text = generate_offline_explain_text(
                board_before=board_before,
                played_move=played_move,
                classification=cls_label,
                cp_before=eval_before.cp,
                mate_before=eval_before.mate,
                cp_after=eval_after.cp,
                mate_after=eval_after.mate,
                win_loss=win_loss,
                best_move=best_move,
                best_pv=best_pv_moves,
                refutation_pv=refutation_pv_moves,
                opening_name=req.opening_name,
            )

    result = ExplainResponse(
        explanation=explanation_text,
        cached=False,
        model=model_used or "stockfish-coach",
        fallback_used=fallback_used,
        fallback_reason=fallback_reason,
        line_start_fen=line_start_fen,
        line_label=line_label,
        steps=steps,
        tactical_facts=facts,
        best_move_uci=eval_before.best_move_uci,
        best_move_san=eval_before.best_move_san,
        eval_before_text=eval_before_text,
        eval_after_text=eval_after_text,
    )
    if not fallback_used:
        _EXPLAIN_CACHE[cache_key] = result
    return result
