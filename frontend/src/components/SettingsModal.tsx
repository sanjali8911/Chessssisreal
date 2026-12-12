import { useEffect, useState } from 'react'
import { CheckCircle2, Eye, EyeOff, KeyRound, Palette, Trash2, X, AlertTriangle, Globe } from 'lucide-react'
import type { AppSettings, BoardTheme, HealthResponse, PieceTheme } from '../types/chess'

interface SettingsModalProps {
  isOpen: boolean
  settings: AppSettings
  health: HealthResponse | null
  cachedExplainCount: number
  onClose: () => void
  onSave: (next: AppSettings) => void
  onClearExplainCache: () => void
}

const BOARD_OPTIONS: Array<{ value: BoardTheme; label: string }> = [
  { value: 'wood3', label: 'Warm Walnut (wood3)' },
  { value: 'wood', label: 'Classic Wood (wood)' },
  { value: 'wood2', label: 'Light Oak (wood2)' },
  { value: 'wood4', label: 'Espresso Wood (wood4)' },
  { value: 'walnut', label: 'Walnut Vector' },
  { value: 'custom', label: 'Custom (/custom-theme)' },
]

const PIECE_OPTIONS: Array<{ value: PieceTheme; label: string }> = [
  { value: 'staunty', label: 'Staunty (Classic)' },
  { value: 'wood-staunton', label: 'Carved Wood Staunton' },
  { value: 'maestro', label: 'Maestro' },
  { value: 'cburnett', label: 'CBurnett' },
  { value: 'merida', label: 'Merida' },
  { value: 'custom', label: 'Custom (/custom-theme)' },
]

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
  const [lichessToken, setLichessToken] = useState(settings.lichessToken)
  const [depth, setDepth] = useState(settings.engineDepth)
  const [showBestArrow, setShowBestArrow] = useState(settings.showBestArrow)
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(settings.boardTheme)
  const [pieceTheme, setPieceTheme] = useState<PieceTheme>(settings.pieceTheme)
  const [pieceWoodTint, setPieceWoodTint] = useState<boolean>(settings.pieceWoodTint)
  const [revealKey, setRevealKey] = useState(false)
  const [revealLichess, setRevealLichess] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setApiKey(settings.geminiApiKey)
      setLichessToken(settings.lichessToken)
      setDepth(settings.engineDepth)
      setShowBestArrow(settings.showBestArrow)
      setBoardTheme(settings.boardTheme)
      setPieceTheme(settings.pieceTheme)
      setPieceWoodTint(settings.pieceWoodTint)
    }
  }, [isOpen, settings])

  if (!isOpen) return null

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      geminiApiKey: apiKey.trim(),
      lichessToken: lichessToken.trim(),
      engineDepth: depth,
      showBestArrow,
      boardTheme,
      pieceTheme,
      pieceWoodTint,
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSave}
        className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.1)] rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] shrink-0">
          <h2 className="text-base font-semibold text-[#231f1c] dark:text-[#ebe6df]">
            Review, Theme &amp; Engine Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df] hover:bg-[#efebe4] dark:hover:bg-[#262320] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Stockfish status */}
          <div className="p-3 rounded-xl bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#231f1c] dark:text-[#ebe6df]">Stockfish Engine</span>
              {health?.stockfish_ready ? (
                <span className="inline-flex items-center gap-1 text-[#4e7357] dark:text-[#6a996e] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#b85c5c] font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" /> Not Ready
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-[#6d655d] dark:text-[#9c948b] break-all">
              {health?.stockfish_path || 'Checking backend…'}
            </div>
            {health?.stockfish_error && (
              <div className="text-[11px] text-[#b85c5c]">{health.stockfish_error}</div>
            )}
          </div>

          {/* Board & Piece Theme */}
          <div className="p-3.5 rounded-xl bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#231f1c] dark:text-[#ebe6df]">
              <Palette className="w-3.5 h-3.5 text-[#4e7357] dark:text-[#6a996e]" />
              Board &amp; Piece Theme
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#6d655d] dark:text-[#9c948b]">
                  Board Texture
                </label>
                <select
                  value={boardTheme}
                  onChange={(e) => setBoardTheme(e.target.value as BoardTheme)}
                  className="w-full rounded-lg bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] px-2.5 py-2 text-xs text-[#231f1c] dark:text-[#ebe6df] focus:outline-none focus:border-[#4e7357]"
                >
                  {BOARD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#6d655d] dark:text-[#9c948b]">
                  Piece Set
                </label>
                <select
                  value={pieceTheme}
                  onChange={(e) => setPieceTheme(e.target.value as PieceTheme)}
                  className="w-full rounded-lg bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] px-2.5 py-2 text-xs text-[#231f1c] dark:text-[#ebe6df] focus:outline-none focus:border-[#4e7357]"
                >
                  {PIECE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="text-xs text-[#231f1c] dark:text-[#d8d2ca]">
                Warm wood piece shadow &amp; tint
              </span>
              <input
                type="checkbox"
                checked={pieceWoodTint}
                onChange={(e) => setPieceWoodTint(e.target.checked)}
                className="w-4 h-4 accent-[#4e7357] cursor-pointer"
              />
            </label>
            <p className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
              For Custom theme, drop <code className="font-mono">board.png</code> and{' '}
              <code className="font-mono">wK.svg</code>/<code className="font-mono">wK.png</code> files into{' '}
              <code className="font-mono">frontend/public/custom-theme/</code>.
            </p>
          </div>

          {/* Gemini API Key */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#231f1c] dark:text-[#ebe6df] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#a67c52]" />
                Gemini API Key ({health?.gemini_model || 'gemini-3.6-flash'})
              </label>
              {health?.gemini_configured_in_env && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#4e7357]/15 text-[#4e7357] dark:text-[#86b48a] border border-[#4e7357]/30">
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
                className="w-full rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] pl-3 pr-9 py-2 text-xs font-mono text-[#231f1c] dark:text-[#ebe6df] placeholder:text-[#8c8379] dark:placeholder:text-[#7c746c] focus:outline-none focus:border-[#4e7357]"
              />
              <button
                type="button"
                onClick={() => setRevealKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c8379] hover:text-[#231f1c] dark:hover:text-[#ebe6df] cursor-pointer"
              >
                {revealKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Optional Lichess Personal Token */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#231f1c] dark:text-[#ebe6df] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#6688a8]" />
                Lichess Token (Club Explorer 1200–1600)
              </label>
              {health?.lichess_token_configured && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#6688a8]/15 text-[#476887] dark:text-[#88a8c7] border border-[#6688a8]/30">
                  .env token active
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type={revealLichess ? 'text' : 'password'}
                value={lichessToken}
                onChange={(e) => setLichessToken(e.target.value)}
                placeholder="Optional lip_... token (Masters explorer needs no token)"
                className="w-full rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] pl-3 pr-9 py-2 text-xs font-mono text-[#231f1c] dark:text-[#ebe6df] placeholder:text-[#8c8379] dark:placeholder:text-[#7c746c] focus:outline-none focus:border-[#4e7357]"
              />
              <button
                type="button"
                onClick={() => setRevealLichess((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c8379] hover:text-[#231f1c] dark:hover:text-[#ebe6df] cursor-pointer"
              >
                {revealLichess ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Engine Depth */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-[#231f1c] dark:text-[#ebe6df]">Stockfish Review Depth</span>
              <span className="font-mono font-semibold text-[#4e7357] dark:text-[#86b48a]">Depth {depth}</span>
            </div>
            <input
              type="range"
              min={10}
              max={22}
              step={1}
              value={depth}
              onChange={(e) => setDepth(Number(e.target.value))}
              className="w-full accent-[#4e7357] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#6d655d] dark:text-[#9c948b] tabular-nums">
              <span>10 (Instant)</span>
              <span>16 (Balanced Default)</span>
              <span>22 (Deep)</span>
            </div>
          </div>

          {/* Best Arrow toggle */}
          <label className="flex items-center justify-between p-3 rounded-xl bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-[#231f1c] dark:text-[#ebe6df]">
                Show Best Move Arrow
              </div>
              <div className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
                Display Stockfish&apos;s best move arrow on the board
              </div>
            </div>
            <input
              type="checkbox"
              checked={showBestArrow}
              onChange={(e) => setShowBestArrow(e.target.checked)}
              className="w-4 h-4 accent-[#4e7357] cursor-pointer"
            />
          </label>

          {/* Clear Explain cache */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[#6d655d] dark:text-[#9c948b] tabular-nums">
              Cached explanations: <strong className="text-[#231f1c] dark:text-[#ebe6df]">{cachedExplainCount}</strong>
            </span>
            <button
              type="button"
              onClick={onClearExplainCache}
              disabled={cachedExplainCount === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] text-xs text-[#231f1c] dark:text-[#d8d2ca] disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Cache
            </button>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] flex justify-end gap-2 bg-[#f5f2ed] dark:bg-[#141312] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[#6d655d] dark:text-[#d8d2ca] hover:bg-[#efebe4] dark:hover:bg-[#262320] transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-xs font-medium bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] transition cursor-pointer"
          >
            Save Settings
          </button>
        </div>
      </form>
    </div>
  )
}
