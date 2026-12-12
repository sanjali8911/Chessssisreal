import { useEffect, useMemo, useRef, useState } from 'react'
import { Chessground } from 'chessground'
import type { Api } from 'chessground/api'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import { Chess } from 'chess.js'
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FlipVertical2,
  GitBranch,
  Lightbulb,
} from 'lucide-react'
import { CLASSIFICATION_META, type Classification } from '../types/chess'
import {
  getLegalDests,
  getMaterialSummary,
  getSquarePercent,
  isPromotionMove,
  PIECE_GLYPHS,
} from '../utils/chessHelpers'

interface PlayerInfo {
  name: string
  rating?: string
}

interface ChessBoardPanelProps {
  fen: string
  orientation: 'white' | 'black'
  lastMove: [Key, Key] | undefined
  classification: Classification | null
  classificationSquare: string | null
  arrows: DrawShape[]
  isExplainMode: boolean
  isBranching: boolean
  isDeepAnalyzing: boolean
  canPrev: boolean
  canNext: boolean
  whitePlayer: PlayerInfo
  blackPlayer: PlayerInfo
  showBestArrow: boolean
  onToggleBestArrow: () => void
  onUserMove: (uci: string) => void
  onFlipBoard: () => void
  onGoFirst: () => void
  onGoPrev: () => void
  onGoNext: () => void
  onGoLast: () => void
  onAnalyzeDeeper: () => void
}

