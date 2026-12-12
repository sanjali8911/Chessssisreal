import { evalToBarPercent, formatEvalShort } from '../utils/chessHelpers'

interface EvalBarProps {
  evalCp: number | null
  evalMate: number | null
  orientation: 'white' | 'black'
  isAnalyzing?: boolean
}

export function EvalBar({ evalCp, evalMate, orientation, isAnalyzing }: EvalBarProps) {
  const whitePct = evalToBarPercent(evalCp, evalMate)
  const label = formatEvalShort(evalCp, evalMate)
  const whiteAhead =
    evalMate !== null ? evalMate > 0 : (evalCp ?? 0) >= 0

  // If orientation is white, White's fill is at the bottom (height = whitePct%).
  // If orientation is black, White's fill is at the top (height = whitePct%).
  return (
    <div
      className="relative w-7 shrink-0 rounded-lg overflow-hidden border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] bg-[#231f1c] select-none flex flex-col"
      title={`Evaluation: ${label}`}
    >
      {orientation === 'white' ? (
        <>
          <div
            className="w-full bg-[#24201c] transition-all duration-300 ease-out"
            style={{ height: `${100 - whitePct}%` }}
          />
          <div
            className="w-full bg-[#efeae2] transition-all duration-300 ease-out"
            style={{ height: `${whitePct}%` }}
          />
        </>
      ) : (
        <>
          <div
            className="w-full bg-[#efeae2] transition-all duration-300 ease-out"
            style={{ height: `${whitePct}%` }}
          />
          <div
            className="w-full bg-[#24201c] transition-all duration-300 ease-out"
            style={{ height: `${100 - whitePct}%` }}
          />
        </>
      )}

      {/* Eval score badge */}
      <span
        className={`absolute left-0 right-0 text-center text-[10px] font-semibold tabular-nums tracking-tight px-0.5 leading-none ${
          whiteAhead
            ? orientation === 'white'
              ? 'bottom-1.5 text-[#231f1c]'
              : 'top-1.5 text-[#231f1c]'
            : orientation === 'white'
              ? 'top-1.5 text-[#ebe6df]'
              : 'bottom-1.5 text-[#ebe6df]'
        }`}
      >
        {isAnalyzing ? '···' : label}
      </span>
    </div>
  )
}
