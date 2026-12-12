import type {
  AnalyzeGameResponse,
  AnalyzePositionResponse,
  ChessComGameSummary,
  Classification,
  ExplainResponse,
  HealthResponse,
  MoveNode,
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
    move_uci: string
    fen_after: string
    classification: Classification | null
    depth: number
    opening_name?: string | null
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
