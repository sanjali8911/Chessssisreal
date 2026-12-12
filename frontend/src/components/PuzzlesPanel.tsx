import {
  CheckCircle2,
  CloudDownload,
  Eye,
  Lightbulb,
  Loader2,
  SkipForward,
  Sparkles,
  Swords,
  Trash2,
  XCircle,
} from 'lucide-react'
import type { BlunderPuzzle, PuzzleStatusResponse, TacticPuzzle } from '../types/chess'

export type RatingBracket = 'all' | '900-1200' | '1200-1500' | '1500-1900'

export const TACTIC_THEMES: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'fork', label: 'Fork' },
  { value: 'pin', label: 'Pin' },
  { value: 'skewer', label: 'Skewer' },
  { value: 'discoveredAttack', label: 'Discovered' },
  { value: 'backRankMate', label: 'Back Rank' },
  { value: 'mateIn2', label: 'Mate in 2' },
]

interface PuzzlesPanelProps {
  subTab: 'blunders' | 'tactics'
  onChangeSubTab: (tab: 'blunders' | 'tactics') => void
  // Blunders
  blunderPuzzles: BlunderPuzzle[]
  activeBlunderId: string | null
  blunderStatus: 'idle' | 'playing' | 'wrong' | 'solved'
  blunderFeedback: string
  onSelectBlunder: (bp: BlunderPuzzle) => void
  onDeleteBlunder: (id: string) => void
  onBlunderHint: () => void
  onBlunderShowSolution: () => void
  onNextBlunder: () => void
  // Tactics
  puzzleStatus: PuzzleStatusResponse | null
  isSyncingPuzzles: boolean
  syncError: string | null
  onSyncPuzzles: () => void
  ratingBracket: RatingBracket
  onChangeRatingBracket: (b: RatingBracket) => void
  themeFilter: string
  onChangeThemeFilter: (t: string) => void
  activeTactic: TacticPuzzle | null
  tacticStepIdx: number
  tacticStatus: 'idle' | 'playing' | 'wrong' | 'solved'
  tacticFeedback: string
  isLoadingTactic: boolean
  tacticError: string | null
  solvedTacticCount: number
  onLoadNextTactic: () => void
  onLoadDailyTactic: () => void
  onTacticHint: () => void
  onTacticShowSolution: () => void
}

