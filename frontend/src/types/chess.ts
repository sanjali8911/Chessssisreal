export type Classification =
  | 'Book'
  | 'Brilliant'
  | 'Great'
  | 'Best'
  | 'Excellent'
  | 'Good'
  | 'Inaccuracy'
  | 'Mistake'
  | 'Miss'
  | 'Blunder'

export interface OpeningInfo {
  eco: string
  name: string
}

export interface MoveNode {
  id: string
  parent_id: string | null
  children: string[]
  ply: number
  move_number: number
  mover_color: 'w' | 'b' | null
  side_to_move: 'w' | 'b'
  uci: string | null
  san: string | null
  from_sq: string | null
  to_sq: string | null
  fen: string
  eval_cp: number | null
  eval_mate: number | null
  win_pct_white: number
  classification: Classification | null
  win_loss: number
  accuracy: number | null
  best_move_uci: string | null
  best_move_san: string | null
  best_eval_cp: number | null
  best_eval_mate: number | null
  pv_uci: string[]
  pv_san: string[]
  opening_eco: string | null
  opening_name: string | null
  is_book: boolean
  is_mainline: boolean
  is_first_out_of_book?: boolean
  short_explanation?: string | null
}

export interface GameSummary {
  white_accuracy: number
  black_accuracy: number
  white_counts: Record<string, number>
  black_counts: Record<string, number>
}

export interface AnalyzeGameResponse {
  root_id: string
  nodes: Record<string, MoveNode>
  headers: Record<string, string>
  opening: OpeningInfo | null
  summary: GameSummary
  depth: number
  first_out_of_book_id?: string | null
}

export interface AnalyzeProgress {
  completed: number
  total: number
  percent: number
  depth: number
}

export interface AnalyzePositionResponse {
  fen: string
  depth: number
  eval_cp: number | null
  eval_mate: number | null
  win_pct_white: number
  best_move_uci: string | null
  best_move_san: string | null
  pv_uci: string[]
  pv_san: string[]
}

export interface RefutationStep {
  ply_offset: number
  move_number: number
  turn: 'w' | 'b'
  uci: string
  san: string
  from_sq: string
  to_sq: string
  fen: string
}

export interface ExplainResponse {
  explanation: string
  cached: boolean
  model: string
  fallback_used?: boolean
  fallback_reason?: string | null
  line_start_fen: string
  line_label: string
  steps: RefutationStep[]
  tactical_facts: string[]
  best_move_uci: string | null
  best_move_san: string | null
  eval_before_text: string
  eval_after_text: string
}

export interface ChessComGameSummary {
  id: string
  url: string
  pgn: string
  end_time: number
  time_class: string
  time_control: string
  white_username: string
  white_rating: number | null
  white_result: string
  black_username: string
  black_rating: number | null
  black_result: string
  eco_url: string | null
  opening_name: string | null
  rated: boolean
}

export interface HealthResponse {
  status: string
  stockfish_path: string
  stockfish_ready: boolean
  stockfish_error: string | null
  eco_positions_loaded: number
  default_depth: number
  gemini_configured_in_env: boolean
  gemini_model: string
  lichess_token_configured?: boolean
}

export type BoardTheme = 'wood3' | 'wood' | 'wood2' | 'wood4' | 'walnut' | 'custom'
export type PieceTheme = 'staunty' | 'wood-staunton' | 'maestro' | 'cburnett' | 'merida' | 'custom'
export type ThemeMode = 'dark' | 'light'

export interface AppSettings {
  geminiApiKey: string
  lichessToken: string
  engineDepth: number
  showBestArrow: boolean
  boardTheme: BoardTheme
  pieceTheme: PieceTheme
  pieceWoodTint: boolean
}

export interface ExplorerOpening {
  eco: string | null
  name: string | null
}

export interface ExplorerMove {
  uci: string
  san: string
  white: number
  draws: number
  black: number
  total: number
  average_rating: number | null
  opening: ExplorerOpening | null
}

export interface ExplorerResponse {
  fen: string
  db: 'lichess' | 'masters'
  white: number
  draws: number
  black: number
  total: number
  opening: ExplorerOpening | null
  moves: ExplorerMove[]
  requires_token: boolean
  notice: string | null
}

export interface DrillNode {
  id: string
  parent_id: string | null
  children: string[]
  ply: number
  move_number: number
  mover_color: 'w' | 'b' | null
  side_to_move: 'w' | 'b'
  uci: string | null
  san: string | null
  from_sq: string | null
  to_sq: string | null
  fen: string
}

export interface ParsePgnTreeResponse {
  root_id: string
  nodes: Record<string, DrillNode>
  headers: Record<string, string>
  opening: OpeningInfo | null
  total_lines: number
}

export interface SavedRepertoire {
  id: string
  name: string
  eco?: string
  pgn: string
  color: 'white' | 'black'
  bestStreak: number
  lastAccuracy: number | null
  updatedAt: number
}

export interface BlunderPuzzle {
  id: string
  fen: string
  moverColor: 'w' | 'b'
  moveNumber: number
  badMoveUci: string
  badMoveSan: string
  bestMoveUci: string
  bestMoveSan: string
  evalSwing: number
  classification: string
  openingName?: string | null
  solvedCount: number
  createdAt: number
}

