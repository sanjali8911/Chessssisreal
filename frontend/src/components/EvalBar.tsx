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
      className="relative w-8 shrink-0 rounded-lg overflow-hidden border border-stone-700/80 bg-[#25211d] shadow-inner select-none flex flex-col"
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
        className={`absolute left-0 right-0 text-center text-[10px] font-bold tracking-tight px-0.5 leading-none ${
          whiteAhead
            ? orientation === 'white'
              ? 'bottom-1.5 text-stone-900'
              : 'top-1.5 text-stone-900'
            : orientation === 'white'
              ? 'top-1.5 text-stone-100'
              : 'bottom-1.5 text-stone-100'
        }`}
      >
        {isAnalyzing ? '···' : label}
      </span>
    </div>
  )
}