export function PuzzlesPanel({
  subTab,
  onChangeSubTab,
  blunderPuzzles,
  activeBlunderId,
  blunderStatus,
  blunderFeedback,
  onSelectBlunder,
  onDeleteBlunder,
  onBlunderHint,
  onBlunderShowSolution,
  onNextBlunder,
  puzzleStatus,
  isSyncingPuzzles,
  syncError,
  onSyncPuzzles,
  ratingBracket,
  onChangeRatingBracket,
  themeFilter,
  onChangeThemeFilter,
  activeTactic,
  tacticStepIdx,
  tacticStatus,
  tacticFeedback,
  isLoadingTactic,
  tacticError,
  solvedTacticCount,
  onLoadNextTactic,
  onLoadDailyTactic,
  onTacticHint,
  onTacticShowSolution,
}: PuzzlesPanelProps) {
  const masteredCount = blunderPuzzles.filter((b) => b.solvedCount >= 2).length
  const activeBlunder = blunderPuzzles.find((b) => b.id === activeBlunderId) || null
  const totalUserMoves = activeTactic ? Math.ceil((activeTactic.moves.length - 1) / 2) : 0
  const currentUserMoveNum = activeTactic
    ? Math.min(totalUserMoves, Math.floor((tacticStepIdx + 1) / 2))
    : 0

  return (
    <div className="flex flex-col gap-2.5 w-full lg:h-[calc(100vh-5rem)] lg:min-h-[680px]">
      {/* Sub-tab switcher */}
      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] shrink-0">
        <button
          type="button"
          onClick={() => onChangeSubTab('blunders')}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
            subTab === 'blunders'
              ? 'bg-[#4e7357] text-[#f4f6f4]'
              : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
          }`}
        >
          <Swords className="w-3.5 h-3.5" />
          My Blunders ({blunderPuzzles.length})
        </button>
        <button
          type="button"
          onClick={() => onChangeSubTab('tactics')}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
            subTab === 'tactics'
              ? 'bg-[#4e7357] text-[#f4f6f4]'
              : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Tactics Trainer
        </button>
      </div>

      {subTab === 'blunders' ? (
        <>
          {/* Active Blunder Challenge Card */}
          <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-3 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#231f1c] dark:text-[#ebe6df] truncate">
                  {activeBlunder
                    ? `Fix ${activeBlunder.moveNumber}${activeBlunder.moverColor === 'w' ? '.' : '...'} ${activeBlunder.badMoveSan} (${activeBlunder.classification})`
                    : 'Blunder Recovery'}
                </h2>
                <p className="text-xs text-[#6d655d] dark:text-[#9c948b] truncate">
                  {activeBlunder?.openingName || 'Practice mistakes automatically saved from your game reviews'}
                </p>
              </div>
              <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-md bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#4e7357] dark:text-[#86b48a] shrink-0">
                {masteredCount}/{blunderPuzzles.length} Mastered
              </span>
            </div>

            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border ${
                blunderStatus === 'wrong'
                  ? 'bg-[#b85c5c]/10 border-[#b85c5c]/30 text-[#904141] dark:text-[#cf7c7c]'
                  : blunderStatus === 'solved'
                    ? 'bg-[#4e7357]/12 border-[#4e7357]/35 text-[#3f5e47] dark:text-[#86b48a]'
                    : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca]'
              }`}
            >
              {blunderStatus === 'wrong' && <XCircle className="w-4 h-4 shrink-0" />}
              {blunderStatus === 'solved' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{blunderFeedback}</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onBlunderHint}
                disabled={!activeBlunder || blunderStatus === 'solved'}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition disabled:opacity-40 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#c4a35a]" />
                Hint
              </button>
              <button
                type="button"
                onClick={onBlunderShowSolution}
                disabled={!activeBlunder || blunderStatus === 'solved'}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition disabled:opacity-40 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#6688a8]" />
                Solution
              </button>
              <button
                type="button"
                onClick={onNextBlunder}
                disabled={blunderPuzzles.length === 0}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-xs font-medium transition disabled:opacity-40 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Next
              </button>
            </div>
          </div>

          {/* Saved Blunders List */}
          <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl flex-1 min-h-[240px] flex flex-col overflow-hidden">
            <div className="shrink-0 px-3 py-2 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
                Saved Mistakes &amp; Blunders
              </span>
              <span className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
                2 solves = Mastered
              </span>
            </div>
            <div className="overflow-y-auto flex-1 p-2.5 space-y-1.5">
              {blunderPuzzles.length === 0 ? (
                <div className="text-xs text-[#6d655d] dark:text-[#9c948b] text-center py-8 px-3 leading-relaxed">
                  No saved blunders yet. Review any PGN game in <strong>Game Review</strong> and your Blunders, Misses, and Mistakes will appear here automatically.
                </div>
              ) : (
                blunderPuzzles.map((bp) => {
                  const isActive = bp.id === activeBlunderId
                  const mastered = bp.solvedCount >= 2
                  return (
                    <div
                      key={bp.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-lg border transition ${
                        isActive
                          ? 'bg-[#4e7357]/15 border-[#4e7357]/55'
                          : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] hover:border-[#4e7357]/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectBlunder(bp)}
                        className="flex-1 min-w-0 text-left cursor-pointer space-y-0.5"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#231f1c] dark:text-[#ebe6df] tabular-nums">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                              bp.classification === 'Blunder' || bp.classification === 'Miss'
                                ? 'bg-[#b85c5c] text-[#fcf6f6]'
                                : 'bg-[#c27d4a] text-[#fcf8f5]'
                            }`}
                          >
                            {bp.classification}
                          </span>
                          <span>
                            {bp.moveNumber}
                            {bp.moverColor === 'w' ? '.' : '...'} {bp.badMoveSan}
                          </span>
                          {mastered && (
                            <span className="px-1.5 py-0.2 rounded bg-[#4e7357]/20 text-[#3f5e47] dark:text-[#86b48a] text-[10px] font-semibold">
                              Mastered
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#6d655d] dark:text-[#9c948b] truncate tabular-nums">
                          {bp.evalSwing.toFixed(1)}% drop · Solves: {bp.solvedCount}/2
                          {bp.openingName ? ` · ${bp.openingName}` : ''}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteBlunder(bp.id)}
                        title="Remove blunder puzzle"
                        className="p-1 rounded text-[#8c8379] hover:text-[#b85c5c] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Sync 5,000 Puzzles Banner when only bundled fallback is loaded */}
          {puzzleStatus && !puzzleStatus.synced && (
            <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#4e7357]/40 rounded-xl p-2.5 space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#6d655d] dark:text-[#9c948b]">
                  Using {puzzleStatus.count} starter puzzles offline.
                </span>
              </div>
              <button
                type="button"
                onClick={onSyncPuzzles}
                disabled={isSyncingPuzzles}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-xs font-medium transition disabled:opacity-55 cursor-pointer"
              >
                {isSyncingPuzzles ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudDownload className="w-3.5 h-3.5" />
                )}
                {isSyncingPuzzles
                  ? 'Downloading 5,000 Lichess Puzzles…'
                  : 'Download 5,000 Free Lichess Puzzles (~1.5 MB)'}
              </button>
              {syncError && <div className="text-[11px] text-[#b85c5c]">{syncError}</div>}
            </div>
          )}

          {/* Filters Card */}
          <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-3 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
                Tactics Filters
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#6d655d] dark:text-[#9c948b]">
                {solvedTacticCount} solved · {puzzleStatus?.count ?? 40} pool
              </span>
            </div>

            {/* Rating Brackets */}
            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
              {(['900-1200', '1200-1500', '1500-1900', 'all'] as RatingBracket[]).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => onChangeRatingBracket(b)}
                  className={`py-1 rounded-md text-[11px] font-medium tabular-nums transition cursor-pointer ${
                    ratingBracket === b
                      ? 'bg-[#4e7357] text-[#f4f6f4]'
                      : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
                  }`}
                >
                  {b === 'all' ? 'All' : b}
                </button>
              ))}
            </div>

            {/* Theme Pills */}
            <div className="flex flex-wrap gap-1">
              {TACTIC_THEMES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => onChangeThemeFilter(t.value)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                    themeFilter === t.value
                      ? 'bg-[#4e7357] border-[#4e7357] text-[#f4f6f4]'
                      : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active Tactic Puzzle Card */}
          <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-3 space-y-2.5 flex-1 min-h-[220px] flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#231f1c] dark:text-[#ebe6df] truncate">
                  {activeTactic ? `Puzzle #${activeTactic.id}` : 'Tactics Trainer'}
                </h2>
                <p className="text-[11px] text-[#6d655d] dark:text-[#9c948b] truncate">
                  {activeTactic?.themes.slice(0, 4).join(' · ') || 'Load a puzzle below'}
                </p>
              </div>
              {activeTactic && (
                <span className="text-xs font-mono font-semibold tabular-nums px-2 py-0.5 rounded-md bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#ebe6df] shrink-0">
                  {activeTactic.rating}
                </span>
              )}
            </div>

            {activeTactic && (
              <div className="text-[11px] font-mono tabular-nums text-[#6d655d] dark:text-[#9c948b]">
                Progress: Move {currentUserMoveNum} / {totalUserMoves}
              </div>
            )}

            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border ${
                tacticStatus === 'wrong'
                  ? 'bg-[#b85c5c]/10 border-[#b85c5c]/30 text-[#904141] dark:text-[#cf7c7c]'
                  : tacticStatus === 'solved'
                    ? 'bg-[#4e7357]/12 border-[#4e7357]/35 text-[#3f5e47] dark:text-[#86b48a]'
                    : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca]'
              }`}
            >
              {tacticStatus === 'wrong' && <XCircle className="w-4 h-4 shrink-0" />}
              {tacticStatus === 'solved' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{tacticFeedback}</span>
            </div>

            {tacticError && (
              <div className="text-xs text-[#904141] dark:text-[#cf7c7c] bg-[#b85c5c]/10 border border-[#b85c5c]/30 rounded-lg px-2.5 py-1.5">
                {tacticError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onTacticHint}
                disabled={!activeTactic || tacticStatus === 'solved'}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition disabled:opacity-40 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#c4a35a]" />
                Hint
              </button>
              <button
                type="button"
                onClick={onTacticShowSolution}
                disabled={!activeTactic || tacticStatus === 'solved'}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition disabled:opacity-40 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#6688a8]" />
                Solution
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-auto pt-2">
              <button
                type="button"
                onClick={onLoadDailyTactic}
                disabled={isLoadingTactic}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition disabled:opacity-50 cursor-pointer"
              >
                Lichess Daily
              </button>
              <button
                type="button"
                onClick={onLoadNextTactic}
                disabled={isLoadingTactic}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-xs font-medium transition disabled:opacity-50 cursor-pointer"
              >
                {isLoadingTactic ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <SkipForward className="w-3.5 h-3.5" />
                )}
                Next Puzzle
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
