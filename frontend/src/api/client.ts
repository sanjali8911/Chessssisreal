import type {
  AnalyzeGameResponse,
  AnalyzePositionResponse,
  AnalyzeProgress,
  ChessComGameSummary,
  Classification,
  ExplainResponse,
  ExplorerResponse,
  HealthResponse,
  MoveNode,
  ParsePgnTreeResponse,
  ProgressData,
  PuzzleStatusResponse,
  PuzzleSyncResponse,
  TacticPuzzle,
  BlunderPuzzle,
  GameHistoryEntry,
} from '../types/chess'

const DIRECT_BACKEND_BASE = 'http://127.0.0.1:8000'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function hasJsonDetail(res: Response): Promise<boolean> {
  try {
    const text = await res.clone().text()
    if (!text) return false
    const parsed = JSON.parse(text)
    return Boolean(parsed && typeof parsed === 'object' && 'detail' in parsed)
  } catch {
    return false
  }
}

async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const urlStr = typeof input === 'string' ? input : input.toString()
  const candidates = [urlStr]
  if (urlStr.startsWith('/api')) {
    candidates.push(`${DIRECT_BACKEND_BASE}${urlStr}`)
  }

  let lastErr: unknown = null
  for (let pass = 0; pass < 2; pass++) {
    for (const target of candidates) {
      try {
        const res = await fetch(target, init)
        // If Vite dev proxy returned 502/504 without FastAPI JSON detail, try direct backend fallback
        if (
          (res.status === 502 || res.status === 504 || res.status === 500) &&
          target.startsWith('/api') &&
          !(await hasJsonDetail(res))
        ) {
          continue
        }
        return res
      } catch (err) {
        if (init?.signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          throw err
        }
        lastErr = err
      }
    }
    if (pass === 0) {
      await sleep(350)
    }
  }

  if (lastErr instanceof TypeError) {
    throw new Error(
      'Cannot reach the local API server (Failed to fetch). Make sure both the FastAPI backend (port 8000) and Vite frontend (port 5173) are running via .\\start.ps1.'
    )
  }
  throw lastErr instanceof Error ? lastErr : new Error('Network request failed.')
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    let hasJsonDetail = false
    try {
      const text = await res.text()
      if (text) {
        try {
          const data = JSON.parse(text)
          if (data?.detail) {
            message = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
            hasJsonDetail = true
          }
        } catch {
          message = text.slice(0, 200)
        }
      }
    } catch {
      // ignore body read failure
    }
    if (res.status >= 500 && !hasJsonDetail) {
      message =
        'Backend server on port 8000 is not responding. Start both servers with .\\start.ps1 (or run uvicorn in backend/).'
    }
    throw new Error(message)
  }
  return res.json() as Promise<T>
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await apiFetch('/api/health')
  return handleResponse<HealthResponse>(res)
}

export async function analyzeGame(params: {
  pgn?: string
  fen?: string
  depth: number
}): Promise<AnalyzeGameResponse> {
  const res = await apiFetch('/api/analyze-game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  return handleResponse<AnalyzeGameResponse>(res)
}

export async function analyzeGameStream(
  params: {
    pgn?: string
    fen?: string
    depth: number
  },
  options?: {
    onProgress?: (progress: AnalyzeProgress) => void
    signal?: AbortSignal
  }
): Promise<AnalyzeGameResponse> {
  const res = await apiFetch('/api/analyze-game-stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal: options?.signal,
  })

  if (!res.ok) {
    return handleResponse<AnalyzeGameResponse>(res)
  }
  if (!res.body) {
    return analyzeGame(params)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finalResult: AnalyzeGameResponse | null = null

  const processEventBlock = (block: string) => {
    const lines = block.split(/\r?\n/)
    let eventName = 'message'
    const dataLines: string[] = []
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim())
      }
    }
    if (dataLines.length === 0) return
    const rawData = dataLines.join('\n')
    const parsed = JSON.parse(rawData)
    if (eventName === 'progress') {
      options?.onProgress?.(parsed as AnalyzeProgress)
    } else if (eventName === 'complete') {
      finalResult = parsed as AnalyzeGameResponse
    } else if (eventName === 'error') {
      throw new Error(parsed?.detail || 'Engine analysis failed.')
    } else if (eventName === 'cancelled') {
      throw new DOMException('Analysis cancelled', 'AbortError')
    }
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let boundary = buffer.search(/\r?\n\r?\n/)
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary)
      const sepMatch = buffer.slice(boundary).match(/^\r?\n\r?\n/)
      buffer = buffer.slice(boundary + (sepMatch ? sepMatch[0].length : 2))
      if (block.trim()) {
        processEventBlock(block)
      }
      boundary = buffer.search(/\r?\n\r?\n/)
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer)
  }

  if (!finalResult) {
    throw new Error('Analysis stream ended before returning results.')
  }
  return finalResult
}