export interface GameHistoryEntry {
  id: string
  date: string
  opening: string
  eco?: string | null
  color: 'w' | 'b' | 'both'
  overallAccuracy: number
  openingAccuracy?: number | null
  middlegameAccuracy?: number | null
  endgameAccuracy?: number | null
}

export interface EndgameProgressEntry {
  completed: boolean
  attempts: number
  bestResult?: string | null
  updatedAt: number
}

export interface ProgressData {
  blunderPuzzles: BlunderPuzzle[]
  solvedTacticIds: string[]
  gameHistory: GameHistoryEntry[]
  endgameProgress: Record<string, EndgameProgressEntry>
}

export interface TacticPuzzle {
  id: string
  fen: string
  moves: string[]
  rating: number
  themes: string[]
}

export interface PuzzleStatusResponse {
  count: number
  synced: boolean
  source: 'lichess_db' | 'bundled'
}

export interface PuzzleSyncResponse extends PuzzleStatusResponse {
  message: string
}

export interface ClassificationMeta {
  label: Classification
  symbol: string
  badgeBg: string
  badgeText: string
  ringColor: string
  textColor: string
  squareTint: string
}

export const CLASSIFICATION_META: Record<Classification, ClassificationMeta> = {
  Brilliant: {
    label: 'Brilliant',
    symbol: '!!',
    badgeBg: 'bg-[#5b9aa0]',
    badgeText: 'text-[#f7faf9]',
    ringColor: 'ring-[#5b9aa0]/40',
    textColor: 'text-[#3e767c] dark:text-[#7db7bd]',
    squareTint: 'rgba(91, 154, 160, 0.28)',
  },
  Great: {
    label: 'Great',
    symbol: '!',
    badgeBg: 'bg-[#6688a8]',
    badgeText: 'text-[#f7f9fb]',
    ringColor: 'ring-[#6688a8]/40',
    textColor: 'text-[#476887] dark:text-[#88a8c7]',
    squareTint: 'rgba(102, 136, 168, 0.28)',
  },
  Best: {
    label: 'Best',
    symbol: '★',
    badgeBg: 'bg-[#6a996e]',
    badgeText: 'text-[#f6faf6]',
    ringColor: 'ring-[#6a996e]/40',
    textColor: 'text-[#46714a] dark:text-[#86b48a]',
    squareTint: 'rgba(106, 153, 110, 0.24)',
  },
  Excellent: {
    label: 'Excellent',
    symbol: '✓',
    badgeBg: 'bg-[#779a6f]',
    badgeText: 'text-[#f6faf6]',
    ringColor: 'ring-[#779a6f]/40',
    textColor: 'text-[#517249] dark:text-[#92b58b]',
    squareTint: 'rgba(119, 154, 111, 0.2)',
  },
  Good: {
    label: 'Good',
    symbol: '•',
    badgeBg: 'bg-[#68886c]',
    badgeText: 'text-[#f6faf6]',
    ringColor: 'ring-[#68886c]/40',
    textColor: 'text-[#4c6b50] dark:text-[#88a78c]',
    squareTint: 'rgba(104, 136, 108, 0.18)',
  },
  Book: {
    label: 'Book',
    symbol: 'B',
    badgeBg: 'bg-[#a67c52]',
    badgeText: 'text-[#fbf7f2]',
    ringColor: 'ring-[#a67c52]/40',
    textColor: 'text-[#7f5c39] dark:text-[#c49c73]',
    squareTint: 'rgba(166, 124, 82, 0.22)',
  },
  Inaccuracy: {
    label: 'Inaccuracy',
    symbol: '?!',
    badgeBg: 'bg-[#c4a35a]',
    badgeText: 'text-[#1c1a18]',
    ringColor: 'ring-[#c4a35a]/40',
    textColor: 'text-[#8c6f2e] dark:text-[#d0b26f]',
    squareTint: 'rgba(196, 163, 90, 0.26)',
  },
  Mistake: {
    label: 'Mistake',
    symbol: '?',
    badgeBg: 'bg-[#c27d4a]',
    badgeText: 'text-[#fcf8f5]',
    ringColor: 'ring-[#c27d4a]/40',
    textColor: 'text-[#91562b] dark:text-[#d29364]',
    squareTint: 'rgba(194, 125, 74, 0.28)',
  },
  Miss: {
    label: 'Miss',
    symbol: '×',
    badgeBg: 'bg-[#b85c5c]',
    badgeText: 'text-[#fcf6f6]',
    ringColor: 'ring-[#b85c5c]/40',
    textColor: 'text-[#904141] dark:text-[#cd7c7c]',
    squareTint: 'rgba(184, 92, 92, 0.28)',
  },
  Blunder: {
    label: 'Blunder',
    symbol: '??',
    badgeBg: 'bg-[#b85c5c]',
    badgeText: 'text-[#fcf6f6]',
    ringColor: 'ring-[#b85c5c]/40',
    textColor: 'text-[#904141] dark:text-[#d17e7e]',
    squareTint: 'rgba(184, 92, 92, 0.32)',
  },
}
