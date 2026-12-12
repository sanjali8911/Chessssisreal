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
    extract_tactical_facts,
    format_eval,
    generate_offline_explain_text,
    generate_offline_opening_idea_text,
)

SYSTEM_PROMPT = """You are an expert, encouraging chess coach writing concise move explanations for a Game Review dashboard.

STRICT GROUNDING RULES:
1. Use ONLY the position context, move played, evaluation numbers, Stockfish PV line(s), and verified tactical facts provided in the user prompt.
2. NEVER invent, guess, or mention any move, square, capture, or checkmate that is not explicitly present in the provided Stockfish lines or verified tactical facts.
3. Explain WHY the move is strong, book, inaccurate, a mistake, a miss, or a blunder in 2 to 4 crisp, insightful sentences. For weak moves (Inaccuracy, Mistake, Miss, Blunder), clearly explain why the played move loses ground AND what the best move would have achieved.
4. Reference key moves from the provided Stockfish line using standard SAN notation so the user can step through them on the board."""

OPENING_IDEA_SYSTEM_PROMPT = """You are an expert chess coach explaining the strategic opening transition where a game leaves known book theory.

STRICT GROUNDING RULES:
1. Use ONLY the opening name, position FEN, move played, and Stockfish continuation(s) provided in the prompt.
2. NEVER invent or hallucinate unverified captures, tactics, or lines not present in the provided position/PV.
3. In 3 to 4 clear sentences, explain the **strategic opening plan** at this exact out-of-book transition: center control, piece development, king safety, and typical pawn breaks/plans shown by the Stockfish continuation."""

# In-memory cache keyed by (fen_before, move_uci, depth, explain_mode)
_EXPLAIN_CACHE: dict[tuple[str, str, int, str], ExplainResponse] = {}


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
                        "temperature": 0.3,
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


def explain_move(req: ExplainRequest, header_api_key: str | None = None) -> ExplainResponse:
    effective_depth = req.depth or min(22, get_default_depth() + 2)
    board_before = chess.Board(req.fen_before)
    played_move = chess.Move.from_uci(req.move_uci)
    if played_move not in board_before.legal_moves:
        raise ValueError(f"Illegal move {req.move_uci} for given fen_before.")

    explain_mode = req.explain_mode or "default"
    cache_key = (board_before.fen(), req.move_uci, effective_depth, explain_mode)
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
    best_pv_moves = [chess.Move.from_uci(u) for u in eval_before.pv_uci]
    refutation_pv_moves = [chess.Move.from_uci(u) for u in eval_after.pv_uci]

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
        steps, _ = _build_steps(board_before, eval_before.pv_uci, max_steps=8)
    elif cls_label in ("Blunder", "Mistake", "Inaccuracy") and eval_after.pv_uci:
        line_start_fen = board_after.fen()
        line_label = "Engine Refutation"
        steps, _ = _build_steps(board_after, eval_after.pv_uci, max_steps=8)
    elif eval_after.pv_uci:
        line_start_fen = board_after.fen()
        line_label = "Best Continuation"
        steps, _ = _build_steps(board_after, eval_after.pv_uci, max_steps=8)
    else:
        line_start_fen = board_before.fen()
        line_label = "Engine Line"
        steps, _ = _build_steps(board_before, eval_before.pv_uci, max_steps=8)

    mover_name = "White" if mover_is_white else "Black"
    eval_before_text = format_eval(eval_before.cp, eval_before.mate)
    eval_after_text = format_eval(eval_after.cp, eval_after.mate)

    prompt_lines = [
        f"Position before move (FEN): {board_before.fen()}",
        f"Side to move: {mover_name}",
        f"Move played: {board_before.fullmove_number}{'.' if mover_is_white else '...'} {played_san} (Classification: {cls_label})",
        f"Evaluation change (White POV): {eval_before_text} -> {eval_after_text} (Win% loss for {mover_name}: {win_loss:.1f}%)",
    ]
    if req.opening_name:
        prompt_lines.append(f"Opening: {req.opening_name}")
    if eval_before.best_move_san:
        prompt_lines.append(f"Stockfish best move before this turn: {eval_before.best_move_san}")
    if best_line_str:
        prompt_lines.append(f"Stockfish best line from before the move: {best_line_str}")
    if refutation_line_str:
        prompt_lines.append(f"Stockfish continuation/refutation after {played_san}: {refutation_line_str}")
    prompt_lines.append("Verified python-chess tactical facts:")
    for f in facts:
        prompt_lines.append(f"- {f}")
    if explain_mode == "opening_idea":
        prompt_lines.append(
            "\nThis is the FIRST out-of-book move where the game leaves opening theory. "
            "Explain the strategic opening plan here (center control, piece development, king safety, and typical pawn breaks) "
            "grounded in the position, opening name, and Stockfish continuation above."
        )
    else:
        prompt_lines.append(
            "\nExplain to the player why this move received this classification, referencing only the concrete lines and facts above."
        )

    api_keys = get_gemini_api_keys(header_api_key)
    models = get_gemini_models()
    sys_prompt = OPENING_IDEA_SYSTEM_PROMPT if explain_mode == "opening_idea" else SYSTEM_PROMPT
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
