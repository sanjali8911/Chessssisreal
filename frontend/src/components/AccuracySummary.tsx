import { useState } from 'react'
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react'
import { CLASSIFICATION_META, type Classification, type GameSummary, type OpeningInfo } from '../types/chess'

interface AccuracySummaryProps {
  summary: GameSummary
  opening: OpeningInfo | null
  depth: number
}

const DISPLAY_ORDER: Classification[] = [
  'Brilliant',
  'Great',
  'Best',
  'Inaccuracy',
  'Mistake',
  'Miss',
  'Blunder',
]

export function AccuracySummary({ summary, opening, depth }: AccuracySummaryProps) {
  const [showStats, setShowStats] = useState(false)

  const hasAnyStats = DISPLAY_ORDER.some(
    (cls) => (summary.white_counts[cls] || 0) > 0 || (summary.black_counts[cls] || 0) > 0
  )

  return (
    <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-2.5 space-y-1.5 shrink-0">
      {/* Row 1: Opening name + Depth pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <BookOpen className="w-3.5 h-3.5 text-[#a67c52] shrink-0" />
          <span className="text-xs font-medium text-[#231f1c] dark:text-[#ebe6df] truncate">
            {opening ? `${opening.eco} · ${opening.name}` : 'Custom Position / Unclassified'}
          </span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-[#6d655d] dark:text-[#9c948b] shrink-0 bg-[#f5f2ed] dark:bg-[#141312] px-2 py-0.5 rounded-md border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
          Depth {depth}
        </span>
      </div>

      {/* Row 2: Compact inline White/Black accuracy + Stats toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs tabular-nums">
            <span className="text-[#6d655d] dark:text-[#9c948b] font-medium">White</span>
            <span className="font-semibold text-[#231f1c] dark:text-[#ebe6df] font-mono">
              {summary.white_accuracy.toFixed(1)}%
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs tabular-nums">
            <span className="text-[#6d655d] dark:text-[#9c948b] font-medium">Black</span>
            <span className="font-semibold text-[#231f1c] dark:text-[#ebe6df] font-mono">
              {summary.black_accuracy.toFixed(1)}%
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowStats((v) => !v)}
          aria-expanded={showStats}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[11px] font-medium text-[#231f1c] dark:text-[#d8d2ca] transition shrink-0 cursor-pointer"
        >
          Stats
          {showStats ? (
            <ChevronUp className="w-3 h-3" />
          ) : (
            <ChevronDown className="w-3 h-3" />
          )}
        </button>
      </div>

      {/* Collapsible Classification Breakdown */}
      {showStats && (
        <div className="pt-1.5 border-t border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] flex flex-wrap items-center gap-1.5">
          {hasAnyStats ? (
            DISPLAY_ORDER.map((cls) => {
              const w = summary.white_counts[cls] || 0
              const b = summary.black_counts[cls] || 0
              if (w === 0 && b === 0) return null
              const meta = CLASSIFICATION_META[cls]
              return (
                <div
                  key={cls}
                  title={`${cls}: White ${w}, Black ${b}`}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[11px]"
                >
                  <span
                    className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                  >
                    {meta.symbol}
                  </span>
                  <span className="text-[#6d655d] dark:text-[#9c948b]">{cls}</span>
                  <span className="font-mono tabular-nums text-[#231f1c] dark:text-[#ebe6df] font-medium">
                    {w}/{b}
                  </span>
                </div>
              )
            })
          ) : (
            <span className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
              No classified moves yet.
            </span>
          )}
        </div>
      )}
    </div>
  )
}
