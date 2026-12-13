import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GitBranch,
  Lightbulb,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react'
import { findOpeningTheory } from '../data/openings'
import { CLASSIFICATION_META, type ExplainResponse, type MoveNode } from '../types/chess'
import { formatEvalShort } from '../utils/chessHelpers'

interface CoachBoxProps {
  activeNode: MoveNode
  isRoot: boolean
  gameOpeningName?: string | null
  gameOpeningEco?: string | null
  explainData: ExplainResponse | null
  explainStepIndex: number
  isExplaining: boolean
  explainError: string | null
  hasNextMove: boolean
  activeReviewEnabled: boolean
  activeReviewChallenge: boolean
  activeReviewFeedback: { kind: 'info' | 'success' | 'retry'; text: string } | null
  onToggleActiveReview: () => void
  onActiveReviewHint: () => void
  onActiveReviewReveal: () => void
  onClickExplain: () => void
  onClickExplainOpeningIdea?: () => void
  onExitExplain: () => void
  onExplainStepChange: (nextStep: number) => void
  onClickBest: () => void
  onClickNext: () => void
}

function getCoachHeadline(node: MoveNode, isRoot: boolean): string {
  if (isRoot || !node.san) {
    return 'Starting Position'
  }
  const numPrefix = `${node.move_number}${node.mover_color === 'w' ? '.' : '...'}`
  if (!node.classification) {
    return `${numPrefix} ${node.san}`
  }
  if (node.classification === 'Book') {
    return `${numPrefix} ${node.san} is a Book move`
  }
  if (node.classification === 'Best') {
    return `${numPrefix} ${node.san} is the Best move`
  }
  if (node.classification === 'Great') {
    return `${numPrefix} ${node.san} is a Great move!`
  }
  if (node.classification === 'Brilliant') {
    return `${numPrefix} ${node.san} is Brilliant!!`
  }
  if (node.classification === 'Inaccuracy' || node.classification === 'Excellent') {
    return `${numPrefix} ${node.san} is an ${node.classification}`
  }
  return `${numPrefix} ${node.san} is a ${node.classification}`
}

function getCoachSummaryLine(node: MoveNode, isRoot: boolean): string {
  if (isRoot || !node.san) {
    return 'Step through the game with Next, or drag any piece on the board to explore a branch.'
  }
  if (node.classification === 'Book') {
    return node.opening_name
      ? `Theory: ${node.opening_eco ? `${node.opening_eco} ` : ''}${node.opening_name}.`
      : 'Standard opening theory.'
  }
  if (node.classification === 'Best' || node.classification === 'Brilliant' || node.classification === 'Great') {
    return node.pv_san.length > 0
      ? `Top engine choice. Engine follow-up: ${node.pv_san.slice(0, 4).join(' ')}`
      : 'Top engine move in this position.'
  }
  if (node.classification === 'Excellent' || node.classification === 'Good') {
    return node.best_move_san && node.best_move_san !== node.san
      ? `Solid move (${node.win_loss.toFixed(1)}% win chance drop). ${node.best_move_san} was slightly stronger.`
      : 'Solid continuation maintaining the balance.'
  }
  const bestHint = node.best_move_san ? ` Best was ${node.best_move_san}.` : ''
  return `This move dropped ${node.win_loss.toFixed(1)}% winning chances.${bestHint}`
}

