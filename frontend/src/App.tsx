import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import {
  AlertCircle,
  BookOpen,
  Compass,
  FolderOpen,
  GraduationCap,
  ListTree,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Swords,
  X,
} from 'lucide-react'
import {
  analyzeBranch,
  analyzeGameStream,
  analyzePosition,
  explainMove,
  fetchHealth,
  parsePgnTree,
} from './api/client'
import { AccuracySummary } from './components/AccuracySummary'
import { ChessBoardPanel } from './components/ChessBoardPanel'
import { CoachBox } from './components/CoachBox'
import { EvalBar } from './components/EvalBar'
import { EvalGraph } from './components/EvalGraph'
import { ImportModal } from './components/ImportModal'
import { MoveTree } from './components/MoveTree'
import { OpeningDrillPanel } from './components/OpeningDrillPanel'
import { OpeningExplorerPanel } from './components/OpeningExplorerPanel'
import { OpeningsSidebar, type SidebarOpeningItem } from './components/OpeningsSidebar'
import { SettingsModal } from './components/SettingsModal'
import { PRESET_OPENINGS } from './data/openings'
import type {
  AnalyzeGameResponse,
  AnalyzeProgress,
  AppSettings,
  BoardTheme,
  ExplainResponse,
  HealthResponse,
  MoveNode,
  ParsePgnTreeResponse,
  PieceTheme,
  SavedRepertoire,
  ThemeMode,
} from './types/chess'
import { getActiveBranchPath, parseUciSquares } from './utils/chessHelpers'

const SETTINGS_STORAGE_KEY = 'sanjalireviews_settings_v1'
const LEGACY_SETTINGS_STORAGE_KEY = 'knightcoach_settings_v1'
const EXPLAIN_CACHE_STORAGE_KEY = 'sanjalireviews_explain_cache_v1'
const LEGACY_EXPLAIN_CACHE_STORAGE_KEY = 'knightcoach_explain_cache_v1'
const THEME_MODE_STORAGE_KEY = 'sanjalireviews_theme_v1'
const REPERTOIRES_STORAGE_KEY = 'sanjalireviews_custom_repertoires_v1'

const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const SAMPLE_OPERA_PGN = `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`

const VALID_BOARDS: BoardTheme[] = ['wood3', 'wood', 'wood2', 'wood4', 'walnut', 'custom']
const VALID_PIECES: PieceTheme[] = ['staunty', 'wood-staunton', 'maestro', 'cburnett', 'merida', 'custom']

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
    first_out_of_book_id: null,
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
        lichessToken: typeof parsed.lichessToken === 'string' ? parsed.lichessToken : '',
        engineDepth:
          typeof parsed.engineDepth === 'number'
            ? Math.max(10, Math.min(22, parsed.engineDepth))
            : 16,
        showBestArrow: typeof parsed.showBestArrow === 'boolean' ? parsed.showBestArrow : true,
        boardTheme: VALID_BOARDS.includes(parsed.boardTheme) ? parsed.boardTheme : 'wood3',
        pieceTheme: VALID_PIECES.includes(parsed.pieceTheme) ? parsed.pieceTheme : 'staunty',
        pieceWoodTint: typeof parsed.pieceWoodTint === 'boolean' ? parsed.pieceWoodTint : true,
      }
    }
  } catch {
    // ignore
  }
  return {
    geminiApiKey: '',
    lichessToken: '',
    engineDepth: 16,
    showBestArrow: true,
    boardTheme: 'wood3',
    pieceTheme: 'staunty',
    pieceWoodTint: true,
  }
}

function loadThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_MODE_STORAGE_KEY)
    if (raw === 'light' || raw === 'dark') return raw
  } catch {
    // ignore
  }
  return 'dark'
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

