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
import { CLASSIFICATION_META, type BoardTheme, type Classification, type PieceTheme } from '../types/chess'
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
  boardTheme?: BoardTheme
  pieceTheme?: PieceTheme
  pieceWoodTint?: boolean
  boardResetKey?: number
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
  boardTheme = 'wood3',
  pieceTheme = 'staunty',
  pieceWoodTint = true,
  boardResetKey = 0,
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
  }, [fen, orientation, turnColor, lastMove, isCheck, arrows, isExplainMode, boardResetKey])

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
        className={`flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#ffffff] dark:bg-[#1c1a18] border ${
          isTurn
            ? 'border-[#4e7357]/60'
            : 'border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]'
        } ${isTop ? 'mb-1.5' : 'mt-1.5'}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-5 h-5 rounded flex items-center justify-center text-[11px] font-bold border ${
              isWhite
                ? 'bg-[#f5f2ed] text-[#231f1c] border-[#d6cfc4]'
                : 'bg-[#262320] text-[#ebe6df] border-[#423d37]'
            }`}
          >
            {isWhite ? '♔' : '♚'}
          </div>
          <span className="font-medium text-xs sm:text-sm text-[#231f1c] dark:text-[#ebe6df] truncate">
            {player.name}
          </span>
          {player.rating && (
            <span className="text-xs text-[#6d655d] dark:text-[#9c948b] font-mono tabular-nums">
              ({player.rating})
            </span>
          )}
          {isTurn && (
            <span className="w-2 h-2 rounded-full bg-[#4e7357] dark:bg-[#6a996e] shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[#6d655d] dark:text-[#9c948b] text-sm">
          <span className="tracking-[-0.15em] leading-none">
            {captured.map((pt, i) => (
              <span key={`${pt}-${i}`}>
                {PIECE_GLYPHS[pt]}
              </span>
            ))}
          </span>
          {lead > 0 && (
            <span className="ml-1 text-[11px] font-medium tabular-nums text-[#231f1c] dark:text-[#d8d2ca] bg-[#efebe4] dark:bg-[#262320] px-1.5 py-0.5 rounded">
              +{lead}
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col w-full max-w-[590px]">
      {renderPlayerBar(topPlayer, topIsWhite, true)}

      {/* Board wrapper */}
      <div
        className={`relative aspect-square w-full board-themed board-${boardTheme} piece-${pieceTheme} ${
          pieceWoodTint ? 'piece-wood-tint' : ''
        } rounded-lg overflow-hidden shadow-xl ring-1 ring-[#d6cfc4] dark:ring-[rgba(255,248,240,0.1)]`}
      >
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
          <div className="pointer-events-none absolute top-2 left-2 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1c1a18]/90 border border-[#4e7357]/45 text-xs text-[#ebe6df] shadow">
            <GitBranch className="w-3.5 h-3.5 text-[#6a996e] animate-pulse" />
            Evaluating branch…
          </div>
        )}

        {/* Promotion modal overlay */}
        {pendingPromo && (
          <div className="absolute inset-0 z-40 bg-black/55 backdrop-blur-[1px] flex items-center justify-center">
            <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.12)] rounded-xl p-3 shadow-2xl">
              <div className="text-xs font-medium text-[#6d655d] dark:text-[#9c948b] mb-2 text-center">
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
                    className="w-12 h-12 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#4e7357]/25 border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] hover:border-[#4e7357] flex items-center justify-center text-3xl transition cursor-pointer"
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
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg px-2.5 py-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onGoFirst}
            disabled={!canPrev || isExplainMode}
            title="Start of line (Home)"
            className="p-2 rounded-lg text-[#6d655d] dark:text-[#d8d2ca] hover:bg-[#efebe4] dark:hover:bg-[#262320] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoPrev}
            disabled={!canPrev || isExplainMode}
            title="Previous move (Left Arrow)"
            className="p-2 rounded-lg text-[#6d655d] dark:text-[#d8d2ca] hover:bg-[#efebe4] dark:hover:bg-[#262320] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoNext}
            disabled={!canNext || isExplainMode}
            title="Next move (Right Arrow)"
            className="p-2 rounded-lg text-[#6d655d] dark:text-[#d8d2ca] hover:bg-[#efebe4] dark:hover:bg-[#262320] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoLast}
            disabled={!canNext || isExplainMode}
            title="End of line (End)"
            className="p-2 rounded-lg text-[#6d655d] dark:text-[#d8d2ca] hover:bg-[#efebe4] dark:hover:bg-[#262320] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleBestArrow}
            title="Toggle best move arrow"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
              showBestArrow
                ? 'bg-[#4e7357]/15 border-[#4e7357]/45 text-[#3f5e47] dark:text-[#86b48a]'
                : 'bg-[#efebe4] dark:bg-[#262320] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28]'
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
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#efebe4] dark:bg-[#262320] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] disabled:opacity-45 transition cursor-pointer"
          >
            <Cpu className={`w-3.5 h-3.5 ${isDeepAnalyzing ? 'animate-spin text-[#4e7357]' : 'text-[#4e7357] dark:text-[#6a996e]'}`} />
            {isDeepAnalyzing ? 'Thinking…' : 'Deep Eval'}
          </button>

          <button
            type="button"
            onClick={onFlipBoard}
            title="Flip board (F)"
            className="p-2 rounded-lg text-[#6d655d] dark:text-[#d8d2ca] hover:bg-[#efebe4] dark:hover:bg-[#262320] border border-transparent transition cursor-pointer"
          >
            <FlipVertical2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
