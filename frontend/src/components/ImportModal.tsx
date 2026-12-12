import { useState } from 'react'
import { Chess } from 'chess.js'
import {
  FileText,
  Globe,
  Loader2,
  Search,
  Upload,
  X,
  Crosshair,
} from 'lucide-react'
import { fetchChessComGames } from '../api/client'
import type { ChessComGameSummary } from '../types/chess'

interface ImportModalProps {
  isOpen: boolean
  isAnalyzing: boolean
  onClose: () => void
  onLoadPgn: (pgn: string) => Promise<void>
  onLoadFen: (fen: string) => Promise<void>
}

const SAMPLE_OPERA_PGN = `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`

const SAMPLE_TACTIC_FEN =
  'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'

type TabKey = 'pgn' | 'fen' | 'chesscom'

export function ImportModal({
  isOpen,
  isAnalyzing,
  onClose,
  onLoadPgn,
  onLoadFen,
}: ImportModalProps) {
  const [tab, setTab] = useState<TabKey>('pgn')
  const [pgnText, setPgnText] = useState('')
  const [fenText, setFenText] = useState('')
  const [username, setUsername] = useState('')
  const [chessComGames, setChessComGames] = useState<ChessComGameSummary[]>([])
  const [searchingUser, setSearchingUser] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setPgnText(text)
    setError(null)
  }

  const submitPgn = async () => {
    if (!pgnText.trim()) {
      setError('Please paste or upload a PGN first.')
      return
    }
    setError(null)
    try {
      await onLoadPgn(pgnText.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze PGN.')
    }
  }

  const submitFen = async () => {
    const clean = fenText.trim()
    if (!clean) {
      setError('Please enter a FEN string.')
      return
    }
    try {
      new Chess(clean)
    } catch {
      setError('Invalid FEN string. Please double check piece placement and fields.')
      return
    }
    setError(null)
    try {
      await onLoadFen(clean)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze FEN.')
    }
  }

  const handleChessComSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim()) {
      setError('Enter a Chess.com username.')
      return
    }
    setError(null)
    setSearchingUser(true)
    try {
      const res = await fetchChessComGames(username.trim(), 25)
      setChessComGames(res.games)
      if (res.games.length === 0) {
        setError(`No recent standard chess games found for "${res.username}".`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch Chess.com games.')
    } finally {
      setSearchingUser(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#211d19] border border-stone-700/80 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-800">
          <h2 className="text-base font-bold text-stone-100">Load Game or Position</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isAnalyzing}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 p-2 bg-[#1a1714] border-b border-stone-800">
          <button
            type="button"
            onClick={() => {
              setTab('pgn')
              setError(null)
            }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === 'pgn'
                ? 'bg-amber-500 text-stone-950 shadow'
                : 'text-stone-300 hover:bg-stone-800/80'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Paste / Upload PGN
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('fen')
              setError(null)
            }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === 'fen'
                ? 'bg-amber-500 text-stone-950 shadow'
                : 'text-stone-300 hover:bg-stone-800/80'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Paste FEN
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('chesscom')
              setError(null)
            }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === 'chesscom'
                ? 'bg-amber-500 text-stone-950 shadow'
                : 'text-stone-300 hover:bg-stone-800/80'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Chess.com Import
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {tab === 'pgn' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-semibold text-stone-200 cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  Upload .pgn File
                  <input
                    type="file"
                    accept=".pgn,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setPgnText(SAMPLE_OPERA_PGN)
                    setError(null)
                  }}
                  className="text-xs text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                >
                  Load Morphy Opera Game (Sample)
                </button>
              </div>

              <textarea
                value={pgnText}
                onChange={(e) => setPgnText(e.target.value)}
                rows={9}
                placeholder="Paste PGN moves or full PGN headers here..."
                className="w-full rounded-xl bg-[#161310] border border-stone-700/80 p-3 text-xs font-mono text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/70"
              />

              <button
                type="button"
                onClick={submitPgn}
                disabled={isAnalyzing}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isAnalyzing && <Loader2 className="w-4 h-4 animate-spin" />}
                {isAnalyzing ? 'Running Stockfish Review…' : 'Analyze Game'}
              </button>
            </div>
          )}

          {tab === 'fen' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-stone-400">
                  Analyze any custom position and play branches from it.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFenText(SAMPLE_TACTIC_FEN)
                    setError(null)
                  }}
                  className="text-xs text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                >
                  Sample FEN
                </button>
              </div>

              <input
                type="text"
                value={fenText}
                onChange={(e) => setFenText(e.target.value)}
                placeholder="rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
                className="w-full rounded-xl bg-[#161310] border border-stone-700/80 px-3.5 py-2.5 text-xs font-mono text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/70"
              />

              <button
                type="button"
                onClick={submitFen}
                disabled={isAnalyzing}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isAnalyzing && <Loader2 className="w-4 h-4 animate-spin" />}
                {isAnalyzing ? 'Evaluating Position…' : 'Load FEN Position'}
              </button>
            </div>
          )}

          {tab === 'chesscom' && (
            <div className="space-y-3">
              <form onSubmit={handleChessComSearch} className="flex gap-2">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Chess.com username (e.g. Hikaru, MagnusCarlsen)"
                  className="flex-1 rounded-xl bg-[#161310] border border-stone-700/80 px-3.5 py-2 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/70"
                />
                <button
                  type="submit"
                  disabled={searchingUser || isAnalyzing}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                >
                  {searchingUser ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  Fetch Games
                </button>
              </form>

              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                {chessComGames.map((g) => {
                  const dateStr = g.end_time
                    ? new Date(g.end_time * 1000).toLocaleDateString()
                    : ''
                  const whiteWon = g.white_result === 'win'
                  const blackWon = g.black_result === 'win'

                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#191613] border border-stone-800 hover:border-stone-700 transition"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-stone-100 flex-wrap">
                          <span className={whiteWon ? 'text-emerald-400' : ''}>
                            ⬜ {g.white_username}{' '}
                            {g.white_rating ? `(${g.white_rating})` : ''}
                          </span>
                          <span className="text-stone-500">vs</span>
                          <span className={blackWon ? 'text-emerald-400' : ''}>
                            ⬛ {g.black_username}{' '}
                            {g.black_rating ? `(${g.black_rating})` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-400 flex-wrap">
                          <span className="uppercase font-mono px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">
                            {g.time_class}
                          </span>
                          {dateStr && <span>{dateStr}</span>}
                          {g.opening_name && (
                            <span className="truncate max-w-[260px] text-stone-400">
                              · {g.opening_name}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={async () => {
                          setError(null)
                          try {
                            await onLoadPgn(g.pgn)
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : 'Failed to analyze Chess.com game.'
                            )
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 hover:text-stone-950 border border-amber-500/40 text-amber-300 text-xs font-bold transition shrink-0 cursor-pointer disabled:opacity-40"
                      >
                        {isAnalyzing ? 'Loading…' : 'Review'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
