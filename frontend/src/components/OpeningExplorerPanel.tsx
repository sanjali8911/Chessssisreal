import { useEffect, useState } from 'react'
import { Compass, KeyRound, Loader2, RefreshCw, Trophy, Users } from 'lucide-react'
import { fetchOpeningExplorer } from '../api/client'
import type { ExplorerResponse } from '../types/chess'

interface OpeningExplorerPanelProps {
  fen: string
  lichessToken: string
  hasEnvLichessToken: boolean
  disabled?: boolean
  onPlayMove: (uci: string) => void
  onOpenSettings: () => void
}

function formatGameCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

export function OpeningExplorerPanel({
  fen,
  lichessToken,
  hasEnvLichessToken,
  disabled,
  onPlayMove,
  onOpenSettings,
}: OpeningExplorerPanelProps) {
  const hasAnyToken = Boolean(lichessToken.trim() || hasEnvLichessToken)
  const [db, setDb] = useState<'masters' | 'lichess'>(hasAnyToken ? 'lichess' : 'masters')
  const [data, setData] = useState<ExplorerResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true)
      setError(null)
      fetchOpeningExplorer(fen, db, lichessToken, controller.signal)
        .then((res) => {
          setData(res)
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return
          setError(err instanceof Error ? err.message : 'Failed to load opening explorer.')
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false)
          }
        })
    }, 260)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [fen, db, lichessToken, refreshTick])

  return (
    <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl flex flex-col min-h-0 flex-1 overflow-hidden">
      {/* Header & DB Switcher */}
      <div className="px-3 py-2 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
            <Compass className="w-3.5 h-3.5 text-[#4e7357] dark:text-[#6a996e]" />
            Opening Explorer
          </div>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            title="Refresh explorer"
            className="p-1 rounded-md hover:bg-[#efebe4] dark:hover:bg-[#262320] text-[#6d655d] dark:text-[#9c948b] cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
          <button
            type="button"
            onClick={() => setDb('lichess')}
            className={`flex items-center justify-center gap-1.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
              db === 'lichess'
                ? 'bg-[#4e7357] text-[#f4f6f4]'
                : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
            }`}
          >
            <Users className="w-3 h-3" />
            Club (1200–1600)
          </button>
          <button
            type="button"
            onClick={() => setDb('masters')}
            className={`flex items-center justify-center gap-1.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
              db === 'masters'
                ? 'bg-[#4e7357] text-[#f4f6f4]'
                : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
            }`}
          >
            <Trophy className="w-3 h-3" />
            Masters
          </button>
        </div>

        {data?.opening?.name && (
          <div className="text-[11px] text-[#231f1c] dark:text-[#d8d2ca] truncate">
            <span className="font-mono font-semibold text-[#7f5c39] dark:text-[#c49c73] mr-1.5">
              {data.opening.eco}
            </span>
            {data.opening.name}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="overflow-y-auto p-2.5 space-y-1.5 flex-1 min-h-[150px]">
        {loading && !data && (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#6d655d] dark:text-[#9c948b]">
            <Loader2 className="w-4 h-4 animate-spin text-[#4e7357]" />
            Querying Lichess Explorer…
          </div>
        )}

        {error && (
          <div className="text-xs text-[#904141] dark:text-[#cf7c7c] bg-[#b85c5c]/10 border border-[#b85c5c]/30 rounded-lg p-2.5">
            {error}
          </div>
        )}

        {data?.requires_token && (
          <div className="rounded-lg bg-[#a67c52]/10 border border-[#a67c52]/30 p-3 space-y-2 text-xs text-[#231f1c] dark:text-[#d8d2ca]">
            <p className="leading-relaxed">{data.notice}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDb('masters')}
                className="px-2.5 py-1 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] font-medium text-[11px] cursor-pointer"
              >
                Use Masters DB (Free)
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] text-[#231f1c] dark:text-[#d8d2ca] font-medium text-[11px] cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                Add Lichess Token
              </button>
            </div>
          </div>
        )}

        {!loading && data && !data.requires_token && data.moves.length === 0 && !error && (
          <div className="text-xs text-[#6d655d] dark:text-[#9c948b] text-center py-8">
            No explorer games found for this position in{' '}
            {db === 'masters' ? 'Masters' : 'Club (1200–1600)'}.
          </div>
        )}

        {data && !data.requires_token && data.moves.length > 0 && (
          <div className="space-y-1.5">
            {data.moves.map((mv) => {
              const tot = Math.max(1, mv.total)
              const wPct = Math.round((mv.white / tot) * 100)
              const dPct = Math.round((mv.draws / tot) * 100)
              const bPct = Math.max(0, 100 - wPct - dPct)

              return (
                <button
                  key={mv.uci}
                  type="button"
                  disabled={disabled}
                  onClick={() => onPlayMove(mv.uci)}
                  title={
                    mv.opening?.name
                      ? `Play ${mv.san} (${mv.opening.eco ? `${mv.opening.eco} ` : ''}${mv.opening.name})`
                      : `Play ${mv.san} on the board`
                  }
                  className="w-full text-left p-2 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] hover:bg-[#efebe4] dark:hover:bg-[#262320] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] hover:border-[#4e7357]/55 transition cursor-pointer disabled:opacity-45"
                >
                  <div className="flex items-center justify-between gap-2 mb-1 tabular-nums">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-semibold text-xs text-[#231f1c] dark:text-[#ebe6df]">
                        {mv.san}
                      </span>
                      {mv.average_rating && (
                        <span className="text-[10px] font-mono text-[#8c8379] dark:text-[#9c948b]">
                          avg {mv.average_rating}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-[#6d655d] dark:text-[#9c948b] shrink-0">
                      {formatGameCount(mv.total)} games
                    </span>
                  </div>

                  {/* W / D / B Win-rate bar */}
                  <div className="h-3 w-full rounded overflow-hidden flex text-[9px] font-semibold leading-none tabular-nums border border-[#d6cfc4] dark:border-[rgba(255,248,240,0.1)]">
                    {wPct > 0 && (
                      <div
                        style={{ width: `${wPct}%` }}
                        className="bg-[#ebe6df] text-[#231f1c] flex items-center justify-center overflow-hidden"
                      >
                        {wPct >= 14 ? `${wPct}%` : ''}
                      </div>
                    )}
                    {dPct > 0 && (
                      <div
                        style={{ width: `${dPct}%` }}
                        className="bg-[#9c948b] text-[#141312] flex items-center justify-center overflow-hidden"
                      >
                        {dPct >= 14 ? `${dPct}%` : ''}
                      </div>
                    )}
                    {bPct > 0 && (
                      <div
                        style={{ width: `${bPct}%` }}
                        className="bg-[#2c2824] text-[#ebe6df] flex items-center justify-center overflow-hidden"
                      >
                        {bPct >= 14 ? `${bPct}%` : ''}
                      </div>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