export async function analyzeBranch(params: {
  parent_fen: string
  move_uci: string
  parent_id: string
  parent_ply: number
  parent_is_book: boolean
  depth: number
}): Promise<MoveNode> {
  const res = await apiFetch('/api/analyze-branch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  return handleResponse<MoveNode>(res)
}

export async function analyzePosition(params: {
  fen: string
  depth: number
}): Promise<AnalyzePositionResponse> {
  const res = await apiFetch('/api/analyze-position', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  return handleResponse<AnalyzePositionResponse>(res)
}

export async function explainMove(
  params: {
    fen_before: string
    move_uci?: string | null
    fen_after?: string | null
    classification?: Classification | null
    depth?: number
    opening_name?: string | null
    opening_eco?: string | null
    endgame_title?: string | null
    endgame_goal?: 'win' | 'draw' | null
    move_history_san?: string[] | null
    last_move_uci?: string | null
    explain_mode?: 'default' | 'opening_idea' | 'endgame' | 'book_move'
  },
  geminiApiKey?: string
): Promise<ExplainResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (geminiApiKey && geminiApiKey.trim()) {
    headers['X-Gemini-Api-Key'] = geminiApiKey.trim()
  }
  const res = await apiFetch('/api/explain', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  })
  return handleResponse<ExplainResponse>(res)
}

export async function fetchChessComGames(
  username: string,
  limit = 25
): Promise<{ username: string; games: ChessComGameSummary[] }> {
  const url = `/api/chesscom/games?username=${encodeURIComponent(username.trim())}&limit=${limit}`
  const res = await apiFetch(url)
  return handleResponse<{ username: string; games: ChessComGameSummary[] }>(res)
}

export async function fetchOpeningExplorer(
  fen: string,
  db: 'lichess' | 'masters',
  lichessToken?: string,
  signal?: AbortSignal
): Promise<ExplorerResponse> {
  const headers: Record<string, string> = {}
  if (lichessToken && lichessToken.trim()) {
    headers['X-Lichess-Token'] = lichessToken.trim()
  }
  const url = `/api/explorer?fen=${encodeURIComponent(fen)}&db=${encodeURIComponent(db)}`
  const res = await apiFetch(url, { headers, signal })
  return handleResponse<ExplorerResponse>(res)
}

export async function parsePgnTree(pgn: string): Promise<ParsePgnTreeResponse> {
  const res = await apiFetch('/api/parse-pgn-tree', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pgn }),
  })
  return handleResponse<ParsePgnTreeResponse>(res)
}

export async function fetchProgress(): Promise<ProgressData> {
  const res = await apiFetch('/api/progress')
  return handleResponse<ProgressData>(res)
}

export async function saveProgress(progress: ProgressData): Promise<ProgressData> {
  const res = await apiFetch('/api/progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(progress),
  })
  return handleResponse<ProgressData>(res)
}

export async function recordGameProgress(params: {
  game?: GameHistoryEntry | null
  blunders?: BlunderPuzzle[]
}): Promise<ProgressData> {
  const res = await apiFetch('/api/progress/record-game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      game: params.game || null,
      blunders: params.blunders || [],
    }),
  })
  return handleResponse<ProgressData>(res)
}

export async function fetchPuzzlesStatus(): Promise<PuzzleStatusResponse> {
  const res = await apiFetch('/api/puzzles/status')
  return handleResponse<PuzzleStatusResponse>(res)
}

export async function fetchRandomPuzzle(params?: {
  minRating?: number
  maxRating?: number
  theme?: string
}): Promise<TacticPuzzle> {
  const qs = new URLSearchParams()
  if (params?.minRating !== undefined) qs.set('min_rating', String(params.minRating))
  if (params?.maxRating !== undefined) qs.set('max_rating', String(params.maxRating))
  if (params?.theme && params.theme !== 'all') qs.set('theme', params.theme)
  const res = await apiFetch(`/api/puzzles/random${qs.toString() ? `?${qs.toString()}` : ''}`)
  return handleResponse<TacticPuzzle>(res)
}

export async function syncLichessPuzzles(): Promise<PuzzleSyncResponse> {
  const res = await apiFetch('/api/puzzles/sync', { method: 'POST' })
  return handleResponse<PuzzleSyncResponse>(res)
}

export async function fetchDailyPuzzle(): Promise<TacticPuzzle> {
  const res = await apiFetch('/api/puzzles/daily')
  return handleResponse<TacticPuzzle>(res)
}
