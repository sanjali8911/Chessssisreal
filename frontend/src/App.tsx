import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import {
  FolderOpen,
  Settings,
  Sparkles,
  Swords,
  AlertCircle,
} from 'lucide-react'
import {
  analyzeBranch,
  analyzeGame,
  analyzePosition,
  explainMove,
  fetchHealth,
} from './api/client'
import { AccuracySummary } from './components/AccuracySummary'
import { ChessBoardPanel } from './components/ChessBoardPanel'
import { CoachBox } from './components/CoachBox'
import { EvalBar } from './components/EvalBar'
import { EvalGraph } from './components/EvalGraph'
import { ImportModal } from './components/ImportModal'
import { MoveTree } from './components/MoveTree'
import { SettingsModal } from './components/SettingsModal'
import type {
  AnalyzeGameResponse,
  AppSettings,
  ExplainResponse,
  HealthResponse,
  MoveNode,
} from './types/chess'
import {
  getActiveBranchPath,
  parseUciSquares,
} from './utils/chessHelpers'

const SETTINGS_STORAGE_KEY = 'sanjalireviews_settings_v1'
const LEGACY_SETTINGS_STORAGE_KEY = 'knightcoach_settings_v1'
const EXPLAIN_CACHE_STORAGE_KEY = 'sanjalireviews_explain_cache_v1'
const LEGACY_EXPLAIN_CACHE_STORAGE_KEY = 'knightcoach_explain_cache_v1'

const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const SAMPLE_OPERA_PGN = `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`

function createInitialGame(): AnalyzeGameResponse {
  return {
    root_id: 'root',
    nodes: {
      root: {
        id: 'root',
        parent_id: null,
        children: [],
        ply: 0,
        move_number: 1,
        mover_color: null,
        side_to_move: 'w',
        uci: null,
        san: null,
        from_sq: null,
        to_sq: null,
        fen: INITIAL_FEN,
        eval_cp: 20,
        eval_mate: null,
        win_pct_white: 51.8,
        classification: null,
        win_loss: 0,
        accuracy: null,
        best_move_uci: 'e2e4',
        best_move_san: 'e4',
        best_eval_cp: 20,
        best_eval_mate: null,
        pv_uci: ['e2e4', 'e7e5'],
        pv_san: ['e4', 'e5'],
        opening_eco: null,
        opening_name: null,
        is_book: true,
        is_mainline: true,
      },
    },
    headers: { White: 'White', Black: 'Black' },
    opening: null,
    summary: {
      white_accuracy: 100,
      black_accuracy: 100,
      white_counts: {},
      black_counts: {},
    },
    depth: 16,
  }
}

function loadSettings(): AppSettings {
  try {
    const raw =
      localStorage.getItem(SETTINGS_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
        engineDepth:
          typeof parsed.engineDepth === 'number'
            ? Math.max(10, Math.min(22, parsed.engineDepth))
            : 16,
        showBestArrow: typeof parsed.showBestArrow === 'boolean' ? parsed.showBestArrow : true,
      }
    }
  } catch {
    // ignore
  }
  return { geminiApiKey: '', engineDepth: 16, showBestArrow: true }
}

function loadExplainCache(): Record<string, ExplainResponse> {
  try {
    const raw =
      localStorage.getItem(EXPLAIN_CACHE_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_EXPLAIN_CACHE_STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw) as Record<string, ExplainResponse>
    }
  } catch {
    // ignore
  }
  return {}
}

