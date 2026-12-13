import { useEffect, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Flame,
  Lightbulb,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
import type { OpeningTheory } from '../data/openings'
import type { DrillNode, ParsePgnTreeResponse, SavedRepertoire } from '../types/chess'

interface OpeningDrillPanelProps {
  repertoires: SavedRepertoire[]
  activeRepertoireId: string | null
  activeOpeningName?: string | null
  activeOpeningEco?: string | null
  activeOpeningTheory?: OpeningTheory | null
  selectedOpeningPgn?: string | null
  selectedOpeningColor?: 'white' | 'black' | null
  drillTree: ParsePgnTreeResponse | null
  currentNodeId: string
  playerColor: 'white' | 'black'
  attempts: number
  correctCount: number
  streak: number
  bestStreak: number
  status: 'idle' | 'your_turn' | 'correct' | 'wrong' | 'completed'
  feedback: string
  playedMovesSan: string[]
  replayStepIndex: number | null
  isExplainingMove: boolean
  moveExplainText: string | null
  moveExplainModel?: string | null
  moveExplainError: string | null
  isParsing: boolean
  parseError: string | null
  onSelectRepertoire: (rep: SavedRepertoire) => void
  onSaveRepertoire: (name: string, pgn: string, color: 'white' | 'black') => void
  onDeleteRepertoire: (id: string) => void
  onStartDrill: (pgn: string, color: 'white' | 'black') => void
  onRestartLine: () => void
  onShowHint: () => void
  onShowMove: () => void
  onSelectReplayStep: (step: number | null) => void
  onExplainCurrentMove: () => void
}

export function OpeningDrillPanel({
  repertoires,
  activeRepertoireId,
  activeOpeningName,
  activeOpeningEco,
  activeOpeningTheory,
  selectedOpeningPgn,
  selectedOpeningColor,
  drillTree,
  currentNodeId,
  playerColor,
  attempts,
  correctCount,
  streak,
  bestStreak,
  status,
  feedback,
  playedMovesSan,
  replayStepIndex,
  isExplainingMove,
  moveExplainText,
  moveExplainModel,
  moveExplainError,
  isParsing,
  parseError,
  onSelectRepertoire,
  onSaveRepertoire,
  onDeleteRepertoire,
  onStartDrill,
  onRestartLine,
  onShowHint,
  onShowMove,
  onSelectReplayStep,
  onExplainCurrentMove,
}: OpeningDrillPanelProps) {
  const activeRep = repertoires.find((r) => r.id === activeRepertoireId) || repertoires[0]
  const [nameInput, setNameInput] = useState(activeRep?.name || 'My Repertoire')
  const [pgnInput, setPgnInput] = useState(
    activeRep?.pgn || '1. e4 e5 2. Nf3 Nc6 3. Bc4 (3. Bb5 a6 4. Ba4 Nf6) 3... Bc5 4. c3 Nf6'
  )
  const [colorInput, setColorInput] = useState<'white' | 'black'>(activeRep?.color || 'white')
  const [theoryExpanded, setTheoryExpanded] = useState(true)

  useEffect(() => {
    if (selectedOpeningPgn) {
      setNameInput(activeOpeningName || 'Opening Drill')
      setPgnInput(selectedOpeningPgn)
      if (selectedOpeningColor) setColorInput(selectedOpeningColor)
    } else if (activeRep) {
      setNameInput(activeRep.name)
      setPgnInput(activeRep.pgn)
      setColorInput(activeRep.color)
    }
  }, [activeOpeningName, activeRep, selectedOpeningColor, selectedOpeningPgn])

  const accuracyPct = attempts > 0 ? Math.round((correctCount / attempts) * 100) : 100
  const currentNode: DrillNode | undefined = drillTree?.nodes[currentNodeId]
  const hasExpectedMoves = Boolean(currentNode && currentNode.children.length > 0)

  const handleLoadSaved = (rep: SavedRepertoire) => {
    setNameInput(rep.name)
    setPgnInput(rep.pgn)
    setColorInput(rep.color)
    onSelectRepertoire(rep)
  }

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Drill Status & Controls Card */}
      <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#231f1c] dark:text-[#ebe6df] truncate">
              {activeOpeningName || 'Opening Repertoire Drill'}
            </h2>
            <p className="text-xs text-[#6d655d] dark:text-[#9c948b] truncate">
              {drillTree?.opening
                ? `${drillTree.opening.eco} · ${drillTree.opening.name}`
                : 'Select any opening on the left or paste a PGN below'}
            </p>
          </div>
          {drillTree && (
            <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-md bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#6d655d] dark:text-[#9c948b] shrink-0">
              {drillTree.total_lines} {drillTree.total_lines === 1 ? 'line' : 'lines'}
            </span>
          )}
        </div>

        {/* Live Stats */}
        <div className="grid grid-cols-3 gap-2 tabular-nums">
          <div className="px-2.5 py-2 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
            <div className="text-[10px] uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
              Accuracy
            </div>
            <div className="text-sm font-semibold font-mono text-[#231f1c] dark:text-[#ebe6df]">
              {accuracyPct}%
            </div>
          </div>
          <div className="px-2.5 py-2 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
            <div className="text-[10px] uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b] flex items-center gap-1">
              <Flame className="w-3 h-3 text-[#c27d4a]" /> Streak
            </div>
            <div className="text-sm font-semibold font-mono text-[#c27d4a] dark:text-[#d29364]">
              {streak}
            </div>
          </div>
          <div className="px-2.5 py-2 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
            <div className="text-[10px] uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
              Best
            </div>
            <div className="text-sm font-semibold font-mono text-[#4e7357] dark:text-[#6a996e]">
              {bestStreak}
            </div>
          </div>
        </div>

        {/* Feedback Banner */}
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border ${
            status === 'wrong'
              ? 'bg-[#b85c5c]/10 border-[#b85c5c]/30 text-[#904141] dark:text-[#cf7c7c]'
              : status === 'completed' || status === 'correct'
                ? 'bg-[#4e7357]/12 border-[#4e7357]/35 text-[#3f5e47] dark:text-[#86b48a]'
                : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca]'
          }`}
        >
          {status === 'wrong' && <XCircle className="w-4 h-4 shrink-0" />}
          {(status === 'completed' || status === 'correct') && (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback}</span>
        </div>

        {/* Opening Theory Bar (Collapsible) */}
        {(activeOpeningTheory || playedMovesSan.length > 0) && (
          <div className="rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] overflow-hidden">
            <button
              type="button"
              onClick={() => setTheoryExpanded((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-[#efebe4] dark:hover:bg-[#1c1a18] transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7f5c39] dark:text-[#c49c73] truncate">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                Opening Theory {activeOpeningEco ? `· ${activeOpeningEco}` : ''}
              </span>
              {theoryExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#6d655d] dark:text-[#9c948b] shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#6d655d] dark:text-[#9c948b] shrink-0" />
              )}
            </button>

            {theoryExpanded && (
              <div className="px-2.5 pb-2.5 pt-1 border-t border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] space-y-2">
                {activeOpeningTheory ? (
                  <>
                    <p className="text-xs leading-relaxed text-[#231f1c] dark:text-[#d8d2ca]">
                      {activeOpeningTheory.idea}
                    </p>
                    {activeOpeningTheory.plans.length > 0 && (
                      <ul className="space-y-1 text-[11px] text-[#6d655d] dark:text-[#9c948b] list-disc pl-4">
                        {activeOpeningTheory.plans.map((plan, idx) => (
                          <li key={idx} className="leading-snug">
                            {plan}
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                ) : (
                  <p className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
                    Use AI Coach below to explain why any book move in your repertoire is played.
                  </p>
                )}

                <button
                  type="button"
                  onClick={onExplainCurrentMove}
                  disabled={
                    isExplainingMove ||
                    playedMovesSan.length === 0 ||
                    replayStepIndex === 0
                  }
                  className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition disabled:opacity-45 cursor-pointer"
                >
                  {isExplainingMove ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4e7357]" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#4e7357]" />
                  )}
                  {isExplainingMove ? 'Explaining Move…' : 'Explain This Move'}
                </button>

                {moveExplainError && (
                  <div className="text-[11px] text-[#904141] dark:text-[#cf7c7c] bg-[#b85c5c]/10 border border-[#b85c5c]/30 rounded-lg px-2.5 py-1.5">
                    {moveExplainError}
                  </div>
                )}

                {moveExplainText && (
                  <div className="text-xs leading-relaxed text-[#231f1c] dark:text-[#ebe6df] bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg px-2.5 py-2 space-y-1">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
                      <span>Grounded Move Idea</span>
                      {moveExplainModel && <span className="font-mono">{moveExplainModel}</span>}
                    </div>
                    <p>{moveExplainText}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Played Moves Clickable Replay Strip */}
        {playedMovesSan.length > 0 && (() => {
          const activePly = replayStepIndex ?? playedMovesSan.length
          return (
            <div className="bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg px-2.5 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#6d655d] dark:text-[#9c948b]">
                  Line Moves ({activePly}/{playedMovesSan.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous move"
                    onClick={() => onSelectReplayStep(Math.max(0, activePly - 1))}
                    disabled={activePly <= 0}
                    className="p-1 rounded bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] text-[#231f1c] dark:text-[#d8d2ca] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next move"
                    onClick={() => {
                      const next = Math.min(playedMovesSan.length, activePly + 1)
                      onSelectReplayStep(next >= playedMovesSan.length ? null : next)
                    }}
                    disabled={activePly >= playedMovesSan.length}
                    className="p-1 rounded bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] text-[#231f1c] dark:text-[#d8d2ca] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-xs font-mono tabular-nums flex flex-wrap gap-1">
                {playedMovesSan.map((san, idx) => {
                  const plyNum = idx + 1
                  const isActive = activePly === plyNum
                  return (
                    <button
                      key={`${idx}-${san}`}
                      type="button"
                      onClick={() =>
                        onSelectReplayStep(plyNum >= playedMovesSan.length ? null : plyNum)
                      }
                      className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                        isActive
                          ? 'bg-[#4e7357] text-[#f4f6f4] font-semibold'
                          : 'bg-[#efebe4] dark:bg-[#262320] text-[#231f1c] dark:text-[#d8d2ca] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28]'
                      }`}
                    >
                      {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}
                      {san}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })()}

        {/* Drill Action Buttons */}
        {drillTree && (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onShowHint}
              disabled={!hasExpectedMoves || status === 'completed'}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#c4a35a]" />
              Hint
            </button>
            <button
              type="button"
              onClick={onShowMove}
              disabled={!hasExpectedMoves || status === 'completed'}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition disabled:opacity-40 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#6688a8]" />
              Show Move
            </button>
            <button
              type="button"
              onClick={onRestartLine}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-xs font-medium transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {status === 'completed' ? 'Next Line' : 'Restart'}
            </button>
          </div>
        )}
      </div>

      {/* Custom Repertoire Editor & Saved List */}
      <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
            Repertoire Editor
          </span>
          <span className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
            Drilling as <strong className="text-[#4e7357] dark:text-[#86b48a] capitalize">{playerColor}</strong>
          </span>
        </div>

        {repertoires.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {repertoires.map((rep) => {
              const isSelected = rep.id === activeRepertoireId
              return (
                <div
                  key={rep.id}
                  className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg border text-xs transition ${
                    isSelected
                      ? 'bg-[#4e7357]/15 border-[#4e7357]/45 text-[#231f1c] dark:text-[#ebe6df]'
                      : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#6d655d] dark:text-[#9c948b]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSaved(rep)}
                    className="font-medium cursor-pointer flex items-center gap-1.5"
                  >
                    <span
                      className={`w-2 h-2 rounded-full border ${
                        rep.color === 'white'
                          ? 'bg-[#f4efe7] border-[#b7afa3]'
                          : 'bg-[#2a2724] border-[#787067]'
                      }`}
                    />
                    {rep.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRepertoire(rep.id)}
                    title="Delete repertoire"
                    className="p-0.5 rounded hover:bg-[#b85c5c]/15 text-[#8c8379] hover:text-[#b85c5c] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Repertoire name (e.g. Italian Game)"
            className="rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] px-3 py-1.5 text-xs text-[#231f1c] dark:text-[#ebe6df] focus:outline-none focus:border-[#4e7357]"
          />
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
            <button
              type="button"
              onClick={() => setColorInput('white')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                colorInput === 'white'
                  ? 'bg-[#4e7357] text-[#f4f6f4]'
                  : 'text-[#6d655d] dark:text-[#9c948b]'
              }`}
            >
              White
            </button>
            <button
              type="button"
              onClick={() => setColorInput('black')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                colorInput === 'black'
                  ? 'bg-[#4e7357] text-[#f4f6f4]'
                  : 'text-[#6d655d] dark:text-[#9c948b]'
              }`}
            >
              Black
            </button>
          </div>
        </div>

        <textarea
          value={pgnInput}
          onChange={(e) => setPgnInput(e.target.value)}
          rows={4}
          placeholder="Paste PGN with optional sub-variations, e.g. 1. e4 e5 2. Nf3 Nc6 3. Bc4 (3. Bb5 a6) 3... Bc5"
          className="w-full rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] p-2.5 text-xs font-mono text-[#231f1c] dark:text-[#ebe6df] placeholder:text-[#8c8379] dark:placeholder:text-[#7c746c] focus:outline-none focus:border-[#4e7357]"
        />

        {parseError && (
          <div className="text-xs text-[#904141] dark:text-[#cf7c7c] bg-[#b85c5c]/10 border border-[#b85c5c]/30 rounded-lg px-2.5 py-1.5">
            {parseError}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onSaveRepertoire(nameInput.trim() || 'Saved Repertoire', pgnInput, colorInput)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save Repertoire
          </button>
          <button
            type="button"
            disabled={isParsing}
            onClick={() => onStartDrill(pgnInput, colorInput)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-xs font-medium transition disabled:opacity-50 cursor-pointer"
          >
            {isParsing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Start Drill
          </button>
        </div>
      </div>
    </div>
  )
}
