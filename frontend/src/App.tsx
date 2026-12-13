import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Compass,
  FolderOpen,
  GraduationCap,
  ListTree,
  Moon,
  Puzzle,
  Settings,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  X,
} from 'lucide-react'
import {
  analyzeBranch,
  analyzeGameStream,
  analyzePosition,
  explainMove,
  fetchDailyPuzzle,
  fetchHealth,
  fetchProgress,
  fetchPuzzlesStatus,
  fetchRandomPuzzle,
  parsePgnTree,
  recordGameProgress,
  saveProgress,
  syncLichessPuzzles,
} from './api/client'
import { AccuracySummary } from './components/AccuracySummary'
import { ChessBoardPanel } from './components/ChessBoardPanel'
import { CoachBox } from './components/CoachBox'
import { EndgameLabPanel } from './components/EndgameLabPanel'
import { EvalBar } from './components/EvalBar'
import { EvalGraph } from './components/EvalGraph'
import { ImportModal } from './components/ImportModal'
import { MoveTree } from './components/MoveTree'
import { OpeningDrillPanel } from './components/OpeningDrillPanel'
import { OpeningExplorerPanel } from './components/OpeningExplorerPanel'
import { OpeningsSidebar, type SidebarOpeningItem } from './components/OpeningsSidebar'
import { PuzzlesPanel, type RatingBracket } from './components/PuzzlesPanel'
import { SettingsModal } from './components/SettingsModal'
import { StatsModal } from './components/StatsModal'
import { ENDGAME_LESSONS, type EndgameLesson } from './data/endgames'
import { findOpeningTheory, PRESET_OPENINGS } from './data/openings'
import type {
  AnalyzeGameResponse,
  AnalyzeProgress,
  AppSettings,
  BlunderPuzzle,
  BoardTheme,
  ExplainResponse,
  GameHistoryEntry,
  HealthResponse,
  MoveNode,
  ParsePgnTreeResponse,
  PieceTheme,
  ProgressData,
  PuzzleStatusResponse,
  SavedRepertoire,
  TacticPuzzle,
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

const EMPTY_PROGRESS: ProgressData = {
  blunderPuzzles: [],
  solvedTacticIds: [],
  gameHistory: [],
  endgameProgress: {},
}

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

function extractPhaseAndBlunders(res: AnalyzeGameResponse): {
  gameEntry: GameHistoryEntry | null
  blunders: BlunderPuzzle[]
} {
  const openingAccs: number[] = []
  const middleAccs: number[] = []
  const endgameAccs: number[] = []
  const allAccs: number[] = []
  const blunders: BlunderPuzzle[] = []

  let curr: MoveNode | undefined = res.nodes[res.root_id]
  while (curr) {
    if (curr.id !== res.root_id && curr.is_mainline) {
      if (typeof curr.accuracy === 'number') {
        allAccs.push(curr.accuracy)
        if (curr.move_number <= 10) openingAccs.push(curr.accuracy)
        else if (curr.move_number <= 30) middleAccs.push(curr.accuracy)
        else endgameAccs.push(curr.accuracy)
      }

      if (
        curr.parent_id &&
        curr.uci &&
        curr.san &&
        curr.best_move_uci &&
        curr.best_move_san &&
        curr.mover_color &&
        (curr.classification === 'Blunder' ||
          curr.classification === 'Miss' ||
          curr.classification === 'Mistake')
      ) {
        const parentNode = res.nodes[curr.parent_id]
        if (parentNode) {
          blunders.push({
            id: `bp_${Date.now()}_${curr.id}`,
            fen: parentNode.fen,
            moverColor: curr.mover_color,
            moveNumber: curr.move_number,
            badMoveUci: curr.uci,
            badMoveSan: curr.san,
            bestMoveUci: curr.best_move_uci,
            bestMoveSan: curr.best_move_san,
            evalSwing: curr.win_loss,
            classification: curr.classification,
            openingName: res.opening?.name || curr.opening_name || null,
            solvedCount: 0,
            createdAt: Date.now(),
          })
        }
      }
    }
    const nextId: string | undefined = curr.children[0]
    curr = nextId ? res.nodes[nextId] : undefined
  }

  if (allAccs.length === 0) {
    return { gameEntry: null, blunders }
  }

  const avg = (arr: number[]) =>
    arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null

  const gameEntry: GameHistoryEntry = {
    id: `g_${Date.now()}`,
    date: new Date().toISOString().slice(0, 10),
    opening: res.opening?.name || 'Unclassified Opening',
    eco: res.opening?.eco || null,
    color: 'both',
    overallAccuracy: avg(allAccs) ?? 100,
    openingAccuracy: avg(openingAccs),
    middlegameAccuracy: avg(middleAccs),
    endgameAccuracy: avg(endgameAccs),
  }

  return { gameEntry, blunders }
}

function applyUciMove(fen: string, uci: string): { fen: string; san: string; from: Key; to: Key } | null {
  try {
    const chess = new Chess(fen)
    const from = uci.slice(0, 2)
    const to = uci.slice(2, 4)
    const promotion = uci.length > 4 ? uci[4] : undefined
    const mv = chess.move({ from, to, promotion })
    if (!mv) return null
    return {
      fen: chess.fen(),
      san: mv.san,
      from: mv.from as Key,
      to: mv.to as Key,
    }
  } catch {
    return null
  }
}

function bracketToRange(b: RatingBracket): { min?: number; max?: number } {
  if (b === '900-1200') return { min: 900, max: 1200 }
  if (b === '1200-1500') return { min: 1200, max: 1500 }
  if (b === '1500-1900') return { min: 1500, max: 1900 }
  return {}
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings)
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadThemeMode)
  const [explainCache, setExplainCache] = useState<Record<string, ExplainResponse>>(loadExplainCache)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [progress, setProgress] = useState<ProgressData>(EMPTY_PROGRESS)

  const [appMode, setAppMode] = useState<'review' | 'drill' | 'puzzles' | 'endgame'>('review')
  const [sidebarTab, setSidebarTab] = useState<'moves' | 'explorer'>('moves')

  const [game, setGame] = useState<AnalyzeGameResponse>(createInitialGame)
  const [activeNodeId, setActiveNodeId] = useState<string>('root')
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')

  const [isImportOpen, setIsImportOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isStatsOpen, setIsStatsOpen] = useState(false)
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

  // Active Review Mode state
  const [activeReviewEnabled, setActiveReviewEnabled] = useState(false)
  const [activeReviewSolvedIds, setActiveReviewSolvedIds] = useState<Record<string, boolean>>({})
  const [activeReviewFeedback, setActiveReviewFeedback] = useState<{
    kind: 'info' | 'success' | 'retry'
    text: string
  } | null>(null)
  const [activeReviewHintShapes, setActiveReviewHintShapes] = useState<DrawShape[]>([])
  const [reviewResetKey, setReviewResetKey] = useState(0)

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
  const [drillPathIds, setDrillPathIds] = useState<string[]>([])
  const [drillReplayIdx, setDrillReplayIdx] = useState<number | null>(null)
  const [isExplainingDrillMove, setIsExplainingDrillMove] = useState(false)
  const [drillExplainText, setDrillExplainText] = useState<string | null>(null)
  const [drillExplainModel, setDrillExplainModel] = useState<string | null>(null)
  const [drillExplainError, setDrillExplainError] = useState<string | null>(null)
  const [drillResetKey, setDrillResetKey] = useState(0)
  const [isParsingDrill, setIsParsingDrill] = useState(false)
  const [drillParseError, setDrillParseError] = useState<string | null>(null)
  const drillReplyTimerRef = useRef<number | null>(null)
  const drillBranchCursorRef = useRef(0)

  // Puzzles Tab state (My Blunders + Tactics Trainer)
  const [puzzlesSubTab, setPuzzlesSubTab] = useState<'blunders' | 'tactics'>('tactics')
  const [puzzleStatus, setPuzzleStatus] = useState<PuzzleStatusResponse | null>(null)
  const [isSyncingPuzzles, setIsSyncingPuzzles] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)

  const [activeBlunderId, setActiveBlunderId] = useState<string | null>(null)
  const [blunderStatus, setBlunderStatus] = useState<'idle' | 'playing' | 'wrong' | 'solved'>('idle')
  const [blunderFeedback, setBlunderFeedback] = useState(
    'Select a saved mistake/blunder below and find the best move.'
  )
  const [blunderShapes, setBlunderShapes] = useState<DrawShape[]>([])
  const [blunderResetKey, setBlunderResetKey] = useState(0)

  const [ratingBracket, setRatingBracket] = useState<RatingBracket>('all')
  const [themeFilter, setThemeFilter] = useState<string>('all')
  const [activeTactic, setActiveTactic] = useState<TacticPuzzle | null>(null)
  const [tacticFen, setTacticFen] = useState<string>(INITIAL_FEN)
  const [tacticLastMove, setTacticLastMove] = useState<[Key, Key] | undefined>(undefined)
  const [tacticOrientation, setTacticOrientation] = useState<'white' | 'black'>('white')
  const [tacticStepIdx, setTacticStepIdx] = useState(1)
  const [tacticStatus, setTacticStatus] = useState<'idle' | 'playing' | 'wrong' | 'solved'>('idle')
  const [tacticFeedback, setTacticFeedback] = useState('Click Next Puzzle to start solving tactics.')
  const [tacticShapes, setTacticShapes] = useState<DrawShape[]>([])
  const [tacticResetKey, setTacticResetKey] = useState(0)
  const [isLoadingTactic, setIsLoadingTactic] = useState(false)
  const [tacticError, setTacticError] = useState<string | null>(null)
  const tacticTimerRef = useRef<number | null>(null)

  // Endgame Lab state
  const [activeEndgameId, setActiveEndgameId] = useState<string>(ENDGAME_LESSONS[0].id)
  const [endgameFen, setEndgameFen] = useState<string>(ENDGAME_LESSONS[0].fen)
  const [endgameLastMove, setEndgameLastMove] = useState<[Key, Key] | undefined>(undefined)
  const [endgameStatus, setEndgameStatus] = useState<'playing' | 'won' | 'drawn' | 'lost'>('playing')
  const [endgameFeedback, setEndgameFeedback] = useState(
    `Your turn as ${ENDGAME_LESSONS[0].playerColor} — achieve a ${ENDGAME_LESSONS[0].goal}.`
  )
  const [endgameMoveCount, setEndgameMoveCount] = useState(0)
  const [endgameHistory, setEndgameHistory] = useState<
    Array<{ fen: string; san?: string; lastMove?: [Key, Key] }>
  >(() => [{ fen: ENDGAME_LESSONS[0].fen }])
  const [endgameReplayIdx, setEndgameReplayIdx] = useState<number | null>(null)
  const [isEndgameDeepDiving, setIsEndgameDeepDiving] = useState(false)
  const [endgameDeepDiveText, setEndgameDeepDiveText] = useState<string | null>(null)
  const [endgameDeepDiveModel, setEndgameDeepDiveModel] = useState<string | null>(null)
  const [endgameDeepDiveError, setEndgameDeepDiveError] = useState<string | null>(null)
  const [isEndgameThinking, setIsEndgameThinking] = useState(false)
  const [endgameResetKey, setEndgameResetKey] = useState(0)

  const selectedOpeningMeta = useMemo(() => {
    const customMatch = customRepertoires.find((r) => r.id === activeOpeningId)
    if (customMatch) return customMatch
    return PRESET_OPENINGS.find((p) => p.id === activeOpeningId) || PRESET_OPENINGS[0]
  }, [activeOpeningId, customRepertoires])

  const activePresetOpening = useMemo(() => {
    const selectedPreset = PRESET_OPENINGS.find((p) => p.id === activeOpeningId)
    if (selectedPreset) return selectedPreset
    return findOpeningTheory(
      selectedOpeningMeta && 'eco' in selectedOpeningMeta ? selectedOpeningMeta.eco : null,
      activeOpeningName || drillTree?.opening?.name
    )
  }, [activeOpeningId, activeOpeningName, drillTree?.opening?.name, selectedOpeningMeta])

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
    const refreshBackendState = () => {
      fetchHealth()
        .then((h) => {
          setHealth(h)
          setGlobalError((prev) =>
            prev && prev.includes('Cannot reach the local API server') ? null : prev
          )
        })
        .catch(() => setHealth(null))
      fetchProgress()
        .then((p) => setProgress(p))
        .catch(() => {})
      fetchPuzzlesStatus()
        .then((st) => setPuzzleStatus(st))
        .catch(() => {})
    }
    refreshBackendState()
    window.addEventListener('focus', refreshBackendState)
    return () => window.removeEventListener('focus', refreshBackendState)
  }, [])

  useEffect(() => {
    return () => {
      if (drillReplyTimerRef.current) window.clearTimeout(drillReplyTimerRef.current)
      if (tacticTimerRef.current) window.clearTimeout(tacticTimerRef.current)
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

  const persistProgress = useCallback(async (updater: (prev: ProgressData) => ProgressData) => {
    let nextSnapshot: ProgressData | null = null
    setProgress((prev) => {
      nextSnapshot = updater(prev)
      return nextSnapshot
    })
    if (nextSnapshot) {
      try {
        const saved = await saveProgress(nextSnapshot)
        setProgress(saved)
      } catch {
        // ignore transient save error
      }
    }
  }, [])

  const activeNode: MoveNode = game.nodes[activeNodeId] || game.nodes[game.root_id]
  const isRoot = activeNode.id === game.root_id

  const activePathIds = useMemo(
    () => getActiveBranchPath(game.nodes, game.root_id, activeNode.id),
    [game.nodes, game.root_id, activeNode.id]
  )

  const activeReviewChallenge = useMemo(() => {
    if (appMode !== 'review' || !activeReviewEnabled || isRoot || Boolean(explainData)) {
      return false
    }
    const cls = activeNode.classification
    if (cls !== 'Mistake' && cls !== 'Miss' && cls !== 'Blunder') {
      return false
    }
    return !activeReviewSolvedIds[activeNode.id]
  }, [activeNode.classification, activeNode.id, activeReviewEnabled, activeReviewSolvedIds, appMode, explainData, isRoot])

  const selectNode = useCallback((nodeId: string) => {
    setActiveNodeId(nodeId)
    setExplainData(null)
    setExplainStepIndex(0)
    setExplainError(null)
    setActiveReviewFeedback(null)
    setActiveReviewHintShapes([])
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
        setActiveReviewSolvedIds({})
        setActiveReviewFeedback(null)
        setActiveReviewHintShapes([])
        setIsImportOpen(false)

        // Persist game history + extracted blunder puzzles to backend/data/progress.json
        const { gameEntry, blunders } = extractPhaseAndBlunders(res)
        if (gameEntry || blunders.length > 0) {
          recordGameProgress({ game: gameEntry, blunders })
            .then((updated) => setProgress(updated))
            .catch(() => {})
        }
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

  const handleActiveReviewMove = useCallback(
    async (uci: string) => {
      if (!activeNode.parent_id) return
      const parentNode = game.nodes[activeNode.parent_id]
      if (!parentNode) return

      if (uci === activeNode.uci) {
        setActiveReviewFeedback({
          kind: 'retry',
          text: `That's the ${activeNode.classification} played in the game — try finding a stronger move!`,
        })
        setReviewResetKey((k) => k + 1)
        return
      }

      if (uci === activeNode.best_move_uci) {
        setActiveReviewSolvedIds((prev) => ({ ...prev, [activeNode.id]: true }))
        setActiveReviewHintShapes([])
        setActiveReviewFeedback({
          kind: 'success',
          text: `Spot on! ${activeNode.best_move_san || uci} was Stockfish's best move.`,
        })
        return
      }

      setIsBranching(true)
      try {
        const evalNode = await analyzeBranch({
          parent_fen: parentNode.fen,
          move_uci: uci,
          parent_id: parentNode.id,
          parent_ply: parentNode.ply,
          parent_is_book: parentNode.is_book,
          depth: settings.engineDepth,
        })
        if (evalNode.win_loss <= 6.0) {
          setActiveReviewSolvedIds((prev) => ({ ...prev, [activeNode.id]: true }))
          setActiveReviewHintShapes([])
          setActiveReviewFeedback({
            kind: 'success',
            text: `Nice find! ${evalNode.san} is ${evalNode.classification} (${evalNode.win_loss.toFixed(1)}% drop).`,
          })
        } else {
          setActiveReviewFeedback({
            kind: 'retry',
            text: `${evalNode.san} is still a ${evalNode.classification} (${evalNode.win_loss.toFixed(1)}% drop) — try again or use Hint.`,
          })
          setReviewResetKey((k) => k + 1)
        }
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : 'Failed to evaluate Active Review move.')
        setReviewResetKey((k) => k + 1)
      } finally {
        setIsBranching(false)
      }
    },
    [activeNode, game.nodes, settings.engineDepth]
  )

  const handleUserMove = useCallback(
    (uci: string) => {
      if (activeReviewChallenge) {
        void handleActiveReviewMove(uci)
        return
      }
      void playMoveFromNode(activeNode.id, uci)
    },
    [activeNode.id, activeReviewChallenge, handleActiveReviewMove, playMoveFromNode]
  )

  const handleActiveReviewHint = useCallback(() => {
    const sq = parseUciSquares(activeNode.best_move_uci)
    if (!sq) return
    setActiveReviewHintShapes([{ orig: sq.from, brush: 'yellow' }])
  }, [activeNode.best_move_uci])

  const handleActiveReviewReveal = useCallback(() => {
    setActiveReviewSolvedIds((prev) => ({ ...prev, [activeNode.id]: true }))
    setActiveReviewHintShapes([])
    setActiveReviewFeedback({
      kind: 'info',
      text: `Revealed: best was ${activeNode.best_move_san || activeNode.best_move_uci}.`,
    })
  }, [activeNode.best_move_san, activeNode.best_move_uci, activeNode.id])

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
    async (mode: 'default' | 'opening_idea' | 'book_move' = 'default') => {
      if (isRoot || !activeNode.parent_id || !activeNode.uci) return
      const parentNode = game.nodes[activeNode.parent_id]
      if (!parentNode) return

      const effectiveMode =
        mode === 'default' && activeNode.classification === 'Book' ? 'book_move' : mode
      const cacheKey = `${parentNode.fen}::${activeNode.uci}::${effectiveMode}`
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
            opening_eco: activeNode.opening_eco || game.opening?.eco || null,
            explain_mode: effectiveMode,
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
      game.opening?.eco,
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
    if (appMode === 'drill') {
      setDrillReplayIdx((prev) => {
        const cur = prev ?? Math.max(0, drillPathIds.length - 1)
        return cur > 0 ? cur - 1 : 0
      })
      return
    }
    if (appMode === 'endgame') {
      if (endgameStatus === 'playing') return
      setEndgameReplayIdx((prev) => {
        const cur = prev ?? Math.max(0, endgameHistory.length - 1)
        return cur > 0 ? cur - 1 : 0
      })
      return
    }
    if (appMode !== 'review') return
    if (explainData) {
      setExplainStepIndex((i) => Math.max(0, i - 1))
      return
    }
    if (activeNode.parent_id) {
      selectNode(activeNode.parent_id)
    }
  }, [
    activeNode.parent_id,
    appMode,
    drillPathIds.length,
    endgameHistory.length,
    endgameStatus,
    explainData,
    selectNode,
  ])

  const goNext = useCallback(() => {
    if (appMode === 'drill') {
      setDrillReplayIdx((prev) => {
        if (prev === null) return null
        const next = prev + 1
        return next >= drillPathIds.length - 1 ? null : next
      })
      return
    }
    if (appMode === 'endgame') {
      if (endgameStatus === 'playing') return
      setEndgameReplayIdx((prev) => {
        if (prev === null) return null
        const next = prev + 1
        return next >= endgameHistory.length - 1 ? null : next
      })
      return
    }
    if (appMode !== 'review') return
    if (explainData) {
      setExplainStepIndex((i) => Math.min(explainData.steps.length, i + 1))
      return
    }
    if (activeNode.children.length > 0) {
      selectNode(activeNode.children[0])
    }
  }, [
    activeNode.children,
    appMode,
    drillPathIds.length,
    endgameHistory.length,
    endgameStatus,
    explainData,
    selectNode,
  ])

  const goFirst = useCallback(() => {
    if (appMode === 'drill') {
      setDrillReplayIdx(drillPathIds.length > 1 ? 0 : null)
      return
    }
    if (appMode === 'endgame' && endgameStatus !== 'playing') {
      setEndgameReplayIdx(endgameHistory.length > 1 ? 0 : null)
      return
    }
    if (appMode === 'review' && !explainData) selectNode(game.root_id)
  }, [appMode, drillPathIds.length, endgameHistory.length, endgameStatus, explainData, game.root_id, selectNode])

  const goLast = useCallback(() => {
    if (appMode === 'drill') {
      setDrillReplayIdx(null)
      return
    }
    if (appMode === 'endgame' && endgameStatus !== 'playing') {
      setEndgameReplayIdx(null)
      return
    }
    if (appMode !== 'review' || explainData) return
    const lastId = activePathIds[activePathIds.length - 1]
    if (lastId) selectNode(lastId)
  }, [activePathIds, appMode, endgameStatus, explainData, selectNode])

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
        } else if (appMode === 'drill') {
          setDrillColor((c) => (c === 'white' ? 'black' : 'white'))
        } else if (appMode === 'puzzles' && puzzlesSubTab === 'tactics') {
          setTacticOrientation((o) => (o === 'white' ? 'black' : 'white'))
        }
      } else if (e.key === 'Escape') {
        if (explainData) {
          setExplainData(null)
          setExplainStepIndex(0)
        }
        setIsImportOpen(false)
        setIsSettingsOpen(false)
        setIsStatsOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [appMode, explainData, goFirst, goLast, goNext, goPrev, puzzlesSubTab])

  // ================= OPENING DRILL HANDLERS =================
  const beginLineFromRoot = useCallback(
    (tree: ParsePgnTreeResponse, color: 'white' | 'black') => {
      if (drillReplyTimerRef.current) {
        window.clearTimeout(drillReplyTimerRef.current)
      }
      setDrillShapes([])
      setDrillNodeId(tree.root_id)
      setDrillPlayedSan([])
      setDrillPathIds([tree.root_id])
      setDrillReplayIdx(null)
      setDrillExplainText(null)
      setDrillExplainModel(null)
      setDrillExplainError(null)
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
            setDrillPathIds([tree.root_id, oppNode.id])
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
      setDrillPathIds((prev) => [...prev, matched.id])
      setDrillReplayIdx(null)
      setDrillExplainText(null)
      setDrillExplainError(null)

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
        setDrillPathIds((prev) => [...prev, oppNode.id])
        setDrillReplayIdx(null)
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

  const handleExplainDrillMove = useCallback(async () => {
    if (!drillTree || drillPathIds.length < 2) return
    const activePly = drillReplayIdx ?? drillPathIds.length - 1
    if (activePly < 1 || activePly >= drillPathIds.length) return
    const parentNode = drillTree.nodes[drillPathIds[activePly - 1]]
    const targetNode = drillTree.nodes[drillPathIds[activePly]]
    if (!parentNode || !targetNode || !targetNode.uci) return

    setIsExplainingDrillMove(true)
    setDrillExplainError(null)
    try {
      const res = await explainMove(
        {
          fen_before: parentNode.fen,
          move_uci: targetNode.uci,
          fen_after: targetNode.fen,
          classification: 'Book',
          depth: 14,
          opening_name: activeOpeningName || drillTree.opening?.name || null,
          opening_eco: activePresetOpening?.eco || drillTree.opening?.eco || null,
          move_history_san: drillPlayedSan.slice(0, activePly),
          explain_mode: 'book_move',
        },
        settings.geminiApiKey
      )
      setDrillExplainText(res.explanation)
      setDrillExplainModel(res.model)
    } catch (err) {
      setDrillExplainError(err instanceof Error ? err.message : 'Explain request failed.')
    } finally {
      setIsExplainingDrillMove(false)
    }
  }, [
    activeOpeningName,
    activePresetOpening?.eco,
    drillPathIds,
    drillPlayedSan,
    drillReplayIdx,
    drillTree,
    settings.geminiApiKey,
  ])

  // ================= PUZZLES TAB (BLUNDERS + TACTICS) HANDLERS =================
  const selectBlunderPuzzle = useCallback((bp: BlunderPuzzle) => {
    setActiveBlunderId(bp.id)
    setBlunderShapes([])
    setBlunderStatus('playing')
    setBlunderFeedback(
      `Find a better move than ${bp.badMoveSan} for ${bp.moverColor === 'w' ? 'White' : 'Black'}.`
    )
    setBlunderResetKey((k) => k + 1)
  }, [])

  const handleBlunderUserMove = useCallback(
    (uci: string) => {
      const bp = progress.blunderPuzzles.find((b) => b.id === activeBlunderId)
      if (!bp || blunderStatus === 'solved') {
        setBlunderResetKey((k) => k + 1)
        return
      }
      const after = applyUciMove(bp.fen, uci)
      const isMate = after ? new Chess(after.fen).isCheckmate() : false

      if (uci === bp.bestMoveUci || isMate) {
        const nextCount = bp.solvedCount + 1
        setBlunderStatus('solved')
        setBlunderShapes([])
        setBlunderFeedback(
          nextCount >= 2
            ? `Solved (${bp.bestMoveSan})! Mastered (${nextCount}/2).`
            : `Solved (${bp.bestMoveSan})! 1 more solve to Master.`
        )
        void persistProgress((prev) => ({
          ...prev,
          blunderPuzzles: prev.blunderPuzzles.map((item) =>
            item.id === bp.id ? { ...item, solvedCount: item.solvedCount + 1 } : item
          ),
        }))
        return
      }

      setBlunderStatus('wrong')
      setBlunderFeedback(
        uci === bp.badMoveUci
          ? `That was the ${bp.classification} played in your game — try again!`
          : 'Not the best move — try again or use Hint / Solution.'
      )
      setBlunderResetKey((k) => k + 1)
    },
    [activeBlunderId, blunderStatus, persistProgress, progress.blunderPuzzles]
  )

  const handleDeleteBlunder = useCallback(
    (id: string) => {
      void persistProgress((prev) => {
        const next = prev.blunderPuzzles.filter((b) => b.id !== id)
        return { ...prev, blunderPuzzles: next }
      })
      if (activeBlunderId === id) {
        const remaining = progress.blunderPuzzles.filter((b) => b.id !== id)
        if (remaining[0]) {
          selectBlunderPuzzle(remaining[0])
        } else {
          setActiveBlunderId(null)
          setBlunderStatus('idle')
          setBlunderFeedback('No saved blunders remaining.')
        }
      }
    },
    [activeBlunderId, persistProgress, progress.blunderPuzzles, selectBlunderPuzzle]
  )

  const handleNextBlunder = useCallback(() => {
    const list = progress.blunderPuzzles
    if (list.length === 0) return
    const unmastered = list.filter((b) => b.solvedCount < 2 && b.id !== activeBlunderId)
    const pool = unmastered.length > 0 ? unmastered : list.filter((b) => b.id !== activeBlunderId)
    const nextBp = pool[0] || list[0]
    selectBlunderPuzzle(nextBp)
  }, [activeBlunderId, progress.blunderPuzzles, selectBlunderPuzzle])

  const startLoadedTactic = useCallback((puzzle: TacticPuzzle) => {
    if (tacticTimerRef.current) window.clearTimeout(tacticTimerRef.current)
    setActiveTactic(puzzle)
    setTacticShapes([])
    setTacticError(null)
    setTacticFen(puzzle.fen)
    setTacticLastMove(undefined)

    // Lichess puzzles store FEN before moves[0] (opponent's setup move).
    // Play moves[0] automatically after a short beat so the player sees the threat.
    const setupUci = puzzle.moves[0]
    const setupApplied = setupUci ? applyUciMove(puzzle.fen, setupUci) : null
    if (!setupApplied) {
      const side = new Chess(puzzle.fen).turn() === 'w' ? 'white' : 'black'
      setTacticOrientation(side)
      setTacticStepIdx(0)
      setTacticStatus('playing')
      setTacticFeedback(`Find the best move for ${side === 'white' ? 'White' : 'Black'}!`)
      return
    }

    const playerSide = new Chess(setupApplied.fen).turn() === 'w' ? 'white' : 'black'
    setTacticOrientation(playerSide)
    setTacticStepIdx(1)
    setTacticStatus('playing')
    setTacticFeedback(`Opponent played ${setupApplied.san} — find the tactic!`)

    tacticTimerRef.current = window.setTimeout(() => {
      setTacticFen(setupApplied.fen)
      setTacticLastMove([setupApplied.from, setupApplied.to])
      setTacticResetKey((k) => k + 1)
    }, 240)
  }, [])

  const loadNextTactic = useCallback(
    async (overrideBracket?: RatingBracket, overrideTheme?: string) => {
      const b = overrideBracket ?? ratingBracket
      const t = overrideTheme ?? themeFilter
      const { min, max } = bracketToRange(b)
      setIsLoadingTactic(true)
      setTacticError(null)
      try {
        const puzzle = await fetchRandomPuzzle({ minRating: min, maxRating: max, theme: t })
        startLoadedTactic(puzzle)
      } catch (err) {
        setTacticError(err instanceof Error ? err.message : 'Failed to load tactic puzzle.')
      } finally {
        setIsLoadingTactic(false)
      }
    },
    [ratingBracket, startLoadedTactic, themeFilter]
  )

  const loadDailyTactic = useCallback(async () => {
    setIsLoadingTactic(true)
    setTacticError(null)
    try {
      const puzzle = await fetchDailyPuzzle()
      startLoadedTactic(puzzle)
    } catch (err) {
      setTacticError(err instanceof Error ? err.message : 'Failed to load Lichess Daily puzzle.')
    } finally {
      setIsLoadingTactic(false)
    }
  }, [startLoadedTactic])

  const handleSyncPuzzles = useCallback(async () => {
    setIsSyncingPuzzles(true)
    setSyncError(null)
    try {
      const res = await syncLichessPuzzles()
      setPuzzleStatus({ count: res.count, synced: res.synced, source: res.source })
      await loadNextTactic()
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to download Lichess puzzles.')
    } finally {
      setIsSyncingPuzzles(false)
    }
  }, [loadNextTactic])

  const handleTacticUserMove = useCallback(
    (uci: string) => {
      if (!activeTactic || tacticStatus === 'solved') {
        setTacticResetKey((k) => k + 1)
        return
      }
      const expectedUci = activeTactic.moves[tacticStepIdx]
      const applied = applyUciMove(tacticFen, uci)
      if (!applied) {
        setTacticResetKey((k) => k + 1)
        return
      }
      const isMate = new Chess(applied.fen).isCheckmate()

      if (uci !== expectedUci && !isMate) {
        setTacticStatus('wrong')
        setTacticFeedback('Not the tactical solution — try again!')
        setTacticResetKey((k) => k + 1)
        return
      }

      setTacticShapes([])
      setTacticFen(applied.fen)
      setTacticLastMove([applied.from, applied.to])

      const nextIdx = tacticStepIdx + 1
      if (isMate || nextIdx >= activeTactic.moves.length) {
        setTacticStatus('solved')
        setTacticFeedback('Puzzle solved! Click Next Puzzle to continue.')
        if (!progress.solvedTacticIds.includes(activeTactic.id)) {
          void persistProgress((prev) =>
            prev.solvedTacticIds.includes(activeTactic.id)
              ? prev
              : { ...prev, solvedTacticIds: [...prev.solvedTacticIds, activeTactic.id] }
          )
        }
        return
      }

      const oppReplyUci = activeTactic.moves[nextIdx]
      const oppApplied = applyUciMove(applied.fen, oppReplyUci)
      if (!oppApplied) {
        setTacticStatus('solved')
        setTacticFeedback('Puzzle solved!')
        return
      }

      setTacticFeedback(`Correct (${applied.san})! Keep going…`)
      if (tacticTimerRef.current) window.clearTimeout(tacticTimerRef.current)
      tacticTimerRef.current = window.setTimeout(() => {
        setTacticFen(oppApplied.fen)
        setTacticLastMove([oppApplied.from, oppApplied.to])
        setTacticStepIdx(nextIdx + 1)
        setTacticStatus('playing')
        setTacticFeedback(`Opponent played ${oppApplied.san}. Find the follow-up!`)
      }, 300)
    },
    [activeTactic, persistProgress, progress.solvedTacticIds, tacticFen, tacticStatus, tacticStepIdx]
  )

  const handleTacticHint = useCallback(() => {
    if (!activeTactic) return
    const expected = activeTactic.moves[tacticStepIdx]
    const sq = parseUciSquares(expected)
    if (!sq) return
    setTacticShapes([{ orig: sq.from, brush: 'yellow' }])
  }, [activeTactic, tacticStepIdx])

  const handleTacticShowSolution = useCallback(() => {
    if (!activeTactic) return
    const expected = activeTactic.moves[tacticStepIdx]
    const sq = parseUciSquares(expected)
    if (!sq) return
    setTacticShapes([{ orig: sq.from, dest: sq.to, brush: 'green' }])
  }, [activeTactic, tacticStepIdx])

  // ================= ENDGAME LAB HANDLERS =================
  const startEndgameLesson = useCallback((lesson: EndgameLesson) => {
    setActiveEndgameId(lesson.id)
    setEndgameFen(lesson.fen)
    setEndgameLastMove(undefined)
    setEndgameStatus('playing')
    setEndgameMoveCount(0)
    setEndgameHistory([{ fen: lesson.fen }])
    setEndgameReplayIdx(null)
    setEndgameDeepDiveText(null)
    setEndgameDeepDiveModel(null)
    setEndgameDeepDiveError(null)
    setIsEndgameThinking(false)
    setEndgameFeedback(
      `Your turn as ${lesson.playerColor} — achieve a ${lesson.goal}.`
    )
    setEndgameResetKey((k) => k + 1)
  }, [])

  const recordEndgameAttempt = useCallback(
    (lessonId: string, completed: boolean, resultText: string) => {
      void persistProgress((prev) => {
        const existing = prev.endgameProgress[lessonId]
        return {
          ...prev,
          endgameProgress: {
            ...prev.endgameProgress,
            [lessonId]: {
              completed: Boolean(existing?.completed || completed),
              attempts: (existing?.attempts || 0) + 1,
              bestResult: existing?.completed ? existing.bestResult : resultText,
              updatedAt: Date.now(),
            },
          },
        }
      })
    },
    [persistProgress]
  )

  const handleEndgameUserMove = useCallback(
    async (uci: string) => {
      if (endgameStatus !== 'playing' || isEndgameThinking) {
        setEndgameResetKey((k) => k + 1)
        return
      }
      const lesson = ENDGAME_LESSONS.find((l) => l.id === activeEndgameId) || ENDGAME_LESSONS[0]
      const applied = applyUciMove(endgameFen, uci)
      if (!applied) {
        setEndgameResetKey((k) => k + 1)
        return
      }

      const nextMoves = endgameMoveCount + 1
      setEndgameFen(applied.fen)
      setEndgameLastMove([applied.from, applied.to])
      setEndgameMoveCount(nextMoves)
      setEndgameHistory((prev) => [
        ...prev,
        { fen: applied.fen, san: applied.san, lastMove: [applied.from, applied.to] },
      ])
      setEndgameReplayIdx(null)
      setEndgameDeepDiveText(null)
      setEndgameDeepDiveError(null)

      const boardAfterUser = new Chess(applied.fen)
      if (boardAfterUser.isCheckmate()) {
        const won = lesson.goal === 'win'
        setEndgameStatus(won ? 'won' : 'drawn')
        setEndgameFeedback('Checkmate! You converted the endgame cleanly.')
        recordEndgameAttempt(lesson.id, true, 'Checkmate')
        return
      }
      if (boardAfterUser.isDraw()) {
        if (lesson.goal === 'draw') {
          setEndgameStatus('drawn')
          setEndgameFeedback('Draw achieved! You held the theoretical draw.')
          recordEndgameAttempt(lesson.id, true, 'Draw held')
        } else {
          setEndgameStatus('lost')
          setEndgameFeedback('Game drawn — try again to convert this winning endgame.')
          recordEndgameAttempt(lesson.id, false, 'Stalemate / Draw')
        }
        return
      }

      setIsEndgameThinking(true)
      try {
        const res = await analyzePosition({ fen: applied.fen, depth: 14 })
        if (!res.best_move_uci) {
          setEndgameStatus('drawn')
          setEndgameFeedback('Game ended.')
          return
        }
        const replyApplied = applyUciMove(applied.fen, res.best_move_uci)
        if (!replyApplied) return
        setEndgameFen(replyApplied.fen)
        setEndgameLastMove([replyApplied.from, replyApplied.to])
        setEndgameHistory((prev) => [
          ...prev,
          {
            fen: replyApplied.fen,
            san: replyApplied.san,
            lastMove: [replyApplied.from, replyApplied.to],
          },
        ])

        const boardAfterEngine = new Chess(replyApplied.fen)
        if (boardAfterEngine.isCheckmate()) {
          setEndgameStatus('lost')
          setEndgameFeedback('Stockfish delivered checkmate. Click Restart Position to try again.')
          recordEndgameAttempt(lesson.id, false, 'Lost')
          return
        }
        if (boardAfterEngine.isDraw()) {
          if (lesson.goal === 'draw') {
            setEndgameStatus('drawn')
            setEndgameFeedback('Draw achieved! You held the theoretical draw.')
            recordEndgameAttempt(lesson.id, true, 'Draw held')
          } else {
            setEndgameStatus('lost')
            setEndgameFeedback('Game drawn — try again to win this endgame.')
            recordEndgameAttempt(lesson.id, false, 'Draw')
          }
          return
        }

        // In Draw-goal exercises, if player holds within +/-0.50 pawns for 16+ moves, award completion
        if (
          lesson.goal === 'draw' &&
          nextMoves >= 16 &&
          res.eval_mate === null &&
          res.eval_cp !== null &&
          Math.abs(res.eval_cp) <= 55
        ) {
          setEndgameStatus('drawn')
          setEndgameFeedback('Draw held! Your defense neutralized the position cleanly.')
          recordEndgameAttempt(lesson.id, true, 'Draw held')
          return
        }

        setEndgameFeedback(`Stockfish played ${replyApplied.san}. Your turn!`)
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : 'Stockfish failed to respond.')
      } finally {
        setIsEndgameThinking(false)
      }
    },
    [activeEndgameId, endgameFen, endgameMoveCount, endgameStatus, isEndgameThinking, recordEndgameAttempt]
  )

  const handleEndgameDeepDive = useCallback(async () => {
    const lesson = ENDGAME_LESSONS.find((l) => l.id === activeEndgameId) || ENDGAME_LESSONS[0]
    const activePly = endgameReplayIdx ?? Math.max(0, endgameHistory.length - 1)
    const entry = endgameHistory[activePly] || { fen: endgameFen }
    const historySan = endgameHistory
      .slice(1, activePly + 1)
      .map((h) => h.san)
      .filter((s): s is string => Boolean(s))

    setIsEndgameDeepDiving(true)
    setEndgameDeepDiveError(null)
    try {
      const res = await explainMove(
        {
          fen_before: entry.fen,
          depth: 14,
          endgame_title: lesson.title,
          endgame_goal: lesson.goal,
          move_history_san: historySan,
          explain_mode: 'endgame',
        },
        settings.geminiApiKey
      )
      setEndgameDeepDiveText(res.explanation)
      setEndgameDeepDiveModel(res.model)
    } catch (err) {
      setEndgameDeepDiveError(err instanceof Error ? err.message : 'Explain request failed.')
    } finally {
      setIsEndgameDeepDiving(false)
    }
  }, [activeEndgameId, endgameFen, endgameHistory, endgameReplayIdx, settings.geminiApiKey])

  // Determine board state for active mode
  const reviewBoardState = useMemo(() => {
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
        shapes.push({ orig: nextStep.from_sq as Key, dest: nextStep.to_sq as Key, brush: 'yellow' })
      } else if (step) {
        shapes.push({ orig: step.from_sq as Key, dest: step.to_sq as Key, brush: 'green' })
      }
      return { fen, lastMove: lastMv, arrows: shapes }
    }

    if (activeReviewChallenge && activeNode.parent_id && game.nodes[activeNode.parent_id]) {
      const parent = game.nodes[activeNode.parent_id]
      const parentLast: [Key, Key] | undefined =
        parent.from_sq && parent.to_sq
          ? [parent.from_sq as Key, parent.to_sq as Key]
          : undefined
      return {
        fen: parent.fen,
        lastMove: parentLast,
        arrows: activeReviewHintShapes,
      }
    }

    const lastMv: [Key, Key] | undefined =
      activeNode.from_sq && activeNode.to_sq
        ? [activeNode.from_sq as Key, activeNode.to_sq as Key]
        : undefined
    const shapes: DrawShape[] = []
    if (settings.showBestArrow) {
      const nextBest = parseUciSquares(activeNode.pv_uci[0])
      if (nextBest) {
        shapes.push({ orig: nextBest.from, dest: nextBest.to, brush: 'green' })
      }
    }
    return { fen: activeNode.fen, lastMove: lastMv, arrows: shapes }
  }, [
    activeNode,
    activeReviewChallenge,
    activeReviewHintShapes,
    explainData,
    explainStepIndex,
    game.nodes,
    settings.showBestArrow,
  ])

  const drillActivePly =
    drillReplayIdx !== null && drillReplayIdx < drillPathIds.length
      ? drillReplayIdx
      : Math.max(0, drillPathIds.length - 1)
  const isDrillReplaying =
    drillReplayIdx !== null && drillReplayIdx < Math.max(0, drillPathIds.length - 1)
  const drillDisplayedId = drillPathIds[drillActivePly] || drillNodeId
  const drillCurrentNode = drillTree?.nodes[drillDisplayedId]
  const drillBoardFen = drillCurrentNode?.fen || INITIAL_FEN
  const drillLastMove: [Key, Key] | undefined =
    drillCurrentNode?.from_sq && drillCurrentNode?.to_sq
      ? [drillCurrentNode.from_sq as Key, drillCurrentNode.to_sq as Key]
      : undefined

  const activeBlunder = progress.blunderPuzzles.find((b) => b.id === activeBlunderId) || null
  const activeEndgame =
    ENDGAME_LESSONS.find((l) => l.id === activeEndgameId) || ENDGAME_LESSONS[0]
  const endgameMoveHistorySan = useMemo(
    () =>
      endgameHistory
        .slice(1)
        .map((h) => h.san)
        .filter((s): s is string => Boolean(s)),
    [endgameHistory]
  )
  const endgameActivePly =
    endgameReplayIdx !== null && endgameReplayIdx < endgameHistory.length
      ? endgameReplayIdx
      : Math.max(0, endgameHistory.length - 1)
  const endgameDisplay = endgameHistory[endgameActivePly] || {
    fen: endgameFen,
    lastMove: endgameLastMove,
  }

  const whiteName =
    game.headers.White && game.headers.White !== '?' ? game.headers.White : 'White'
  const blackName =
    game.headers.Black && game.headers.Black !== '?' ? game.headers.Black : 'Black'

  return (
    <div className="min-h-screen app-canvas text-[#231f1c] dark:text-[#ebe6df] flex flex-col">
      {/* Top Navbar */}
      <header className="h-14 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] bg-[#ffffff]/95 dark:bg-[#1c1a18] px-4 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#231f1c] dark:bg-[#262320] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.1)] flex items-center justify-center text-[#f5f2ed] dark:text-[#ebe6df] font-semibold text-base shrink-0">
            ♞
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-[#231f1c] dark:text-[#ebe6df]">
                SanjaliReviews
              </h1>
              <span className="hidden lg:inline-block text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/5 text-[#6d655d] dark:text-[#b5ada3]">
                Game Review
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-[#6d655d] dark:text-[#9c948b] truncate">
              Stockfish {health?.stockfish_ready ? 'Ready' : 'Checking'} · Gemini{' '}
              {health?.gemini_model || 'gemini-3.6-flash'}
            </p>
          </div>
        </div>

        {/* Mode Switcher: Game Review | Opening Drill | Puzzles | Endgame Lab */}
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] overflow-x-auto">
          <button
            type="button"
            onClick={() => setAppMode('review')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer shrink-0 ${
              appMode === 'review'
                ? 'bg-[#4e7357] text-[#f4f6f4]'
                : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Game Review</span>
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
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer shrink-0 ${
              appMode === 'drill'
                ? 'bg-[#4e7357] text-[#f4f6f4]'
                : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Opening Drill</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAppMode('puzzles')
              if (!activeBlunderId && progress.blunderPuzzles[0]) {
                selectBlunderPuzzle(progress.blunderPuzzles[0])
              }
              if (!activeTactic) {
                void loadNextTactic()
              }
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer shrink-0 ${
              appMode === 'puzzles'
                ? 'bg-[#4e7357] text-[#f4f6f4]'
                : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
            }`}
          >
            <Puzzle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Puzzles</span>
          </button>
          <button
            type="button"
            onClick={() => setAppMode('endgame')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer shrink-0 ${
              appMode === 'endgame'
                ? 'bg-[#4e7357] text-[#f4f6f4]'
                : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Endgame Lab</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {appMode === 'review' && game.nodes[game.root_id]?.children.length === 0 && (
            <button
              type="button"
              onClick={() => void handleLoadPgn(SAMPLE_OPERA_PGN)}
              disabled={isAnalyzingGame}
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs font-medium text-[#231f1c] dark:text-[#d8d2ca] transition cursor-pointer disabled:opacity-45"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#4e7357] dark:text-[#6a996e]" />
              Sample Game
            </button>
          )}

          {appMode === 'review' && (
            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] font-medium text-xs transition cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import Game</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsStatsOpen(true)}
            title="View Accuracy & Improvement Stats"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs font-medium text-[#231f1c] dark:text-[#d8d2ca] transition cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#4e7357] dark:text-[#6a996e]" />
            <span className="hidden sm:inline">Stats</span>
          </button>

          <button
            type="button"
            onClick={() => setThemeMode((m) => (m === 'dark' ? 'light' : 'dark'))}
            title={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] transition cursor-pointer"
          >
            {themeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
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
        {appMode === 'review' && (
          <section className="flex items-stretch justify-center gap-2 w-full max-w-[630px] mx-auto">
            <EvalBar
              evalCp={activeNode.eval_cp}
              evalMate={activeNode.eval_mate}
              orientation={orientation}
              isAnalyzing={isBranching || isDeepAnalyzing || isAnalyzingGame}
              hidden={activeReviewChallenge}
            />
            <div className="flex-1 min-w-0">
              <ChessBoardPanel
                fen={reviewBoardState.fen}
                orientation={orientation}
                lastMove={reviewBoardState.lastMove}
                classification={activeReviewChallenge ? null : activeNode.classification}
                classificationSquare={activeReviewChallenge ? null : activeNode.to_sq}
                arrows={reviewBoardState.arrows}
                isExplainMode={Boolean(explainData)}
                isBranching={isBranching}
                isDeepAnalyzing={isDeepAnalyzing}
                canPrev={Boolean(activeNode.parent_id)}
                canNext={activeNode.children.length > 0}
                whitePlayer={{ name: whiteName, rating: game.headers.WhiteElo }}
                blackPlayer={{ name: blackName, rating: game.headers.BlackElo }}
                showBestArrow={settings.showBestArrow && !activeReviewChallenge}
                boardTheme={settings.boardTheme}
                pieceTheme={settings.pieceTheme}
                pieceWoodTint={settings.pieceWoodTint}
                boardResetKey={reviewResetKey}
                onToggleBestArrow={() =>
                  saveSettings({ ...settings, showBestArrow: !settings.showBestArrow })
                }
                onUserMove={handleUserMove}
                onFlipBoard={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                onGoFirst={goFirst}
                onGoPrev={goPrev}
                onGoNext={goNext}
                onGoLast={goLast}
                onAnalyzeDeeper={() => void handleAnalyzeDeeper()}
              />
            </div>
          </section>
        )}

        {appMode === 'drill' && (
          <section className="flex items-stretch justify-center gap-2 w-full max-w-[630px] mx-auto">
            <div className="flex-1 min-w-0">
              <ChessBoardPanel
                fen={drillBoardFen}
                orientation={drillColor}
                lastMove={drillLastMove}
                classification={null}
                classificationSquare={null}
                arrows={isDrillReplaying ? [] : drillShapes}
                isExplainMode={!drillTree || drillStatus === 'completed' || isDrillReplaying}
                isBranching={false}
                isDeepAnalyzing={false}
                canPrev={drillActivePly > 0}
                canNext={drillActivePly < Math.max(0, drillPathIds.length - 1)}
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
                onGoFirst={goFirst}
                onGoPrev={goPrev}
                onGoNext={goNext}
                onGoLast={goLast}
                onAnalyzeDeeper={() => {}}
              />
            </div>
          </section>
        )}

        {appMode === 'puzzles' && (
          <section className="flex items-stretch justify-center gap-2 w-full max-w-[630px] mx-auto">
            <div className="flex-1 min-w-0">
              {puzzlesSubTab === 'blunders' ? (
                <ChessBoardPanel
                  fen={activeBlunder?.fen || INITIAL_FEN}
                  orientation={activeBlunder?.moverColor === 'b' ? 'black' : 'white'}
                  lastMove={undefined}
                  classification={null}
                  classificationSquare={null}
                  arrows={blunderShapes}
                  isExplainMode={!activeBlunder || blunderStatus === 'solved'}
                  isBranching={false}
                  isDeepAnalyzing={false}
                  canPrev={false}
                  canNext={false}
                  whitePlayer={{
                    name: activeBlunder?.moverColor === 'w' ? 'You (Find Best)' : 'Opponent',
                  }}
                  blackPlayer={{
                    name: activeBlunder?.moverColor === 'b' ? 'You (Find Best)' : 'Opponent',
                  }}
                  showBestArrow={false}
                  boardTheme={settings.boardTheme}
                  pieceTheme={settings.pieceTheme}
                  pieceWoodTint={settings.pieceWoodTint}
                  boardResetKey={blunderResetKey}
                  onToggleBestArrow={() => {}}
                  onUserMove={handleBlunderUserMove}
                  onFlipBoard={() => {}}
                  onGoFirst={() => {}}
                  onGoPrev={() => {}}
                  onGoNext={() => {}}
                  onGoLast={() => {}}
                  onAnalyzeDeeper={() => {}}
                />
              ) : (
                <ChessBoardPanel
                  fen={tacticFen}
                  orientation={tacticOrientation}
                  lastMove={tacticLastMove}
                  classification={null}
                  classificationSquare={null}
                  arrows={tacticShapes}
                  isExplainMode={!activeTactic || tacticStatus === 'solved'}
                  isBranching={false}
                  isDeepAnalyzing={false}
                  canPrev={false}
                  canNext={false}
                  whitePlayer={{
                    name: tacticOrientation === 'white' ? 'You (Solve Tactic)' : 'Opponent',
                  }}
                  blackPlayer={{
                    name: tacticOrientation === 'black' ? 'You (Solve Tactic)' : 'Opponent',
                  }}
                  showBestArrow={false}
                  boardTheme={settings.boardTheme}
                  pieceTheme={settings.pieceTheme}
                  pieceWoodTint={settings.pieceWoodTint}
                  boardResetKey={tacticResetKey}
                  onToggleBestArrow={() => {}}
                  onUserMove={handleTacticUserMove}
                  onFlipBoard={() =>
                    setTacticOrientation((o) => (o === 'white' ? 'black' : 'white'))
                  }
                  onGoFirst={() => {}}
                  onGoPrev={() => {}}
                  onGoNext={() => {}}
                  onGoLast={() => {}}
                  onAnalyzeDeeper={() => {}}
                />
              )}
            </div>
          </section>
        )}

        {appMode === 'endgame' && (
          <section className="flex items-stretch justify-center gap-2 w-full max-w-[630px] mx-auto">
            <div className="flex-1 min-w-0">
              <ChessBoardPanel
                fen={endgameDisplay.fen}
                orientation={activeEndgame.playerColor}
                lastMove={endgameDisplay.lastMove}
                classification={null}
                classificationSquare={null}
                arrows={[]}
                isExplainMode={endgameStatus !== 'playing' || isEndgameThinking}
                isBranching={isEndgameThinking}
                isDeepAnalyzing={false}
                canPrev={endgameStatus !== 'playing' && endgameActivePly > 0}
                canNext={
                  endgameStatus !== 'playing' &&
                  endgameActivePly < Math.max(0, endgameHistory.length - 1)
                }
                whitePlayer={{
                  name: activeEndgame.playerColor === 'white' ? 'You' : 'Stockfish',
                }}
                blackPlayer={{
                  name: activeEndgame.playerColor === 'black' ? 'You' : 'Stockfish',
                }}
                showBestArrow={false}
                boardTheme={settings.boardTheme}
                pieceTheme={settings.pieceTheme}
                pieceWoodTint={settings.pieceWoodTint}
                boardResetKey={endgameResetKey}
                onToggleBestArrow={() => {}}
                onUserMove={(uci) => void handleEndgameUserMove(uci)}
                onFlipBoard={() => {}}
                onGoFirst={goFirst}
                onGoPrev={goPrev}
                onGoNext={goNext}
                onGoLast={goLast}
                onAnalyzeDeeper={() => {}}
              />
            </div>
          </section>
        )}

        {/* Column 3: Right Panel */}
        {appMode === 'review' && (
          <aside className="flex flex-col gap-2.5 w-full lg:h-[calc(100vh-5rem)] lg:min-h-[680px]">
            <CoachBox
              activeNode={activeNode}
              isRoot={isRoot}
              gameOpeningName={game.opening?.name}
              gameOpeningEco={game.opening?.eco}
              explainData={explainData}
              explainStepIndex={explainStepIndex}
              isExplaining={isExplaining}
              explainError={explainError}
              hasNextMove={activeNode.children.length > 0}
              activeReviewEnabled={activeReviewEnabled}
              activeReviewChallenge={activeReviewChallenge}
              activeReviewFeedback={activeReviewFeedback}
              onToggleActiveReview={() => {
                setActiveReviewEnabled((v) => !v)
                setActiveReviewFeedback(null)
                setActiveReviewHintShapes([])
                setReviewResetKey((k) => k + 1)
              }}
              onActiveReviewHint={handleActiveReviewHint}
              onActiveReviewReveal={handleActiveReviewReveal}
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
        )}

        {appMode === 'drill' && (
          <aside className="flex flex-col gap-2.5 w-full">
            <OpeningDrillPanel
              repertoires={customRepertoires}
              activeRepertoireId={activeOpeningId}
              activeOpeningName={activeOpeningName}
              activeOpeningEco={activePresetOpening?.eco || drillTree?.opening?.eco || null}
              activeOpeningTheory={activePresetOpening?.theory || null}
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
              replayStepIndex={drillReplayIdx}
              isExplainingMove={isExplainingDrillMove}
              moveExplainText={drillExplainText}
              moveExplainModel={drillExplainModel}
              moveExplainError={drillExplainError}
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
              onSelectReplayStep={(step) => {
                setDrillReplayIdx(step)
                setDrillExplainText(null)
                setDrillExplainError(null)
              }}
              onExplainCurrentMove={() => void handleExplainDrillMove()}
            />
          </aside>
        )}

        {appMode === 'puzzles' && (
          <aside className="w-full">
            <PuzzlesPanel
              subTab={puzzlesSubTab}
              onChangeSubTab={(tab) => {
                setPuzzlesSubTab(tab)
                if (tab === 'blunders' && !activeBlunderId && progress.blunderPuzzles[0]) {
                  selectBlunderPuzzle(progress.blunderPuzzles[0])
                }
                if (tab === 'tactics' && !activeTactic) {
                  void loadNextTactic()
                }
              }}
              blunderPuzzles={progress.blunderPuzzles}
              activeBlunderId={activeBlunderId}
              blunderStatus={blunderStatus}
              blunderFeedback={blunderFeedback}
              onSelectBlunder={selectBlunderPuzzle}
              onDeleteBlunder={handleDeleteBlunder}
              onBlunderHint={() => {
                if (!activeBlunder) return
                const sq = parseUciSquares(activeBlunder.bestMoveUci)
                if (sq) setBlunderShapes([{ orig: sq.from, brush: 'yellow' }])
              }}
              onBlunderShowSolution={() => {
                if (!activeBlunder) return
                const sq = parseUciSquares(activeBlunder.bestMoveUci)
                if (sq) setBlunderShapes([{ orig: sq.from, dest: sq.to, brush: 'green' }])
              }}
              onNextBlunder={handleNextBlunder}
              puzzleStatus={puzzleStatus}
              isSyncingPuzzles={isSyncingPuzzles}
              syncError={syncError}
              onSyncPuzzles={() => void handleSyncPuzzles()}
              ratingBracket={ratingBracket}
              onChangeRatingBracket={(b) => {
                setRatingBracket(b)
                void loadNextTactic(b, themeFilter)
              }}
              themeFilter={themeFilter}
              onChangeThemeFilter={(t) => {
                setThemeFilter(t)
                void loadNextTactic(ratingBracket, t)
              }}
              activeTactic={activeTactic}
              tacticStepIdx={tacticStepIdx}
              tacticStatus={tacticStatus}
              tacticFeedback={tacticFeedback}
              isLoadingTactic={isLoadingTactic}
              tacticError={tacticError}
              solvedTacticCount={progress.solvedTacticIds.length}
              onLoadNextTactic={() => void loadNextTactic()}
              onLoadDailyTactic={() => void loadDailyTactic()}
              onTacticHint={handleTacticHint}
              onTacticShowSolution={handleTacticShowSolution}
            />
          </aside>
        )}

        {appMode === 'endgame' && (
          <aside className="w-full">
            <EndgameLabPanel
              activeLessonId={activeEndgameId}
              endgameProgress={progress.endgameProgress}
              status={endgameStatus}
              feedback={endgameFeedback}
              moveCount={endgameMoveCount}
              moveHistorySan={endgameMoveHistorySan}
              replayStepIndex={endgameReplayIdx}
              isEngineThinking={isEndgameThinking}
              isDeepDiving={isEndgameDeepDiving}
              deepDiveText={endgameDeepDiveText}
              deepDiveModel={endgameDeepDiveModel}
              deepDiveError={endgameDeepDiveError}
              onSelectLesson={startEndgameLesson}
              onRestartLesson={() => startEndgameLesson(activeEndgame)}
              onDeepDiveAI={() => void handleEndgameDeepDive()}
              onSelectReplayStep={(step) => {
                setEndgameReplayIdx(step)
                setEndgameDeepDiveText(null)
                setEndgameDeepDiveError(null)
              }}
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

      <StatsModal
        isOpen={isStatsOpen}
        progress={progress}
        onClose={() => setIsStatsOpen(false)}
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