function loadCustomRepertoires(): SavedRepertoire[] {
  try {
    const raw = localStorage.getItem(REPERTOIRES_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed as SavedRepertoire[]
      }
    }
  } catch {
    // ignore
  }
  return []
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
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadThemeMode)
  const [explainCache, setExplainCache] = useState<Record<string, ExplainResponse>>(loadExplainCache)
  const [health, setHealth] = useState<HealthResponse | null>(null)

  const [appMode, setAppMode] = useState<'review' | 'drill'>('review')
  const [sidebarTab, setSidebarTab] = useState<'moves' | 'explorer'>('moves')

  const [game, setGame] = useState<AnalyzeGameResponse>(createInitialGame)
  const [activeNodeId, setActiveNodeId] = useState<string>('root')
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')

  const [isImportOpen, setIsImportOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isAnalyzingGame, setIsAnalyzingGame] = useState(false)
  const [analyzeProgress, setAnalyzeProgress] = useState<AnalyzeProgress | null>(null)
  const analyzeAbortRef = useRef<AbortController | null>(null)
  const [isBranching, setIsBranching] = useState(false)
  const [isDeepAnalyzing, setIsDeepAnalyzing] = useState(false)
  const [globalError, setGlobalError] = useState<string | null>(null)

  // Explain Mode state
  const [explainData, setExplainData] = useState<ExplainResponse | null>(null)
  const [explainStepIndex, setExplainStepIndex] = useState(0)
  const [isExplaining, setIsExplaining] = useState(false)
  const [explainError, setExplainError] = useState<string | null>(null)

  // Opening Drill state
  const [customRepertoires, setCustomRepertoires] = useState<SavedRepertoire[]>(loadCustomRepertoires)
  const [activeOpeningId, setActiveOpeningId] = useState<string | null>(
    () => PRESET_OPENINGS[0]?.id || null
  )
  const [activeOpeningName, setActiveOpeningName] = useState<string>(
    () => PRESET_OPENINGS[0]?.name || 'Italian Game (Giuoco Piano)'
  )
  const [drillTree, setDrillTree] = useState<ParsePgnTreeResponse | null>(null)
  const [drillNodeId, setDrillNodeId] = useState<string>('root')
  const [drillColor, setDrillColor] = useState<'white' | 'black'>('white')
  const [drillAttempts, setDrillAttempts] = useState(0)
  const [drillCorrect, setDrillCorrect] = useState(0)
  const [drillStreak, setDrillStreak] = useState(0)
  const [drillBestStreak, setDrillBestStreak] = useState(0)
  const [drillStatus, setDrillStatus] = useState<
    'idle' | 'your_turn' | 'correct' | 'wrong' | 'completed'
  >('idle')
  const [drillFeedback, setDrillFeedback] = useState(
    'Click any opening in the left sidebar or paste a PGN below to start drilling.'
  )
  const [drillShapes, setDrillShapes] = useState<DrawShape[]>([])
  const [drillPlayedSan, setDrillPlayedSan] = useState<string[]>([])
  const [drillResetKey, setDrillResetKey] = useState(0)
  const [isParsingDrill, setIsParsingDrill] = useState(false)
  const [drillParseError, setDrillParseError] = useState<string | null>(null)
  const drillReplyTimerRef = useRef<number | null>(null)
  const drillBranchCursorRef = useRef(0)

  const selectedOpeningMeta = useMemo(() => {
    const customMatch = customRepertoires.find((r) => r.id === activeOpeningId)
    if (customMatch) return customMatch
    return PRESET_OPENINGS.find((p) => p.id === activeOpeningId) || PRESET_OPENINGS[0]
  }, [activeOpeningId, customRepertoires])

  const editorRepertoires = useMemo<SavedRepertoire[]>(() => {
    return customRepertoires
  }, [customRepertoires])

  useEffect(() => {
    const root = document.documentElement
    if (themeMode === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    localStorage.setItem(THEME_MODE_STORAGE_KEY, themeMode)
  }, [themeMode])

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

  useEffect(() => {
    return () => {
      if (drillReplyTimerRef.current) {
        window.clearTimeout(drillReplyTimerRef.current)
      }
    }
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

  const runStreamedAnalysis = useCallback(
    async (payload: { pgn?: string; fen?: string }, jumpToFirstMove: boolean) => {
      analyzeAbortRef.current?.abort()
      const controller = new AbortController()
      analyzeAbortRef.current = controller

      setIsAnalyzingGame(true)
      setAnalyzeProgress({ completed: 0, total: 0, percent: 0, depth: settings.engineDepth })
      setGlobalError(null)
      try {
        const res = await analyzeGameStream(
          { ...payload, depth: settings.engineDepth },
          {
            onProgress: (prog) => setAnalyzeProgress(prog),
            signal: controller.signal,
          }
        )
        setAppMode('review')
        setGame(res)
        const firstChild = jumpToFirstMove ? res.nodes[res.root_id]?.children[0] : undefined
        setActiveNodeId(firstChild || res.root_id)
        setExplainData(null)
        setExplainStepIndex(0)
        setExplainError(null)
        setIsImportOpen(false)
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return
        }
        const msg = err instanceof Error ? err.message : 'Failed to analyze game.'
        setGlobalError(msg)
        throw err
      } finally {
        if (analyzeAbortRef.current === controller) {
          analyzeAbortRef.current = null
        }
        setIsAnalyzingGame(false)
        setAnalyzeProgress(null)
      }
    },
    [settings.engineDepth]
  )

  const handleLoadPgn = useCallback(
    async (pgn: string) => {
      await runStreamedAnalysis({ pgn }, true)
    },
    [runStreamedAnalysis]
  )

  const handleLoadFen = useCallback(
    async (fen: string) => {
      await runStreamedAnalysis({ fen }, false)
    },
    [runStreamedAnalysis]
  )

  const handleCancelAnalysis = useCallback(() => {
    analyzeAbortRef.current?.abort()
  }, [])

  const playMoveFromNode = useCallback(
    async (parentId: string, moveUci: string) => {
      const parentNode = game.nodes[parentId]
      if (!parentNode) return

      const existingId = parentNode.children.find((cid) => game.nodes[cid]?.uci === moveUci)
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
        setGlobalError(err instanceof Error ? err.message : 'Failed to evaluate custom move.')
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
              best_move_uci:
                current.id === prev.root_id ? res.best_move_uci : current.best_move_uci,
              best_move_san:
                current.id === prev.root_id ? res.best_move_san : current.best_move_san,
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

  const handleClickExplain = useCallback(
    async (mode: 'default' | 'opening_idea' = 'default') => {
      if (isRoot || !activeNode.parent_id || !activeNode.uci) return
      const parentNode = game.nodes[activeNode.parent_id]
      if (!parentNode) return

      const cacheKey = `${parentNode.fen}::${activeNode.uci}::${mode}`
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
            explain_mode: mode,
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
    },
    [
      activeNode,
      explainCache,
      game.nodes,
      game.opening?.name,
      isRoot,
      settings.engineDepth,
      settings.geminiApiKey,
    ]
  )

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
    if (appMode !== 'review') return
    if (explainData) {
      setExplainStepIndex((i) => Math.max(0, i - 1))
      return
    }
    if (activeNode.parent_id) {
      selectNode(activeNode.parent_id)
    }
  }, [activeNode.parent_id, appMode, explainData, selectNode])

  const goNext = useCallback(() => {
    if (appMode !== 'review') return
    if (explainData) {
      setExplainStepIndex((i) => Math.min(explainData.steps.length, i + 1))
      return
    }
    if (activeNode.children.length > 0) {
      selectNode(activeNode.children[0])
    }
  }, [activeNode.children, appMode, explainData, selectNode])

  const goFirst = useCallback(() => {
    if (appMode === 'review' && !explainData) selectNode(game.root_id)
  }, [appMode, explainData, game.root_id, selectNode])

  const goLast = useCallback(() => {
    if (appMode !== 'review' || explainData) return
    const lastId = activePathIds[activePathIds.length - 1]
    if (lastId) selectNode(lastId)
  }, [activePathIds, appMode, explainData, selectNode])

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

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
        if (appMode === 'review') {
          setOrientation((o) => (o === 'white' ? 'black' : 'white'))
        } else {
          setDrillColor((c) => (c === 'white' ? 'black' : 'white'))
        }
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
  }, [appMode, explainData, goFirst, goLast, goNext, goPrev])

  // ================= OPENING DRILL HANDLERS =================
  const beginLineFromRoot = useCallback(
    (tree: ParsePgnTreeResponse, color: 'white' | 'black') => {
      if (drillReplyTimerRef.current) {
        window.clearTimeout(drillReplyTimerRef.current)
      }
      setDrillShapes([])
      setDrillNodeId(tree.root_id)
      setDrillPlayedSan([])
      setDrillResetKey((k) => k + 1)

      const rootNode = tree.nodes[tree.root_id]
      if (!rootNode) return
      const mySide = color === 'white' ? 'w' : 'b'

      if (rootNode.side_to_move !== mySide && rootNode.children.length > 0) {
        const oppIds = rootNode.children
        const pickIdx = drillBranchCursorRef.current % oppIds.length
        drillBranchCursorRef.current += 1
        const oppNode = tree.nodes[oppIds[pickIdx]]
        if (oppNode) {
          setDrillStatus('correct')
          setDrillFeedback(`Opponent prepares ${oppNode.san || ''}…`)
          drillReplyTimerRef.current = window.setTimeout(() => {
            setDrillNodeId(oppNode.id)
            setDrillPlayedSan(oppNode.san ? [oppNode.san] : [])
            if (oppNode.children.length === 0) {
              setDrillStatus('completed')
              setDrillFeedback('Line complete! Click Next Line to drill another branch.')
            } else {
              setDrillStatus('your_turn')
              setDrillFeedback(`Your turn (${color}) — play the repertoire response.`)
            }
          }, 300)
          return
        }
      }

      if (rootNode.children.length === 0) {
        setDrillStatus('completed')
        setDrillFeedback('Line complete!')
      } else {
        setDrillStatus('your_turn')
        setDrillFeedback(`Your turn (${color}) — play the repertoire move.`)
      }
    },
    []
  )

  const handleSaveCustomRepertoire = useCallback(
    (name: string, pgn: string, color: 'white' | 'black', eco?: string) => {
      const id = `custom_${Date.now()}`
      const nextRep: SavedRepertoire = {
        id,
        name,
        eco,
        pgn,
        color,
        bestStreak: 0,
        lastAccuracy: null,
        updatedAt: Date.now(),
      }
      setCustomRepertoires((prev) => {
        const next = [nextRep, ...prev]
        localStorage.setItem(REPERTOIRES_STORAGE_KEY, JSON.stringify(next))
        return next
      })
      setActiveOpeningId(id)
      setActiveOpeningName(name)
    },
    []
  )

  const handleDeleteCustomRepertoire = useCallback(
    (id: string) => {
      setCustomRepertoires((prev) => {
        const next = prev.filter((r) => r.id !== id)
        localStorage.setItem(REPERTOIRES_STORAGE_KEY, JSON.stringify(next))
        return next
      })
      if (activeOpeningId === id) {
        setActiveOpeningId(PRESET_OPENINGS[0]?.id || null)
        setActiveOpeningName(PRESET_OPENINGS[0]?.name || 'Opening Repertoire Drill')
      }
    },
    [activeOpeningId]
  )

  const handleStartDrill = useCallback(
    async (pgn: string, color: 'white' | 'black', title?: string, openingId?: string) => {
      setIsParsingDrill(true)
      setDrillParseError(null)
      if (title) setActiveOpeningName(title)
      if (openingId) setActiveOpeningId(openingId)
      try {
        const parsed = await parsePgnTree(pgn)
        setAppMode('drill')
        setDrillTree(parsed)
        setDrillColor(color)
        setDrillAttempts(0)
        setDrillCorrect(0)
        setDrillStreak(0)
        drillBranchCursorRef.current = 0
        beginLineFromRoot(parsed, color)
      } catch (err) {
        setDrillParseError(err instanceof Error ? err.message : 'Failed to parse PGN.')
      } finally {
        setIsParsingDrill(false)
      }
    },
    [beginLineFromRoot]
  )

  const handleSelectSidebarOpening = useCallback(
    (item: SidebarOpeningItem) => {
      void handleStartDrill(item.pgn, item.color, item.name, item.id)
    },
    [handleStartDrill]
  )

  const handleDrillUserMove = useCallback(
    (uci: string) => {
      if (!drillTree) return
      const current = drillTree.nodes[drillNodeId]
      if (!current || current.children.length === 0) return

      const mySide = drillColor === 'white' ? 'w' : 'b'
      if (current.side_to_move !== mySide) {
        setDrillResetKey((k) => k + 1)
        return
      }

      const matchedId = current.children.find((cid) => drillTree.nodes[cid]?.uci === uci)
      const nextAttempts = drillAttempts + 1
      setDrillAttempts(nextAttempts)

      if (!matchedId) {
        setDrillStreak(0)
        setDrillStatus('wrong')
        setDrillFeedback('Not in repertoire — try again (or use Hint / Show Move).')
        setDrillResetKey((k) => k + 1)
        return
      }

      const matched = drillTree.nodes[matchedId]
      const nextCorrect = drillCorrect + 1
      const nextStreak = drillStreak + 1
      const nextBest = Math.max(drillBestStreak, nextStreak)
      const nextAcc = Math.round((nextCorrect / nextAttempts) * 100)

      setDrillCorrect(nextCorrect)
      setDrillStreak(nextStreak)
      setDrillBestStreak(nextBest)
      setDrillShapes([])
      setDrillNodeId(matched.id)
      const updatedHistory = matched.san ? [...drillPlayedSan, matched.san] : drillPlayedSan
      setDrillPlayedSan(updatedHistory)

      if (activeOpeningId) {
        setCustomRepertoires((prev) => {
          const exists = prev.some((r) => r.id === activeOpeningId)
          if (!exists) return prev
          const next = prev.map((r) =>
            r.id === activeOpeningId
              ? { ...r, bestStreak: Math.max(r.bestStreak, nextBest), lastAccuracy: nextAcc }
              : r
          )
          localStorage.setItem(REPERTOIRES_STORAGE_KEY, JSON.stringify(next))
          return next
        })
      }

      if (matched.children.length === 0) {
        setDrillStatus('completed')
        setDrillFeedback(`Correct (${matched.san})! Line complete — click Next Line to continue.`)
        return
      }

      const oppIds = matched.children
      const pickIdx = drillBranchCursorRef.current % oppIds.length
      drillBranchCursorRef.current += 1
      const oppNode = drillTree.nodes[oppIds[pickIdx]]

      if (!oppNode) return
      setDrillStatus('correct')
      setDrillFeedback(`Correct (${matched.san})! Opponent responds…`)

      if (drillReplyTimerRef.current) {
        window.clearTimeout(drillReplyTimerRef.current)
      }
      drillReplyTimerRef.current = window.setTimeout(() => {
        setDrillNodeId(oppNode.id)
        setDrillPlayedSan((h) => (oppNode.san ? [...h, oppNode.san] : h))
        if (oppNode.children.length === 0) {
          setDrillStatus('completed')
          setDrillFeedback('Line complete! Click Next Line to drill another variation.')
        } else {
          setDrillStatus('your_turn')
          setDrillFeedback(`Opponent played ${oppNode.san}. Your turn!`)
        }
      }, 320)
    },
    [
      activeOpeningId,
      drillAttempts,
      drillBestStreak,
      drillColor,
      drillCorrect,
      drillNodeId,
      drillPlayedSan,
      drillStreak,
      drillTree,
    ]
  )

  const handleDrillHint = useCallback(() => {
    if (!drillTree) return
    const current = drillTree.nodes[drillNodeId]
    const firstChild = current?.children[0] ? drillTree.nodes[current.children[0]] : undefined
    if (!firstChild?.from_sq) return
    setDrillShapes([{ orig: firstChild.from_sq as Key, brush: 'yellow' }])
  }, [drillNodeId, drillTree])

  const handleDrillShowMove = useCallback(() => {
    if (!drillTree) return
    const current = drillTree.nodes[drillNodeId]
    const firstChild = current?.children[0] ? drillTree.nodes[current.children[0]] : undefined
    if (!firstChild?.from_sq || !firstChild?.to_sq) return
    setDrillShapes([
      {
        orig: firstChild.from_sq as Key,
        dest: firstChild.to_sq as Key,
        brush: 'green',
      },
    ])
  }, [drillNodeId, drillTree])

  const { boardFen, boardLastMove, boardArrows } = useMemo(() => {
    if (explainData) {
      const step = explainStepIndex > 0 ? explainData.steps[explainStepIndex - 1] : null
      const nextStep =
        explainStepIndex < explainData.steps.length ? explainData.steps[explainStepIndex] : null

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

  const drillCurrentNode = drillTree?.nodes[drillNodeId]
  const drillBoardFen = drillCurrentNode?.fen || INITIAL_FEN
  const drillLastMove: [Key, Key] | undefined =
    drillCurrentNode?.from_sq && drillCurrentNode?.to_sq
      ? [drillCurrentNode.from_sq as Key, drillCurrentNode.to_sq as Key]
      : undefined

  const whiteName =
    game.headers.White && game.headers.White !== '?' ? game.headers.White : 'White'
  const blackName =
    game.headers.Black && game.headers.Black !== '?' ? game.headers.Black : 'Black'

  return (
    <div className="min-h-screen app-canvas text-[#231f1c] dark:text-[#ebe6df] flex flex-col">
      {/* Top Navbar */}
      <header className="h-14 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] bg-[#ffffff]/95 dark:bg-[#1c1a18] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#231f1c] dark:bg-[#262320] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.1)] flex items-center justify-center text-[#f5f2ed] dark:text-[#ebe6df] font-semibold text-base shrink-0">
            ♞
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-[#231f1c] dark:text-[#ebe6df]">
                SanjaliReviews
              </h1>
              <span className="hidden md:inline-block text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/5 text-[#6d655d] dark:text-[#b5ada3]">
                Game Review
              </span>
            </div>
            <p className="text-[11px] text-[#6d655d] dark:text-[#9c948b] truncate">
              Stockfish {health?.stockfish_ready ? 'Ready' : 'Checking'} · Gemini{' '}
              {health?.gemini_model || 'gemini-3.6-flash'}
            </p>
          </div>
        </div>

        {/* Mode Switcher: Game Review vs Opening Drill */}
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
          <button
            type="button"
            onClick={() => setAppMode('review')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              appMode === 'review'
                ? 'bg-[#4e7357] text-[#f4f6f4]'
                : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Game Review</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAppMode('drill')
              if (!drillTree && PRESET_OPENINGS[0]) {
                void handleStartDrill(
                  PRESET_OPENINGS[0].pgn,
                  PRESET_OPENINGS[0].color,
                  PRESET_OPENINGS[0].name,
                  PRESET_OPENINGS[0].id
                )
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              appMode === 'drill'
                ? 'bg-[#4e7357] text-[#f4f6f4]'
                : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Opening Drill</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {appMode === 'review' && game.nodes[game.root_id]?.children.length === 0 && (
            <button
              type="button"
              onClick={() => void handleLoadPgn(SAMPLE_OPERA_PGN)}
              disabled={isAnalyzingGame}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs font-medium text-[#231f1c] dark:text-[#d8d2ca] transition cursor-pointer disabled:opacity-45"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#4e7357] dark:text-[#6a996e]" />
              Review Sample Game
            </button>
          )}

          {appMode === 'review' && (
            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] font-medium text-xs transition cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import Game</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setThemeMode((m) => (m === 'dark' ? 'light' : 'dark'))}
            title={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] transition cursor-pointer"
          >
            {themeMode === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            title="Settings (Themes, API keys & engine depth)"
            className="p-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Error banner */}
      {globalError && (
        <div className="max-w-[1480px] w-full mx-auto px-4 mt-3">
          <div className="px-4 py-2.5 rounded-xl bg-[#b85c5c]/12 border border-[#b85c5c]/35 text-xs text-[#904141] dark:text-[#cf7c7c] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{globalError}</span>
            </div>
            <button
              type="button"
              onClick={() => setGlobalError(null)}
              className="hover:underline font-medium cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Balanced 3-Column Workspace */}
      <main className="flex-1 max-w-[1480px] w-full mx-auto px-4 py-3.5 grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_380px] xl:grid-cols-[250px_minmax(0,1fr)_396px] gap-4 items-start">
        {/* Column 1: Left Openings Sidebar */}
        <OpeningsSidebar
          customRepertoires={customRepertoires}
          activeOpeningId={activeOpeningId}
          isDrillActive={appMode === 'drill'}
          onSelectOpening={handleSelectSidebarOpening}
          onAddCustom={handleSaveCustomRepertoire}
          onDeleteCustom={handleDeleteCustomRepertoire}
        />

        {/* Column 2: Center EvalBar + Chessboard */}
        {appMode === 'review' ? (
          <section className="flex items-stretch justify-center gap-2 w-full max-w-[630px] mx-auto">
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
                boardTheme={settings.boardTheme}
                pieceTheme={settings.pieceTheme}
                pieceWoodTint={settings.pieceWoodTint}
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
        ) : (
          <section className="flex items-stretch justify-center gap-2 w-full max-w-[630px] mx-auto">
            <div className="flex-1 min-w-0">
              <ChessBoardPanel
                fen={drillBoardFen}
                orientation={drillColor}
                lastMove={drillLastMove}
                classification={null}
                classificationSquare={null}
                arrows={drillShapes}
                isExplainMode={!drillTree || drillStatus === 'completed'}
                isBranching={false}
                isDeepAnalyzing={false}
                canPrev={false}
                canNext={false}
                whitePlayer={{ name: drillColor === 'white' ? 'You (Repertoire)' : 'Opponent' }}
                blackPlayer={{ name: drillColor === 'black' ? 'You (Repertoire)' : 'Opponent' }}
                showBestArrow={false}
                boardTheme={settings.boardTheme}
                pieceTheme={settings.pieceTheme}
                pieceWoodTint={settings.pieceWoodTint}
                boardResetKey={drillResetKey}
                onToggleBestArrow={() => {}}
                onUserMove={handleDrillUserMove}
                onFlipBoard={() => setDrillColor((c) => (c === 'white' ? 'black' : 'white'))}
                onGoFirst={() => {}}
                onGoPrev={() => {}}
                onGoNext={() => {}}
                onGoLast={() => {}}
                onAnalyzeDeeper={() => {}}
              />
            </div>
          </section>
        )}

        {/* Column 3: Right Coach / Moves / Explorer / Drill Panel */}
        {appMode === 'review' ? (
          <aside className="flex flex-col gap-3 w-full lg:h-[calc(100vh-5.25rem)] lg:min-h-[600px]">
            <CoachBox
              activeNode={activeNode}
              isRoot={isRoot}
              explainData={explainData}
              explainStepIndex={explainStepIndex}
              isExplaining={isExplaining}
              explainError={explainError}
              hasNextMove={activeNode.children.length > 0}
              onClickExplain={() => void handleClickExplain('default')}
              onClickExplainOpeningIdea={() => void handleClickExplain('opening_idea')}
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

            {/* Moves / Opening Explorer tab switcher */}
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] shrink-0">
              <button
                type="button"
                onClick={() => setSidebarTab('moves')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                  sidebarTab === 'moves'
                    ? 'bg-[#4e7357] text-[#f4f6f4]'
                    : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
                }`}
              >
                <ListTree className="w-3.5 h-3.5" />
                Move List
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('explorer')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                  sidebarTab === 'explorer'
                    ? 'bg-[#4e7357] text-[#f4f6f4]'
                    : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Opening Explorer
              </button>
            </div>

            {sidebarTab === 'moves' ? (
              <MoveTree
                rootId={game.root_id}
                nodes={game.nodes}
                activeNodeId={activeNode.id}
                onSelectNode={selectNode}
              />
            ) : (
              <OpeningExplorerPanel
                fen={activeNode.fen}
                lichessToken={settings.lichessToken}
                hasEnvLichessToken={Boolean(health?.lichess_token_configured)}
                disabled={isBranching}
                onPlayMove={(uci) => void playMoveFromNode(activeNode.id, uci)}
                onOpenSettings={() => setIsSettingsOpen(true)}
              />
            )}

            <EvalGraph
              nodes={game.nodes}
              pathIds={activePathIds}
              activeNodeId={activeNode.id}
              onSelectNode={selectNode}
            />
          </aside>
        ) : (
          <aside className="flex flex-col gap-3 w-full">
            <OpeningDrillPanel
              repertoires={editorRepertoires}
              activeRepertoireId={activeOpeningId}
              activeOpeningName={activeOpeningName}
              selectedOpeningPgn={selectedOpeningMeta?.pgn || null}
              selectedOpeningColor={selectedOpeningMeta?.color || null}
              drillTree={drillTree}
              currentNodeId={drillNodeId}
              playerColor={drillColor}
              attempts={drillAttempts}
              correctCount={drillCorrect}
              streak={drillStreak}
              bestStreak={drillBestStreak}
              status={drillStatus}
              feedback={drillFeedback}
              playedMovesSan={drillPlayedSan}
              isParsing={isParsingDrill}
              parseError={drillParseError}
              onSelectRepertoire={(rep) => {
                setActiveOpeningId(rep.id)
                setActiveOpeningName(rep.name)
                setDrillBestStreak(rep.bestStreak)
                void handleStartDrill(rep.pgn, rep.color, rep.name, rep.id)
              }}
              onSaveRepertoire={(name, pgn, color) => handleSaveCustomRepertoire(name, pgn, color)}
              onDeleteRepertoire={handleDeleteCustomRepertoire}
              onStartDrill={(pgn, color) => void handleStartDrill(pgn, color)}
              onRestartLine={() => {
                if (drillTree) beginLineFromRoot(drillTree, drillColor)
              }}
              onShowHint={handleDrillHint}
              onShowMove={handleDrillShowMove}
            />
          </aside>
        )}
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

      {/* Full-game analyzing overlay with Live SSE Progress Bar & Cancel */}
      {isAnalyzingGame && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.12)] rounded-xl px-6 py-5 w-full max-w-md space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Swords className="w-6 h-6 text-[#4e7357] dark:text-[#6a996e] animate-pulse shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#231f1c] dark:text-[#ebe6df]">
                    Reviewing Game with Stockfish…
                  </div>
                  <div className="text-xs text-[#6d655d] dark:text-[#9c948b] tabular-nums">
                    {analyzeProgress && analyzeProgress.total > 0
                      ? `Evaluating move ${analyzeProgress.completed} / ${analyzeProgress.total} at depth ${analyzeProgress.depth}…`
                      : `Initializing engine at depth ${settings.engineDepth}…`}
                  </div>
                </div>
              </div>
              <span className="text-sm font-mono font-semibold tabular-nums text-[#4e7357] dark:text-[#86b48a]">
                {analyzeProgress ? `${analyzeProgress.percent}%` : '0%'}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-[#efebe4] dark:bg-[#262320] overflow-hidden">
              <div
                className="h-full bg-[#4e7357] dark:bg-[#6a996e] transition-all duration-200 ease-out rounded-full"
                style={{ width: `${analyzeProgress?.percent ?? 4}%` }}
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleCancelAnalysis}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs font-medium text-[#231f1c] dark:text-[#d8d2ca] transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
