import { useState } from 'react'
import { CheckCircle2, Eye, EyeOff, KeyRound, Trash2, X, AlertTriangle } from 'lucide-react'
import type { AppSettings, HealthResponse } from '../types/chess'

interface SettingsModalProps {
  isOpen: boolean
  settings: AppSettings
  health: HealthResponse | null
  cachedExplainCount: number
  onClose: () => void
  onSave: (next: AppSettings) => void
  onClearExplainCache: () => void
}

export function SettingsModal({
  isOpen,
  settings,
  health,
  cachedExplainCount,
  onClose,
  onSave,
  onClearExplainCache,
}: SettingsModalProps) {
  const [apiKey, setApiKey] = useState(settings.geminiApiKey)
  const [depth, setDepth] = useState(settings.engineDepth)
  const [showBestArrow, setShowBestArrow] = useState(settings.showBestArrow)
  const [revealKey, setRevealKey] = useState(false)

  if (!isOpen) return null

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      geminiApiKey: apiKey.trim(),
      engineDepth: depth,
      showBestArrow,
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSave}
        className="bg-[#211d19] border border-stone-700/80 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-800">
          <h2 className="text-base font-bold text-stone-100">Review & Engine Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Stockfish status */}
          <div className="p-3 rounded-xl bg-[#181512] border border-stone-800 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-300">Stockfish Engine</span>
              {health?.stockfish_ready ? (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" /> Not Ready
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-stone-500 break-all">
              {health?.stockfish_path || 'Checking backend…'}
            </div>
            {health?.stockfish_error && (
              <div className="text-[11px] text-rose-400">{health.stockfish_error}</div>
            )}
          </div>

          {/* Gemini API Key */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-200 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                Gemini API Key ({health?.gemini_model || 'gemini-3.6-flash'})
              </label>
              {health?.gemini_configured_in_env && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  .env key active
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type={revealKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  health?.gemini_configured_in_env
                    ? 'Optional override or backup key(s), comma-separated'
                    : 'Paste Gemini API key(s), comma-separated (X-Gemini-Api-Key)'
                }
                className="w-full rounded-xl bg-[#161310] border border-stone-700/80 pl-3 pr-9 py-2 text-xs font-mono text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/70"
              />
              <button
                type="button"
                onClick={() => setRevealKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200 cursor-pointer"
              >
                {revealKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-[11px] text-stone-500">
              Stored locally in your browser and only called when you click Explain.
            </p>
          </div>

          {/* Engine Depth */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-200">Stockfish Review Depth</span>
              <span className="font-mono font-bold text-amber-300">Depth {depth}</span>
            </div>
            <input
              type="range"
              min={10}
              max={22}
              step={1}
              value={depth}
              onChange={(e) => setDepth(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-stone-500">
              <span>10 (Instant)</span>
              <span>16 (Balanced Default)</span>
              <span>22 (Deep)</span>
            </div>
          </div>

          {/* Best Arrow toggle */}
          <label className="flex items-center justify-between p-3 rounded-xl bg-[#181512] border border-stone-800 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-stone-200">
                Show Best Move Arrow
              </div>
              <div className="text-[11px] text-stone-500">
                Display Stockfish&apos;s best move arrow on the board
              </div>
            </div>
            <input
              type="checkbox"
              checked={showBestArrow}
              onChange={(e) => setShowBestArrow(e.target.checked)}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
          </label>

          {/* Clear Explain cache */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-stone-400">
              Cached explanations: <strong className="text-stone-200">{cachedExplainCount}</strong>
            </span>
            <button
              type="button"
              onClick={onClearExplainCache}
              disabled={cachedExplainCount === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-300 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Cache
            </button>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-stone-800 flex justify-end gap-2 bg-[#1a1714]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-stone-300 hover:bg-stone-800 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 transition cursor-pointer"
          >
            Save Settings
          </button>
        </div>
      </form>
    </div>
  )
}
