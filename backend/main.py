from __future__ import annotations

import asyncio
import json
import threading
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from chesscom import fetch_recent_chesscom_games
from config import GEMINI_MODEL, get_default_depth, get_gemini_api_key, get_lichess_token
from eco import eco_book
from engine import (
    AnalysisCancelledError,
    analyze_branch_move,
    analyze_game_tree,
    analyze_single_position,
    parse_pgn_repertoire,
    stockfish_manager,
)
from explorer import fetch_opening_explorer
from gemini_service import explain_move
from progress_store import load_progress, record_game_and_blunders, save_progress
from puzzles_service import (
    fetch_daily_puzzle,
    get_puzzles_status,
    get_random_puzzle,
    load_puzzles,
    run_puzzle_sync,
)
from models import (
    AnalyzeBranchRequest,
    AnalyzeGameRequest,
    AnalyzeGameResponse,
    AnalyzePositionRequest,
    AnalyzePositionResponse,
    ChessComGamesResponse,
    ExplainRequest,
    ExplainResponse,
    ExplorerResponse,
    HealthResponse,
    MoveNodePayload,
    ParsePgnTreeRequest,
    ParsePgnTreeResponse,
    ProgressPayload,
    PuzzlePayload,
    PuzzleStatusResponse,
    PuzzleSyncResponse,
    RecordGameProgressRequest,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    eco_book.load()
    load_puzzles()
    yield
    stockfish_manager.close()


app = FastAPI(title="Chess Game Review API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    ok, err, path = stockfish_manager.health_check()
    return HealthResponse(
        status="ok" if ok else "degraded",
        stockfish_path=path,
        stockfish_ready=ok,
        stockfish_error=err,
        eco_positions_loaded=eco_book.size,
        default_depth=get_default_depth(),
        gemini_configured_in_env=bool(get_gemini_api_key()),
        gemini_model=GEMINI_MODEL,
        lichess_token_configured=bool(get_lichess_token()),
    )


@app.post("/api/analyze-game", response_model=AnalyzeGameResponse)
def api_analyze_game(req: AnalyzeGameRequest) -> AnalyzeGameResponse:
    try:
        return analyze_game_tree(pgn_text=req.pgn, fen_text=req.fen, depth=req.depth)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail=f"Stockfish binary not found: {exc}") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Engine analysis failed: {exc}") from exc


@app.post("/api/analyze-game-stream")
async def api_analyze_game_stream(req: AnalyzeGameRequest, request: Request) -> StreamingResponse:
    effective_depth = req.depth or get_default_depth()
    loop = asyncio.get_running_loop()
    queue: asyncio.Queue[tuple[str, str | None]] = asyncio.Queue()
    cancel_event = threading.Event()

    def push_event(event_name: str, payload: str | None) -> None:
        loop.call_soon_threadsafe(queue.put_nowait, (event_name, payload))

    def worker() -> None:
        try:
            def on_progress(completed: int, total: int) -> None:
                pct = 100 if total <= 0 else round((completed / total) * 100)
                push_event(
                    "progress",
                    json.dumps(
                        {
                            "completed": completed,
                            "total": total,
                            "percent": min(100, max(0, pct)),
                            "depth": effective_depth,
                        }
                    ),
                )

            result = analyze_game_tree(
                pgn_text=req.pgn,
                fen_text=req.fen,
                depth=req.depth,
                progress_cb=on_progress,
                cancel_check=cancel_event.is_set,
            )
            push_event("complete", result.model_dump_json())
        except AnalysisCancelledError:
            push_event("cancelled", json.dumps({"detail": "Analysis cancelled."}))
        except ValueError as exc:
            push_event("error", json.dumps({"detail": str(exc)}))
        except FileNotFoundError as exc:
            push_event("error", json.dumps({"detail": f"Stockfish binary not found: {exc}"}))
        except Exception as exc:
            push_event("error", json.dumps({"detail": f"Engine analysis failed: {exc}"}))
        finally:
            push_event("done", None)

    threading.Thread(target=worker, daemon=True).start()

    async def event_generator():
        try:
            while True:
                if await request.is_disconnected():
                    cancel_event.set()
                    break
                try:
                    event_name, data = await asyncio.wait_for(queue.get(), timeout=0.35)
                except asyncio.TimeoutError:
                    continue
                if event_name == "done":
                    break
                yield f"event: {event_name}\ndata: {data or '{}'}\n\n"
        except asyncio.CancelledError:
            cancel_event.set()
            raise
        finally:
            cancel_event.set()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/analyze-branch", response_model=MoveNodePayload)
def api_analyze_branch(req: AnalyzeBranchRequest) -> MoveNodePayload:
    try:
        return analyze_branch_move(
            parent_fen=req.parent_fen,
            move_uci=req.move_uci,
            parent_id=req.parent_id,
            parent_ply=req.parent_ply,
            parent_is_book=req.parent_is_book,
            depth=req.depth,
            node_id=req.node_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Branch analysis failed: {exc}") from exc


@app.post("/api/analyze-position", response_model=AnalyzePositionResponse)
def api_analyze_position(req: AnalyzePositionRequest) -> AnalyzePositionResponse:
    try:
        return analyze_single_position(fen=req.fen, depth=req.depth)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Position analysis failed: {exc}") from exc


@app.post("/api/explain", response_model=ExplainResponse)
def api_explain(
    req: ExplainRequest,
    x_gemini_api_key: str | None = Header(default=None, alias="X-Gemini-Api-Key"),
) -> ExplainResponse:
    try:
        return explain_move(req, header_api_key=x_gemini_api_key)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gemini Explain failed: {exc}") from exc


@app.get("/api/chesscom/games", response_model=ChessComGamesResponse)
async def api_chesscom_games(
    username: str = Query(..., min_length=1),
    limit: int = Query(default=25, ge=1, le=50),
) -> ChessComGamesResponse:
    try:
        return await fetch_recent_chesscom_games(username=username, limit=limit)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to reach Chess.com API: {exc}") from exc


@app.get("/api/explorer", response_model=ExplorerResponse)
async def api_explorer(
    fen: str = Query(..., min_length=1),
    db: Literal["lichess", "masters"] = Query(default="masters"),
    x_lichess_token: str | None = Header(default=None, alias="X-Lichess-Token"),
) -> ExplorerResponse:
    try:
        return await fetch_opening_explorer(fen=fen, db=db, header_token=x_lichess_token)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        msg = str(exc)
        status = 429 if "rate limit" in msg.lower() else 502
        raise HTTPException(status_code=status, detail=msg) from exc


@app.post("/api/parse-pgn-tree", response_model=ParsePgnTreeResponse)
def api_parse_pgn_tree(req: ParsePgnTreeRequest) -> ParsePgnTreeResponse:
    try:
        return parse_pgn_repertoire(req.pgn)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to parse PGN repertoire: {exc}") from exc


@app.get("/api/progress", response_model=ProgressPayload)
def api_get_progress() -> ProgressPayload:
    return load_progress()


@app.post("/api/progress", response_model=ProgressPayload)
def api_save_progress(req: ProgressPayload) -> ProgressPayload:
    return save_progress(req)


@app.post("/api/progress/record-game", response_model=ProgressPayload)
def api_record_game_progress(req: RecordGameProgressRequest) -> ProgressPayload:
    return record_game_and_blunders(req)


@app.get("/api/puzzles/status", response_model=PuzzleStatusResponse)
def api_puzzles_status() -> PuzzleStatusResponse:
    return get_puzzles_status()


@app.get("/api/puzzles/random", response_model=PuzzlePayload)
def api_puzzles_random(
    min_rating: int | None = Query(default=None, ge=400, le=3200),
    max_rating: int | None = Query(default=None, ge=400, le=3200),
    theme: str | None = Query(default=None),
    exclude: str | None = Query(default=None),
    skip_solved: bool = Query(default=True),
) -> PuzzlePayload:
    excluded_ids: set[str] = set()
    if skip_solved:
        excluded_ids.update(load_progress().solvedTacticIds)
    if exclude:
        excluded_ids.update(x.strip() for x in exclude.split(",") if x.strip())
    try:
        return get_random_puzzle(
            min_rating=min_rating,
            max_rating=max_rating,
            theme=theme,
            exclude_ids=excluded_ids,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/puzzles/sync", response_model=PuzzleSyncResponse)
def api_puzzles_sync() -> PuzzleSyncResponse:
    try:
        return run_puzzle_sync()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to download Lichess puzzles: {exc}") from exc


@app.get("/api/puzzles/daily", response_model=PuzzlePayload)
async def api_puzzles_daily() -> PuzzlePayload:
    try:
        return await fetch_daily_puzzle()
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