export function ChessBoardPanel({
  fen,
  orientation,
  lastMove,
  classification,
  classificationSquare,
  arrows,
  isExplainMode,
  isBranching,
  isDeepAnalyzing,
  canPrev,
  canNext,
  whitePlayer,
  blackPlayer,
  showBestArrow,
  onToggleBestArrow,
  onUserMove,
  onFlipBoard,
  onGoFirst,
  onGoPrev,
  onGoNext,
  onGoLast,
  onAnalyzeDeeper,
}: ChessBoardPanelProps) {
  const boardContainerRef = useRef<HTMLDivElement | null>(null)
  const cgApiRef = useRef<Api | null>(null)
  const [pendingPromo, setPendingPromo] = useState<{ from: Key; to: Key; color: 'w' | 'b' } | null>(null)

  const onUserMoveRef = useRef(onUserMove)
  onUserMoveRef.current = onUserMove
  const fenRef = useRef(fen)
  fenRef.current = fen

  const { turnColor, isCheck } = useMemo(() => {
    try {
      const c = new Chess(fen)
      return {
        turnColor: (c.turn() === 'w' ? 'white' : 'black') as 'white' | 'black',
        isCheck: c.inCheck(),
      }
    } catch {
      return { turnColor: 'white' as const, isCheck: false }
    }
  }, [fen])

  const material = useMemo(() => getMaterialSummary(fen), [fen])

  // Initialize Chessground once
  useEffect(() => {
    if (!boardContainerRef.current) return
    const api = Chessground(boardContainerRef.current, {
      fen,
      orientation,
      coordinates: true,
      animation: { enabled: true, duration: 180 },
      highlight: { lastMove: true, check: true },
      drawable: {
        enabled: true,
        visible: true,
        defaultSnapToValidMove: true,
        autoShapes: arrows,
      },
      movable: {
        free: false,
        color: isExplainMode ? undefined : turnColor,
        dests: isExplainMode ? new Map() : getLegalDests(fen),
        showDests: true,
        events: {
          after: (orig, dest) => {
            const currentFen = fenRef.current
            if (isPromotionMove(currentFen, orig, dest)) {
              const turn = new Chess(currentFen).turn()
              setPendingPromo({ from: orig, to: dest, color: turn })
              return
            }
            onUserMoveRef.current(`${orig}${dest}`)
          },
        },
      },
    })
    cgApiRef.current = api
    return () => {
      api.destroy()
      cgApiRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync Chessground state whenever position, orientation, arrows, or mode updates
  useEffect(() => {
    const api = cgApiRef.current
    if (!api) return
    setPendingPromo(null)
    api.set({
      fen,
      orientation,
      turnColor,
      lastMove,
      check: isCheck,
      movable: {
        free: false,
        color: isExplainMode ? undefined : turnColor,
        dests: isExplainMode ? new Map() : getLegalDests(fen),
        showDests: true,
      },
      drawable: {
        autoShapes: arrows,
      },
    })
  }, [fen, orientation, turnColor, lastMove, isCheck, arrows, isExplainMode])

  const topPlayer = orientation === 'white' ? blackPlayer : whitePlayer
  const bottomPlayer = orientation === 'white' ? whitePlayer : blackPlayer
  const topIsWhite = orientation === 'black'
  const bottomIsWhite = orientation === 'white'

  const clsMeta = classification ? CLASSIFICATION_META[classification] : null
  const badgeCoords =
    !isExplainMode && classificationSquare && clsMeta
      ? getSquarePercent(classificationSquare, orientation)
      : null

  const renderPlayerBar = (
    player: PlayerInfo,
    isWhite: boolean,
    isTop: boolean
  ) => {
    const isTurn = (isWhite && turnColor === 'white') || (!isWhite && turnColor === 'black')
    const captured = isWhite ? material.whiteCaptured : material.blackCaptured
    const lead = isWhite ? material.whiteLead : -material.whiteLead

    return (
      <div
        className={`flex items-center justify-between px-3 py-2 rounded-lg bg-[#1e1814]/82 backdrop-blur-xs border ${
          isTurn ? 'border-amber-500/45' : 'border-stone-700/55'
        } ${isTop ? 'mb-2' : 'mt-2'}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold border ${
              isWhite
                ? 'bg-stone-100 text-stone-900 border-stone-300'
                : 'bg-stone-800 text-stone-100 border-stone-600'
            }`}
          >
            {isWhite ? '♔' : '♚'}
          </div>
          <span className="font-semibold text-sm text-stone-100 truncate">
            {player.name}
          </span>
          {player.rating && (
            <span className="text-xs text-stone-400 font-mono">({player.rating})</span>
          )}
          {isTurn && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1.5 text-stone-400 text-sm">
          <span className="tracking-[-0.15em] leading-none">
            {captured.map((pt, i) => (
              <span key={`${pt}-${i}`} className={isWhite ? 'text-stone-400' : 'text-stone-300'}>
                {PIECE_GLYPHS[pt]}
              </span>
            ))}
          </span>
          {lead > 0 && (
            <span className="ml-1 text-xs font-semibold text-stone-300 bg-stone-800 px-1.5 py-0.5 rounded">
              +{lead}
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col w-full max-w-[600px] mx-auto">
      {renderPlayerBar(topPlayer, topIsWhite, true)}

      {/* Board wrapper */}
      <div className="relative aspect-square w-full board-walnut rounded-lg overflow-hidden shadow-2xl ring-1 ring-stone-700/80">
        <div ref={boardContainerRef} className="w-full h-full" />

        {/* Square classification highlight + corner badge */}
        {badgeCoords && clsMeta && (
          <div
            className="pointer-events-none absolute z-20"
            style={{
              left: `${badgeCoords.leftPct}%`,
              top: `${badgeCoords.topPct}%`,
              width: '12.5%',
              height: '12.5%',
              backgroundColor: clsMeta.squareTint,
            }}
          >
            <div
              className={`absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full flex items-center justify-center text-[11px] font-black shadow-lg ring-2 ring-[#181512] ${clsMeta.badgeBg} ${clsMeta.badgeText}`}
            >
              {clsMeta.symbol}
            </div>
          </div>
        )}

        {/* Branching spinner indicator */}
        {isBranching && (
          <div className="pointer-events-none absolute top-2 left-2 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-950/85 border border-amber-500/40 text-xs text-amber-300 shadow">
            <GitBranch className="w-3.5 h-3.5 animate-pulse" />
            Evaluating branch…
          </div>
        )}

        {/* Promotion modal overlay */}
        {pendingPromo && (
          <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-[1px] flex items-center justify-center">
            <div className="bg-[#231f1b] border border-stone-600 rounded-xl p-3 shadow-2xl">
              <div className="text-xs font-semibold text-stone-300 mb-2 text-center">
                Promote pawn to
              </div>
              <div className="flex items-center gap-2">
                {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                  <button
                    key={promo}
                    type="button"
                    onClick={() => {
                      const uci = `${pendingPromo.from}${pendingPromo.to}${promo}`
                      setPendingPromo(null)
                      onUserMove(uci)
                    }}
                    className="w-12 h-12 rounded-lg bg-stone-800 hover:bg-amber-600/30 border border-stone-600 hover:border-amber-400 flex items-center justify-center text-3xl transition cursor-pointer"
                  >
                    {pendingPromo.color === 'w'
                      ? { q: '♕', r: '♖', b: '♗', n: '♘' }[promo]
                      : { q: '♛', r: '♜', b: '♝', n: '♞' }[promo]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {renderPlayerBar(bottomPlayer, bottomIsWhite, false)}

      {/* Board controls */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 bg-[#1e1814]/82 backdrop-blur-xs border border-stone-700/55 rounded-lg px-2.5 py-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onGoFirst}
            disabled={!canPrev || isExplainMode}
            title="Start of line (Home)"
            className="p-2 rounded-md text-stone-300 hover:bg-stone-800 disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoPrev}
            disabled={!canPrev || isExplainMode}
            title="Previous move (Left Arrow)"
            className="p-2 rounded-md text-stone-300 hover:bg-stone-800 disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoNext}
            disabled={!canNext || isExplainMode}
            title="Next move (Right Arrow)"
            className="p-2 rounded-md text-stone-300 hover:bg-stone-800 disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoLast}
            disabled={!canNext || isExplainMode}
            title="End of line (End)"
            className="p-2 rounded-md text-stone-300 hover:bg-stone-800 disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleBestArrow}
            title="Toggle best move arrow"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition cursor-pointer ${
              showBestArrow
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-stone-800/70 border-stone-700 text-stone-300 hover:bg-stone-800'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            Best Arrow
          </button>

          <button
            type="button"
            onClick={onAnalyzeDeeper}
            disabled={isDeepAnalyzing || isExplainMode}
            title="Run deeper Stockfish analysis on current position"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-stone-800/70 border border-stone-700 text-stone-200 hover:bg-stone-800 disabled:opacity-45 transition cursor-pointer"
          >
            <Cpu className={`w-3.5 h-3.5 ${isDeepAnalyzing ? 'animate-spin text-amber-400' : 'text-amber-400'}`} />
            {isDeepAnalyzing ? 'Thinking…' : 'Deep Eval'}
          </button>

          <button
            type="button"
            onClick={onFlipBoard}
            title="Flip board (F)"
            className="p-2 rounded-md text-stone-300 hover:bg-stone-800 border border-transparent hover:border-stone-700 transition cursor-pointer"
          >
            <FlipVertical2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