function computeGameSummaryAndOpening(
  nodes: Record<string, MoveNode>,
  rootId: string,
  fallbackOpening: AnalyzeGameResponse['opening']
): {
  summary: AnalyzeGameResponse['summary']
  opening: AnalyzeGameResponse['opening']
} {
  const whiteAccs: number[] = []
  const blackAccs: number[] = []
  const whiteCounts: Record<string, number> = {}
  const blackCounts: Record<string, number> = {}
  let deepestOpening = fallbackOpening

  let curr: MoveNode | undefined = nodes[rootId]
  while (curr) {
    if (curr.id !== rootId && curr.is_mainline) {
      if (curr.opening_eco && curr.opening_name) {
        deepestOpening = { eco: curr.opening_eco, name: curr.opening_name }
      }
      if (curr.classification && curr.accuracy !== null) {
        if (curr.mover_color === 'w') {
          whiteAccs.push(curr.accuracy)
          whiteCounts[curr.classification] = (whiteCounts[curr.classification] || 0) + 1
        } else if (curr.mover_color === 'b') {
          blackAccs.push(curr.accuracy)
          blackCounts[curr.classification] = (blackCounts[curr.classification] || 0) + 1
        }
      }
    }
    const nextId: string | undefined = curr.children[0]
    curr = nextId ? nodes[nextId] : undefined
  }

  return {
    summary: {
      white_accuracy:
        whiteAccs.length > 0
          ? Number((whiteAccs.reduce((a, b) => a + b, 0) / whiteAccs.length).toFixed(1))
          : 100,
      black_accuracy:
        blackAccs.length > 0
          ? Number((blackAccs.reduce((a, b) => a + b, 0) / blackAccs.length).toFixed(1))
          : 100,
      white_counts: whiteCounts,
      black_counts: blackCounts,
    },
    opening: deepestOpening,
  }
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings)
  const [explainCache, setExplainCache] = useState<Record<string, ExplainResponse>>(loadExplainCache)
  const [health, setHealth] = useState<HealthResponse | null>(null)

  const [game, setGame] = useState<AnalyzeGameResponse>(createInitialGame)
  const [activeNodeId, setActiveNodeId] = useState<string>('root')
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')

  const [isImportOpen, setIsImportOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isAnalyzingGame, setIsAnalyzingGame] = useState(false)
  const [isBranching, setIsBranching] = useState(false)
  const [isDeepAnalyzing, setIsDeepAnalyzing] = useState(false)
  const [globalError, setGlobalError] = useState<string | null>(null)

  // Explain Mode state
  const [explainData, setExplainData] = useState<ExplainResponse | null>(null)
  const [explainStepIndex, setExplainStepIndex] = useState(0)
  const [isExplaining, setIsExplaining] = useState(false)
  const [explainError, setExplainError] = useState<string | null>(null)

  useEffect(() => {
    const refreshHealth = () => {
      fetchHealth()
        .then((h) => {
          setHealth(h)
          setGlobalError((prev) =>
            prev && prev.includes('Cannot reach the local API server') ? null : prev
          )
        })
        .catch(() => setHealth(null))
    }
    refreshHealth()
    window.addEventListener('focus', refreshHealth)
    return () => window.removeEventListener('focus', refreshHealth)
  }, [])

  const saveSettings = useCallback((next: AppSettings) => {
    setSettings(next)
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next))
  }, [])

  const clearExplainCache = useCallback(() => {
    setExplainCache({})
    localStorage.removeItem(EXPLAIN_CACHE_STORAGE_KEY)
    localStorage.removeItem(LEGACY_EXPLAIN_CACHE_STORAGE_KEY)
  }, [])

  const activeNode: MoveNode = game.nodes[activeNodeId] || game.nodes[game.root_id]
  const isRoot = activeNode.id === game.root_id

  const activePathIds = useMemo(
    () => getActiveBranchPath(game.nodes, game.root_id, activeNode.id),
    [game.nodes, game.root_id, activeNode.id]
  )

  const selectNode = useCallback((nodeId: string) => {
    setActiveNodeId(nodeId)
    setExplainData(null)
    setExplainStepIndex(0)
    setExplainError(null)
  }, [])

  const handleLoadPgn = useCallback(
    async (pgn: string) => {
      setIsAnalyzingGame(true)
      setGlobalError(null)
      try {
        const res = await analyzeGame({ pgn, depth: settings.engineDepth })
        setGame(res)
        // Jump to move 1 or root
        const firstChild = res.nodes[res.root_id]?.children[0]
        setActiveNodeId(firstChild || res.root_id)
        setExplainData(null)
        setExplainStepIndex(0)
        setExplainError(null)
        setIsImportOpen(false)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to analyze game.'
        setGlobalError(msg)
        throw err
      } finally {
        setIsAnalyzingGame(false)
      }
    },
    [settings.engineDepth]
  )

  const handleLoadFen = useCallback(
    async (fen: string) => {
      setIsAnalyzingGame(true)
      setGlobalError(null)
      try {
        const res = await analyzeGame({ fen, depth: settings.engineDepth })
        setGame(res)
        setActiveNodeId(res.root_id)
        setExplainData(null)
        setExplainStepIndex(0)
        setExplainError(null)
        setIsImportOpen(false)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to analyze FEN.'
        setGlobalError(msg)
        throw err
      } finally {
        setIsAnalyzingGame(false)
      }
    },
    [settings.engineDepth]
  )

  const playMoveFromNode = useCallback(
    async (parentId: string, moveUci: string) => {
      const parentNode = game.nodes[parentId]
      if (!parentNode) return

      // Check if this move already exists as a child
      const existingId = parentNode.children.find(
        (cid) => game.nodes[cid]?.uci === moveUci
      )
      if (existingId) {
        selectNode(existingId)
        return
      }

      setIsBranching(true)
      setGlobalError(null)
      setExplainData(null)
      setExplainError(null)
      try {
        const newNode = await analyzeBranch({
          parent_fen: parentNode.fen,
          move_uci: moveUci,
          parent_id: parentNode.id,
          parent_ply: parentNode.ply,
          parent_is_book: parentNode.is_book,
          depth: settings.engineDepth,
        })

        setGame((prev) => {
          const prevParent = prev.nodes[parentId]
          if (!prevParent) return prev
          const updatedParent: MoveNode = {
            ...prevParent,
            children: [...prevParent.children, newNode.id],
          }
          // Preserve mainline flag if parent had no prior children and parent was mainline
          const isMainlineChild = prevParent.is_mainline && prevParent.children.length === 0
          const nextNodes = {
            ...prev.nodes,
            [parentId]: updatedParent,
            [newNode.id]: { ...newNode, is_mainline: isMainlineChild },
          }
          const { summary, opening } = computeGameSummaryAndOpening(
            nextNodes,
            prev.root_id,
            prev.opening
          )
          return {
            ...prev,
            nodes: nextNodes,
            summary,
            opening,
          }
        })
        setActiveNodeId(newNode.id)
      } catch (err) {
        setGlobalError(
          err instanceof Error ? err.message : 'Failed to evaluate custom move.'
        )
      } finally {
        setIsBranching(false)
      }
    },
    [game.nodes, selectNode, settings.engineDepth]
  )

  const handleUserMove = useCallback(
    (uci: string) => {
      void playMoveFromNode(activeNode.id, uci)
    },
    [activeNode.id, playMoveFromNode]
  )

  const handleAnalyzeDeeper = useCallback(async () => {
    setIsDeepAnalyzing(true)
    setGlobalError(null)
    try {
      const targetDepth = Math.min(24, settings.engineDepth + 6)
      const res = await analyzePosition({ fen: activeNode.fen, depth: targetDepth })
      setGame((prev) => {
        const current = prev.nodes[activeNode.id]
        if (!current) return prev
        return {
          ...prev,
          nodes: {
            ...prev.nodes,
            [activeNode.id]: {
              ...current,
              eval_cp: res.eval_cp,
              eval_mate: res.eval_mate,
              win_pct_white: res.win_pct_white,
              pv_uci: res.pv_uci,
              pv_san: res.pv_san,
              best_move_uci: current.id === prev.root_id ? res.best_move_uci : current.best_move_uci,
              best_move_san: current.id === prev.root_id ? res.best_move_san : current.best_move_san,
            },
          },
        }
      })
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Deeper analysis failed.')
    } finally {
      setIsDeepAnalyzing(false)
    }
  }, [activeNode.fen, activeNode.id, settings.engineDepth])

  const handleClickExplain = useCallback(async () => {
    if (isRoot || !activeNode.parent_id || !activeNode.uci) return
    const parentNode = game.nodes[activeNode.parent_id]
    if (!parentNode) return

    const cacheKey = `${parentNode.fen}::${activeNode.uci}`
    const cached = explainCache[cacheKey]
    if (cached) {
      setExplainData({ ...cached, cached: true })
      setExplainStepIndex(cached.steps.length > 0 ? 1 : 0)
      setExplainError(null)
      return
    }

    setIsExplaining(true)
    setExplainError(null)
    try {
      const res = await explainMove(
        {
          fen_before: parentNode.fen,
          move_uci: activeNode.uci,
          fen_after: activeNode.fen,
          classification: activeNode.classification,
          depth: Math.min(22, settings.engineDepth + 2),
          opening_name: activeNode.opening_name || game.opening?.name || null,
        },
        settings.geminiApiKey
      )
      setExplainData(res)
      setExplainStepIndex(res.steps.length > 0 ? 1 : 0)

      if (!res.fallback_used) {
        setExplainCache((prev) => {
          const next = { ...prev, [cacheKey]: res }
          try {
            localStorage.setItem(EXPLAIN_CACHE_STORAGE_KEY, JSON.stringify(next))
          } catch {
            // ignore quota error
          }
          return next
        })
      }
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : 'Explain request failed.')
    } finally {
      setIsExplaining(false)
    }
  }, [
    activeNode,
    explainCache,
    game.nodes,
    game.opening?.name,
    isRoot,
    settings.engineDepth,
    settings.geminiApiKey,
  ])

  const handleClickBest = useCallback(() => {
    if (
      !isRoot &&
      activeNode.parent_id &&
      activeNode.best_move_uci &&
      activeNode.uci !== activeNode.best_move_uci
    ) {
      void playMoveFromNode(activeNode.parent_id, activeNode.best_move_uci)
      return
    }
    saveSettings({ ...settings, showBestArrow: !settings.showBestArrow })
  }, [activeNode, isRoot, playMoveFromNode, saveSettings, settings])

  const goPrev = useCallback(() => {
    if (explainData) {
      setExplainStepIndex((i) => Math.max(0, i - 1))
      return
    }
    if (activeNode.parent_id) {
      selectNode(activeNode.parent_id)
    }
  }, [activeNode.parent_id, explainData, selectNode])

  const goNext = useCallback(() => {
    if (explainData) {
      setExplainStepIndex((i) => Math.min(explainData.steps.length, i + 1))
      return
    }
    if (activeNode.children.length > 0) {
      selectNode(activeNode.children[0])
    }
  }, [activeNode.children, explainData, selectNode])

  const goFirst = useCallback(() => {
    if (!explainData) selectNode(game.root_id)
  }, [explainData, game.root_id, selectNode])

  const goLast = useCallback(() => {
    if (explainData) return
    const lastId = activePathIds[activePathIds.length - 1]
    if (lastId) selectNode(lastId)
  }, [activePathIds, explainData, selectNode])

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goPrev()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
      } else if (e.key === 'Home') {
        e.preventDefault()
        goFirst()
      } else if (e.key === 'End') {
        e.preventDefault()
        goLast()
      } else if (e.key.toLowerCase() === 'f') {
        setOrientation((o) => (o === 'white' ? 'black' : 'white'))
      } else if (e.key === 'Escape') {
        if (explainData) {
          setExplainData(null)
          setExplainStepIndex(0)
        }
        setIsImportOpen(false)
        setIsSettingsOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [explainData, goFirst, goLast, goNext, goPrev])

  // Determine what FEN, lastMove, and arrows to show on the board
  const { boardFen, boardLastMove, boardArrows } = useMemo(() => {
    if (explainData) {
      const step =
        explainStepIndex > 0 ? explainData.steps[explainStepIndex - 1] : null
      const nextStep =
        explainStepIndex < explainData.steps.length
          ? explainData.steps[explainStepIndex]
          : null

      const fen = step ? step.fen : explainData.line_start_fen
      const lastMv: [Key, Key] | undefined = step
        ? [step.from_sq as Key, step.to_sq as Key]
        : undefined
      const shapes: DrawShape[] = []
      if (nextStep) {
        shapes.push({
          orig: nextStep.from_sq as Key,
          dest: nextStep.to_sq as Key,
          brush: 'yellow',
        })
      } else if (step) {
        shapes.push({
          orig: step.from_sq as Key,
          dest: step.to_sq as Key,
          brush: 'green',
        })
      }
      return { boardFen: fen, boardLastMove: lastMv, boardArrows: shapes }
    }

    const lastMv: [Key, Key] | undefined =
      activeNode.from_sq && activeNode.to_sq
        ? [activeNode.from_sq as Key, activeNode.to_sq as Key]
        : undefined

    const shapes: DrawShape[] = []
    if (settings.showBestArrow) {
      // Show best alternative arrow from parent? Wait: on Chessground, arrows must match pieces on current board!
      // On the current board (`activeNode.fen`), `activeNode.pv_uci[0]` is Stockfish's best NEXT move from here.
      // Let's draw a crisp green arrow for the best continuation `activeNode.pv_uci[0]` if available!
      const nextBest = parseUciSquares(activeNode.pv_uci[0])
      if (nextBest) {
        shapes.push({
          orig: nextBest.from,
          dest: nextBest.to,
          brush: 'green',
        })
      }
    }

    return {
      boardFen: activeNode.fen,
      boardLastMove: lastMv,
      boardArrows: shapes,
    }
  }, [activeNode, explainData, explainStepIndex, settings.showBestArrow])

  const whiteName = game.headers.White && game.headers.White !== '?' ? game.headers.White : 'White'
  const blackName = game.headers.Black && game.headers.Black !== '?' ? game.headers.Black : 'Black'

  return (
    <div className="min-h-screen bg-wood-dark text-stone-100 flex flex-col">
      {/* Top Navbar */}
      <header className="h-14 border-b border-stone-700/55 bg-[#1b1612]/80 backdrop-blur-sm px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow text-stone-950 font-black text-lg">
            ♞
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-tight text-stone-100">
                SanjaliReviews
              </h1>
              <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Game Review
              </span>
            </div>
            <p className="text-[11px] text-stone-400 truncate">
              Stockfish {health?.stockfish_ready ? 'Ready' : 'Checking'} · Gemini{' '}
              {health?.gemini_model || 'gemini-3.6-flash'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {game.nodes[game.root_id]?.children.length === 0 && (
            <button
              type="button"
              onClick={() => void handleLoadPgn(SAMPLE_OPERA_PGN)}
              disabled={isAnalyzingGame}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-semibold text-amber-300 transition cursor-pointer disabled:opacity-45"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Review Sample Game
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition cursor-pointer shadow-sm"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Import Game
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            title="Settings (API key & engine depth)"
            className="p-2 rounded-lg bg-stone-800/80 hover:bg-stone-700 border border-stone-700 text-stone-200 transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Error banner */}
      {globalError && (
        <div className="mx-4 lg:mx-6 mt-3 px-4 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{globalError}</span>
          </div>
          <button
            type="button"
            onClick={() => setGlobalError(null)}
            className="text-rose-300 hover:text-white font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Dashboard */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 lg:px-6 py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_480px] gap-5 items-start">
        {/* Left: Eval Bar + Walnut Chessground Board */}
        <section className="flex items-stretch justify-center gap-3 w-full">
          <EvalBar
            evalCp={activeNode.eval_cp}
            evalMate={activeNode.eval_mate}
            orientation={orientation}
            isAnalyzing={isBranching || isDeepAnalyzing || isAnalyzingGame}
          />
          <div className="flex-1 min-w-0">
            <ChessBoardPanel
              fen={boardFen}
              orientation={orientation}
              lastMove={boardLastMove}
              classification={activeNode.classification}
              classificationSquare={activeNode.to_sq}
              arrows={boardArrows}
              isExplainMode={Boolean(explainData)}
              isBranching={isBranching}
              isDeepAnalyzing={isDeepAnalyzing}
              canPrev={Boolean(activeNode.parent_id)}
              canNext={activeNode.children.length > 0}
              whitePlayer={{ name: whiteName, rating: game.headers.WhiteElo }}
              blackPlayer={{ name: blackName, rating: game.headers.BlackElo }}
              showBestArrow={settings.showBestArrow}
              onToggleBestArrow={() =>
                saveSettings({ ...settings, showBestArrow: !settings.showBestArrow })
              }
              onUserMove={handleUserMove}
              onFlipBoard={() =>
                setOrientation((o) => (o === 'white' ? 'black' : 'white'))
              }
              onGoFirst={goFirst}
              onGoPrev={goPrev}
              onGoNext={goNext}
              onGoLast={goLast}
              onAnalyzeDeeper={() => void handleAnalyzeDeeper()}
            />
          </div>
        </section>

        {/* Right: Coach Box + Accuracy + Move Tree + Eval Graph */}
        <aside className="flex flex-col gap-3 w-full lg:h-[calc(100vh-5.5rem)] lg:min-h-[640px]">
          <CoachBox
            activeNode={activeNode}
            isRoot={isRoot}
            explainData={explainData}
            explainStepIndex={explainStepIndex}
            isExplaining={isExplaining}
            explainError={explainError}
            hasNextMove={activeNode.children.length > 0}
            onClickExplain={() => void handleClickExplain()}
            onExitExplain={() => {
              setExplainData(null)
              setExplainStepIndex(0)
            }}
            onExplainStepChange={setExplainStepIndex}
            onClickBest={handleClickBest}
            onClickNext={goNext}
          />

          <AccuracySummary
            summary={game.summary}
            opening={game.opening}
            depth={game.depth}
          />

          <MoveTree
            rootId={game.root_id}
            nodes={game.nodes}
            activeNodeId={activeNode.id}
            onSelectNode={selectNode}
          />

          <EvalGraph
            nodes={game.nodes}
            pathIds={activePathIds}
            activeNodeId={activeNode.id}
            onSelectNode={selectNode}
          />
        </aside>
      </main>

      {/* Modals */}
      <ImportModal
        isOpen={isImportOpen}
        isAnalyzing={isAnalyzingGame}
        onClose={() => setIsImportOpen(false)}
        onLoadPgn={handleLoadPgn}
        onLoadFen={handleLoadFen}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        health={health}
        cachedExplainCount={Object.keys(explainCache).length}
        onClose={() => setIsSettingsOpen(false)}
        onSave={saveSettings}
        onClearExplainCache={clearExplainCache}
      />

      {/* Full-game analyzing overlay */}
      {isAnalyzingGame && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#1e1814]/95 border border-amber-500/40 rounded-2xl px-6 py-5 flex items-center gap-4 shadow-2xl">
            <Swords className="w-7 h-7 text-amber-400 animate-pulse" />
            <div>
              <div className="text-sm font-bold text-stone-100">
                Reviewing Game with Stockfish…
              </div>
              <div className="text-xs text-stone-400">
                Evaluating moves at depth {settings.engineDepth} &amp; classifying accuracy
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
