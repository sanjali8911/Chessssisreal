import { CLASSIFICATION_META, type Classification, type GameSummary, type OpeningInfo } from '../types/chess'
import { BookOpen } from 'lucide-react'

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
  return (
    <div className="bg-[#1e1814]/82 backdrop-blur-xs border border-stone-700/55 rounded-xl p-3 space-y-2.5 shadow-md">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs font-medium text-stone-200 truncate">
            {opening ? `${opening.eco} · ${opening.name}` : 'Custom Position / Unclassified Opening'}
          </span>
        </div>
        <span className="text-[11px] font-mono text-stone-400 shrink-0 bg-stone-900/70 px-2 py-0.5 rounded border border-stone-800">
          Depth {depth}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-stone-900/70 border border-stone-800/90">
          <span className="text-xs text-stone-400 font-medium">White Accuracy</span>
          <span className="text-sm font-bold text-stone-100 font-mono">
            {summary.white_accuracy.toFixed(1)}%
          </span>
        </div>
        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-stone-900/70 border border-stone-800/90">
          <span className="text-xs text-stone-400 font-medium">Black Accuracy</span>
          <span className="text-sm font-bold text-stone-100 font-mono">
            {summary.black_accuracy.toFixed(1)}%
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        {DISPLAY_ORDER.map((cls) => {
          const w = summary.white_counts[cls] || 0
          const b = summary.black_counts[cls] || 0
          if (w === 0 && b === 0) return null
          const meta = CLASSIFICATION_META[cls]
          return (
            <div
              key={cls}
              title={`${cls}: White ${w}, Black ${b}`}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-stone-900/80 border border-stone-800 text-[11px]"
            >
              <span
                className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-black ${meta.badgeBg} ${meta.badgeText}`}
              >
                {meta.symbol}
              </span>
              <span className="text-stone-400">{cls}</span>
              <span className="font-mono text-stone-200 font-semibold">
                {w}/{b}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
