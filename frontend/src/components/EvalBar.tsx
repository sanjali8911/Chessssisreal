import { evalToBarPercent, formatEvalShort } from '../utils/chessHelpers'

interface EvalBarProps {
  evalCp: number | null
  evalMate: number | null
  orientation: 'white' | 'black'
  isAnalyzing?: boolean
  hidden?: boolean
}

export function EvalBar({ evalCp, evalMate, orientation, isAnalyzing, hidden }: EvalBarProps) {
  const whitePct = hidden ? 50 : evalToBarPercent(evalCp, evalMate)
  const label = hidden ? '?' : formatEvalShort(evalCp, evalMate)
  const whiteAhead = hidden
    ? true
    : evalMate !== null
      ? evalMate > 0
      : (evalCp ?? 0) >= 0

  return (
    <div
      className="relative w-7 shrink-0 rounded-lg overflow-hidden border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] bg-[#231f1c] select-none flex flex-col"
      title={hidden ? 'Evaluation hidden (Active Review)' : `Evaluation: ${label}`}
    >
      {hidden ? (
        <div className="w-full h-full bg-[#2b2723] flex items-center justify-center">
          <span className="text-[11px] font-mono font-bold text-[#9c948b]">?</span>
        </div>
      ) : (
        <>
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
        </>
      )}
    </div>
  )
}
