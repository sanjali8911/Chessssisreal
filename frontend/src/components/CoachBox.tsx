import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  GitBranch,
  Lightbulb,
  Loader2,
  Sparkles,
} from 'lucide-react'
import { CLASSIFICATION_META, type ExplainResponse, type MoveNode } from '../types/chess'
import { formatEvalShort } from '../utils/chessHelpers'

interface CoachBoxProps {
  activeNode: MoveNode
  isRoot: boolean
  explainData: ExplainResponse | null
  explainStepIndex: number
  isExplaining: boolean
  explainError: string | null
  hasNextMove: boolean
  onClickExplain: () => void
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
    return 'Step through the game with Next, or drag any piece on the board to explore a custom branch.'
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
  explainData,
  explainStepIndex,
  isExplaining,
  explainError,
  hasNextMove,
  onClickExplain,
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
      <div className="bg-[#201a15]/85 backdrop-blur-xs border border-amber-500/45 rounded-xl p-3.5 shadow-lg space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Coach Explain Mode
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 font-mono">
                  {explainData.cached
                    ? 'cached'
                    : explainData.fallback_used
                      ? 'Stockfish Coach'
                      : explainData.model}
                </span>
              </div>
              <div className="text-[11px] text-stone-400 truncate">
                {explainData.line_label} · Eval {explainData.eval_before_text} → {explainData.eval_after_text}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitExplain}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer shrink-0"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Got it!
          </button>
        </div>

        {/* Written Gemini / Coach explanation */}
        {explainData.fallback_used && explainData.fallback_reason && (
          <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-md px-2.5 py-1.5">
            {explainData.fallback_reason}
          </div>
        )}
        <div className="text-sm leading-relaxed text-stone-100 bg-stone-900/65 border border-stone-800 rounded-lg p-3">
          {explainData.explanation}
        </div>

        {/* Refutation / Engine Line Stepper */}
        {totalSteps > 0 && (
          <div className="bg-stone-900/80 border border-stone-800 rounded-lg p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-stone-300">
                {explainData.line_label}:{' '}
                <span className="text-amber-300 font-mono">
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
                  className="p-1.5 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-200 disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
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
                  className="p-1.5 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-200 disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
                  title="Next refutation move"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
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
                        ? 'bg-amber-500 text-stone-950 font-bold'
                        : 'bg-stone-800/90 text-stone-300 hover:bg-stone-700'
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

  // Normal Coach Mode
  return (
    <div className="bg-[#1e1814]/82 backdrop-blur-xs border border-stone-700/55 rounded-xl p-3.5 space-y-3 shrink-0 shadow-md">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          {clsMeta ? (
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black shrink-0 shadow ${clsMeta.badgeBg} ${clsMeta.badgeText}`}
            >
              {clsMeta.symbol}
            </div>
          ) : (
            <div className="w-8 h-8 rounded-lg bg-stone-800 border border-stone-700 flex items-center justify-center text-sm font-bold text-stone-300 shrink-0">
              ♞
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                className={`text-sm font-bold leading-snug ${
                  clsMeta ? clsMeta.textColor : 'text-stone-100'
                }`}
              >
                {getCoachHeadline(activeNode, isRoot)}
              </h2>
              {!activeNode.is_mainline && !isRoot && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <GitBranch className="w-2.5 h-2.5" />
                  Branch
                </span>
              )}
            </div>
            <p className="text-xs text-stone-300 mt-0.5 leading-relaxed">
              {getCoachSummaryLine(activeNode, isRoot)}
            </p>
          </div>
        </div>

        <div className="px-2.5 py-1 rounded-md bg-stone-900 border border-stone-700/90 text-xs font-mono font-bold text-stone-100 shrink-0">
          {evalLabel}
        </div>
      </div>

      {!isRoot && activeNode.short_explanation && (
        <div className="text-xs leading-relaxed text-stone-200 bg-stone-900/65 border border-stone-800/90 rounded-lg px-3 py-2">
          {activeNode.short_explanation}
        </div>
      )}

      {explainError && (
        <div className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-2.5 py-2">
          {explainError}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onClickExplain}
          disabled={isRoot || isExplaining}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer shadow-sm"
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
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 font-semibold text-xs transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          <Lightbulb className="w-3.5 h-3.5 text-emerald-400" />
          Best
        </button>

        <button
          type="button"
          onClick={onClickNext}
          disabled={!hasNextMove}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 font-semibold text-xs transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          Next
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
