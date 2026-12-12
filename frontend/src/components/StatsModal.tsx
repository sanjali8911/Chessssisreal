import { useMemo } from 'react'
import { BarChart3, X } from 'lucide-react'
import { ENDGAME_LESSONS } from '../data/endgames'
import type { ProgressData } from '../types/chess'

interface StatsModalProps {
  isOpen: boolean
  progress: ProgressData
  onClose: () => void
}

function avgOrNull(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && !Number.isNaN(v))
  if (valid.length === 0) return null
  return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1))
}

export function StatsModal({ isOpen, progress, onClose }: StatsModalProps) {
  const stats = useMemo(() => {
    const games = progress.gameHistory
    const openingAvg = avgOrNull(games.map((g) => g.openingAccuracy))
    const middlegameAvg = avgOrNull(games.map((g) => g.middlegameAccuracy))
    const endgameAvg = avgOrNull(games.map((g) => g.endgameAccuracy))
    const overallAvg = avgOrNull(games.map((g) => g.overallAccuracy))

    const byOpening = new Map<
      string,
      { opening: string; eco: string | null; count: number; accSum: number }
    >()
    for (const g of games) {
      const label = g.opening || 'Unclassified Opening'
      const prev = byOpening.get(label)
      if (prev) {
        prev.count += 1
        prev.accSum += g.overallAccuracy
      } else {
        byOpening.set(label, {
          opening: label,
          eco: g.eco || null,
          count: 1,
          accSum: g.overallAccuracy,
        })
      }
    }

    const openingRows = Array.from(byOpening.values())
      .map((row) => ({
        ...row,
        avgAccuracy: Number((row.accSum / row.count).toFixed(1)),
      }))
      .sort((a, b) => a.avgAccuracy - b.avgAccuracy)

    const weakestOpening = openingRows.length > 0 ? openingRows[0].opening : null
    const masteredBlunders = progress.blunderPuzzles.filter((b) => b.solvedCount >= 2).length
    const completedEndgames = ENDGAME_LESSONS.filter(
      (l) => progress.endgameProgress[l.id]?.completed
    ).length

    return {
      totalGames: games.length,
      overallAvg,
      openingAvg,
      middlegameAvg,
      endgameAvg,
      openingRows,
      weakestOpening,
      masteredBlunders,
      totalBlunders: progress.blunderPuzzles.length,
      solvedTactics: progress.solvedTacticIds.length,
      completedEndgames,
    }
  }, [progress])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.1)] rounded-xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] shrink-0">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#4e7357] dark:text-[#6a996e]" />
            <h2 className="text-base font-semibold text-[#231f1c] dark:text-[#ebe6df]">
              Improvement &amp; Accuracy Stats
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df] hover:bg-[#efebe4] dark:hover:bg-[#262320] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* Phase Accuracy Grid */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
                Accuracy by Game Phase
              </h3>
              <span className="text-xs text-[#6d655d] dark:text-[#9c948b] tabular-nums">
                {stats.totalGames} {stats.totalGames === 1 ? 'game' : 'games'} reviewed
                {stats.overallAvg !== null ? ` · Overall ${stats.overallAvg.toFixed(1)}%` : ''}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
              {[
                { label: 'Opening (1–10)', val: stats.openingAvg },
                { label: 'Middlegame (11–30)', val: stats.middlegameAvg },
                { label: 'Endgame (31+)', val: stats.endgameAvg },
              ].map((phase) => (
                <div
                  key={phase.label}
                  className="p-3 rounded-xl bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]"
                >
                  <div className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
                    {phase.label}
                  </div>
                  <div className="text-lg font-semibold font-mono text-[#231f1c] dark:text-[#ebe6df] mt-0.5">
                    {phase.val !== null ? `${phase.val.toFixed(1)}%` : '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Training Progress */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
            <div className="p-3 rounded-xl bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
              <div className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
                Blunder Mastery
              </div>
              <div className="text-base font-semibold font-mono text-[#4e7357] dark:text-[#86b48a] mt-0.5">
                {stats.masteredBlunders} / {stats.totalBlunders}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
              <div className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
                Tactics Solved
              </div>
              <div className="text-base font-semibold font-mono text-[#231f1c] dark:text-[#ebe6df] mt-0.5">
                {stats.solvedTactics}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
              <div className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
                Endgames Completed
              </div>
              <div className="text-base font-semibold font-mono text-[#231f1c] dark:text-[#ebe6df] mt-0.5">
                {stats.completedEndgames} / {ENDGAME_LESSONS.length}
              </div>
            </div>
          </div>

          {/* Opening Performance Table */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
              Opening Performance
            </h3>
            {stats.openingRows.length === 0 ? (
              <div className="text-xs text-[#6d655d] dark:text-[#9c948b] bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-4 text-center">
                Review a PGN game to track opening and phase accuracy over time.
              </div>
            ) : (
              <div className="rounded-xl border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f5f2ed] dark:bg-[#141312] text-[#6d655d] dark:text-[#9c948b] border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Opening</th>
                      <th className="px-3 py-2 font-medium text-right">Games</th>
                      <th className="px-3 py-2 font-medium text-right">Avg Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5dfd6] dark:divide-[rgba(255,248,240,0.06)]">
                    {stats.openingRows.map((row) => {
                      const isWeakest =
                        stats.openingRows.length > 1 && row.opening === stats.weakestOpening
                      return (
                        <tr
                          key={row.opening}
                          className={
                            isWeakest
                              ? 'bg-[#b85c5c]/8'
                              : 'bg-[#ffffff] dark:bg-[#1c1a18]'
                          }
                        >
                          <td className="px-3 py-2 text-[#231f1c] dark:text-[#ebe6df]">
                            <div className="flex items-center gap-2 min-w-0">
                              {row.eco && (
                                <span className="font-mono text-[11px] text-[#7f5c39] dark:text-[#c49c73] shrink-0">
                                  {row.eco}
                                </span>
                              )}
                              <span className="truncate">{row.opening}</span>
                              {isWeakest && (
                                <span className="px-1.5 py-0.2 rounded bg-[#b85c5c]/15 text-[#904141] dark:text-[#cd7c7c] text-[10px] font-medium shrink-0">
                                  Weakest
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-[#6d655d] dark:text-[#9c948b]">
                            {row.count}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#231f1c] dark:text-[#ebe6df]">
                            {row.avgAccuracy.toFixed(1)}%
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