export function CoachBox({
  activeNode,
  isRoot,
  gameOpeningName,
  gameOpeningEco,
  explainData,
  explainStepIndex,
  isExplaining,
  explainError,
  hasNextMove,
  activeReviewEnabled,
  activeReviewChallenge,
  activeReviewFeedback,
  onToggleActiveReview,
  onActiveReviewHint,
  onActiveReviewReveal,
  onClickExplain,
  onClickExplainOpeningIdea,
  onExitExplain,
  onExplainStepChange,
  onClickBest,
  onClickNext,
}: CoachBoxProps) {
  const clsMeta = activeNode.classification
    ? CLASSIFICATION_META[activeNode.classification]
    : null
  const evalLabel = formatEvalShort(activeNode.eval_cp, activeNode.eval_mate)

  // Explain Mode View
  if (explainData) {
    const totalSteps = explainData.steps.length
    const activeStep =
      explainStepIndex > 0 ? explainData.steps[explainStepIndex - 1] : null

    return (
      <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#4e7357]/45 rounded-xl p-3 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#4e7357]/15 border border-[#4e7357]/35 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#4e7357] dark:text-[#86b48a]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#3f5e47] dark:text-[#86b48a]">
                  Coach Explain Mode
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#efebe4] dark:bg-[#262320] text-[#6d655d] dark:text-[#9c948b] font-mono">
                  {explainData.cached
                    ? 'cached'
                    : explainData.fallback_used
                      ? 'Stockfish Coach'
                      : explainData.model}
                </span>
              </div>
              <div className="text-[11px] text-[#6d655d] dark:text-[#9c948b] truncate tabular-nums">
                {explainData.line_label} · Eval {explainData.eval_before_text} → {explainData.eval_after_text}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitExplain}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-xs font-medium transition cursor-pointer shrink-0"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Got it!
          </button>
        </div>

        {explainData.fallback_used && explainData.fallback_reason && (
          <div className="text-[11px] text-[#7f5c39] dark:text-[#c49c73] bg-[#a67c52]/10 border border-[#a67c52]/25 rounded-lg px-2.5 py-1.5">
            {explainData.fallback_reason}
          </div>
        )}

        <div className="text-xs sm:text-[13px] leading-relaxed text-[#231f1c] dark:text-[#ebe6df] bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg p-3 whitespace-pre-line">
          {explainData.explanation}
        </div>

        {/* Refutation / Engine Line Stepper */}
        {totalSteps > 0 && (
          <div className="bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#6d655d] dark:text-[#9c948b] tabular-nums">
                {explainData.line_label}:{' '}
                <span className="text-[#231f1c] dark:text-[#ebe6df] font-mono">
                  {activeStep
                    ? `Step ${explainStepIndex}/${totalSteps} (${activeStep.move_number}${
                        activeStep.turn === 'w' ? '.' : '...'
                      }${activeStep.san})`
                    : `Start (0/${totalSteps})`}
                </span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onExplainStepChange(Math.max(0, explainStepIndex - 1))}
                  disabled={explainStepIndex <= 0}
                  className="p-1.5 rounded-md bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] text-[#231f1c] dark:text-[#d8d2ca] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
                  title="Previous refutation move"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onExplainStepChange(Math.min(totalSteps, explainStepIndex + 1))
                  }
                  disabled={explainStepIndex >= totalSteps}
                  className="p-1.5 rounded-md bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] text-[#231f1c] dark:text-[#d8d2ca] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
                  title="Next refutation move"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 tabular-nums">
              {explainData.steps.map((st, idx) => {
                const stepNum = idx + 1
                const isSelected = stepNum === explainStepIndex
                return (
                  <button
                    key={`${st.ply_offset}-${st.uci}`}
                    type="button"
                    onClick={() => onExplainStepChange(stepNum)}
                    className={`px-1.5 py-0.5 rounded text-xs font-mono transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#4e7357] text-[#f4f6f4] font-semibold'
                        : 'bg-[#efebe4] dark:bg-[#262320] text-[#231f1c] dark:text-[#d8d2ca] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28]'
                    }`}
                  >
                    {st.turn === 'w' || idx === 0
                      ? `${st.move_number}${st.turn === 'w' ? '.' : '...'}`
                      : ''}
                    {st.san}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Normal Coach Mode (with Active Review support)
  return (
    <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-3 space-y-2 shrink-0">
      {/* Active Review toggle bar */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
          Coach
        </span>
        <button
          type="button"
          onClick={onToggleActiveReview}
          title="Active Review hides eval and best move on mistakes/blunders until you find a better move"
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border transition cursor-pointer ${
            activeReviewEnabled
              ? 'bg-[#4e7357] border-[#4e7357] text-[#f4f6f4]'
              : 'bg-[#efebe4] dark:bg-[#262320] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
          }`}
        >
          <Target className="w-3 h-3" />
          Active Review {activeReviewEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      {activeReviewChallenge ? (
        <>
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              {clsMeta && (
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${clsMeta.badgeBg} ${clsMeta.badgeText}`}
                >
                  {clsMeta.symbol}
                </div>
              )}
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#231f1c] dark:text-[#ebe6df] leading-snug">
                  {activeNode.move_number}
                  {activeNode.mover_color === 'w' ? '.' : '...'} {activeNode.san} was a{' '}
                  {activeNode.classification}
                </h2>
                <p className="text-xs text-[#6d655d] dark:text-[#9c948b] mt-0.5 leading-relaxed">
                  Eval &amp; best move hidden. Drag a stronger move for{' '}
                  {activeNode.mover_color === 'w' ? 'White' : 'Black'} on the board!
                </p>
              </div>
            </div>
            <div className="px-2 py-1 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs font-mono text-[#9c948b] shrink-0">
              <EyeOff className="w-3.5 h-3.5" />
            </div>
          </div>

          {activeReviewFeedback && (
            <div
              className={`text-xs rounded-lg px-3 py-2 border ${
                activeReviewFeedback.kind === 'success'
                  ? 'bg-[#4e7357]/12 border-[#4e7357]/35 text-[#3f5e47] dark:text-[#86b48a]'
                  : activeReviewFeedback.kind === 'retry'
                    ? 'bg-[#c27d4a]/12 border-[#c27d4a]/35 text-[#91562b] dark:text-[#d29364]'
                    : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca]'
              }`}
            >
              {activeReviewFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onActiveReviewHint}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] font-medium text-xs transition cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#c4a35a]" />
              Hint
            </button>

            <button
              type="button"
              onClick={onActiveReviewReveal}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] font-medium text-xs transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Reveal
            </button>

            <button
              type="button"
              onClick={onClickNext}
              disabled={!hasNextMove}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] font-medium text-xs transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              {clsMeta ? (
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${clsMeta.badgeBg} ${clsMeta.badgeText}`}
                >
                  {clsMeta.symbol}
                </div>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-[#efebe4] dark:bg-[#262320] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] flex items-center justify-center text-sm font-bold text-[#231f1c] dark:text-[#ebe6df] shrink-0">
                  ♞
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    className={`text-sm font-semibold leading-snug tabular-nums ${
                      clsMeta ? clsMeta.textColor : 'text-[#231f1c] dark:text-[#ebe6df]'
                    }`}
                  >
                    {getCoachHeadline(activeNode, isRoot)}
                  </h2>
                  {activeNode.is_first_out_of_book && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#6688a8]/15 text-[#476887] dark:text-[#88a8c7] border border-[#6688a8]/30">
                      <BookOpen className="w-2.5 h-2.5" />
                      First Out of Book
                    </span>
                  )}
                  {!activeNode.is_mainline && !isRoot && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#a67c52]/15 text-[#7f5c39] dark:text-[#c49c73] border border-[#a67c52]/30">
                      <GitBranch className="w-2.5 h-2.5" />
                      Branch
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#6d655d] dark:text-[#9c948b] mt-0.5 leading-relaxed tabular-nums">
                  {getCoachSummaryLine(activeNode, isRoot)}
                </p>
              </div>
            </div>

            <div className="px-2.5 py-1 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs font-mono font-semibold text-[#231f1c] dark:text-[#ebe6df] shrink-0 tabular-nums">
              {evalLabel}
            </div>
          </div>

          {activeReviewFeedback?.kind === 'success' && (
            <div className="text-xs rounded-lg px-3 py-1.5 bg-[#4e7357]/12 border border-[#4e7357]/35 text-[#3f5e47] dark:text-[#86b48a]">
              {activeReviewFeedback.text}
            </div>
          )}

          {!isRoot && activeNode.short_explanation && (
            <div className="text-xs leading-relaxed text-[#231f1c] dark:text-[#d8d2ca] bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg px-3 py-2">
              {activeNode.short_explanation}
            </div>
          )}

          {!isRoot &&
            activeNode.classification === 'Book' &&
            (() => {
              const matched = findOpeningTheory(
                activeNode.opening_eco || gameOpeningEco,
                activeNode.opening_name || gameOpeningName
              )
              if (!matched?.theory?.idea) return null
              return (
                <div className="text-xs leading-relaxed bg-[#a67c52]/10 border border-[#a67c52]/30 rounded-lg px-3 py-2 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#7f5c39] dark:text-[#c49c73]">
                    <BookOpen className="w-3 h-3 shrink-0" />
                    <span>
                      {matched.eco} · {matched.name} Plan
                    </span>
                  </div>
                  <p className="text-[#231f1c] dark:text-[#d8d2ca]">{matched.theory.idea}</p>
                </div>
              )
            })()}

          {!isRoot && activeNode.is_first_out_of_book && onClickExplainOpeningIdea && (
            <button
              type="button"
              onClick={onClickExplainOpeningIdea}
              disabled={isExplaining}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6688a8]/12 hover:bg-[#6688a8]/20 border border-[#6688a8]/30 text-[#476887] dark:text-[#88a8c7] font-medium text-xs transition disabled:opacity-45 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Explain Opening Idea (Out-of-Book Plan)
            </button>
          )}

          {explainError && (
            <div className="text-xs text-[#904141] dark:text-[#cf7c7c] bg-[#b85c5c]/10 border border-[#b85c5c]/30 rounded-lg px-2.5 py-2">
              {explainError}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onClickExplain}
              disabled={isRoot || isExplaining}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] font-medium text-xs transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              {isExplaining ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {isExplaining ? 'Explaining…' : 'Explain'}
            </button>

            <button
              type="button"
              onClick={onClickBest}
              disabled={!activeNode.best_move_uci}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] font-medium text-xs transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#4e7357] dark:text-[#6a996e]" />
              Best
            </button>

            <button
              type="button"
              onClick={onClickNext}
              disabled={!hasNextMove}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] font-medium text-xs transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  )
}
