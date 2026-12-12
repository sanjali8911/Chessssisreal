from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from chesscom import fetch_recent_chesscom_games
from config import GEMINI_MODEL, get_default_depth, get_gemini_api_key
from eco import eco_book
from engine import (
    analyze_branch_move,
    analyze_game_tree,
    analyze_single_position,
    stockfish_manager,
)
from gemini_service import explain_move
from models import (
    AnalyzeBranchRequest,
    AnalyzeGameRequest,
    AnalyzeGameResponse,
    AnalyzePositionRequest,
    AnalyzePositionResponse,
    ChessComGamesResponse,
    ExplainRequest,
    ExplainResponse,
    HealthResponse,
    MoveNodePayload,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    eco_book.load()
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
