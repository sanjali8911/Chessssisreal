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
}

export interface AppSettings {
  geminiApiKey: string
  engineDepth: number
  showBestArrow: boolean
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
    badgeBg: 'bg-cyan-500',
    badgeText: 'text-slate-950',
    ringColor: 'ring-cyan-300',
    textColor: 'text-cyan-400',
    squareTint: 'rgba(6, 182, 212, 0.34)',
  },
  Great: {
    label: 'Great',
    symbol: '!',
    badgeBg: 'bg-sky-500',
    badgeText: 'text-white',
    ringColor: 'ring-sky-300',
    textColor: 'text-sky-400',
    squareTint: 'rgba(14, 165, 233, 0.32)',
  },
  Best: {
    label: 'Best',
    symbol: '★',
    badgeBg: 'bg-emerald-500',
    badgeText: 'text-slate-950',
    ringColor: 'ring-emerald-300',
    textColor: 'text-emerald-400',
    squareTint: 'rgba(16, 185, 129, 0.28)',
  },
  Excellent: {
    label: 'Excellent',
    symbol: '✓',
    badgeBg: 'bg-lime-500',
    badgeText: 'text-slate-950',
    ringColor: 'ring-lime-300',
    textColor: 'text-lime-400',
    squareTint: 'rgba(132, 204, 22, 0.24)',
  },
  Good: {
    label: 'Good',
    symbol: '•',
    badgeBg: 'bg-green-600',
    badgeText: 'text-white',
    ringColor: 'ring-green-400',
    textColor: 'text-green-400',
    squareTint: 'rgba(22, 163, 74, 0.2)',
  },
  Book: {
    label: 'Book',
    symbol: 'B',
    badgeBg: 'bg-amber-700',
    badgeText: 'text-amber-50',
    ringColor: 'ring-amber-400',
    textColor: 'text-amber-400',
    squareTint: 'rgba(180, 83, 9, 0.25)',
  },
  Inaccuracy: {
    label: 'Inaccuracy',
    symbol: '?!',
    badgeBg: 'bg-amber-400',
    badgeText: 'text-slate-950',
    ringColor: 'ring-amber-200',
    textColor: 'text-amber-300',
    squareTint: 'rgba(251, 191, 36, 0.3)',
  },
  Mistake: {
    label: 'Mistake',
    symbol: '?',
    badgeBg: 'bg-orange-500',
    badgeText: 'text-white',
    ringColor: 'ring-orange-300',
    textColor: 'text-orange-400',
    squareTint: 'rgba(249, 115, 22, 0.34)',
  },
  Miss: {
    label: 'Miss',
    symbol: '×',
    badgeBg: 'bg-rose-400',
    badgeText: 'text-slate-950',
    ringColor: 'ring-rose-200',
    textColor: 'text-rose-400',
    squareTint: 'rgba(251, 113, 133, 0.32)',
  },
  Blunder: {
    label: 'Blunder',
    symbol: '??',
    badgeBg: 'bg-red-600',
    badgeText: 'text-white',
    ringColor: 'ring-red-300',
    textColor: 'text-red-400',
    squareTint: 'rgba(220, 38, 38, 0.38)',
  },
}
