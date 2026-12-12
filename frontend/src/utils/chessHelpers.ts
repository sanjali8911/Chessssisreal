import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import type { MoveNode } from '../types/chess'

export function getLegalDests(fen: string): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>()
  try {
    const chess = new Chess(fen)
    const moves = chess.moves({ verbose: true })
    for (const m of moves) {
      const from = m.from as Key
      const to = m.to as Key
      const existing = dests.get(from)
      if (existing) {
        existing.push(to)
      } else {
        dests.set(from, [to])
      }
    }
  } catch {
    // ignore invalid fen
  }
  return dests
}

export function isPromotionMove(fen: string, from: Key, to: Key): boolean {
  try {
    const chess = new Chess(fen)
    const moves = chess.moves({ square: from as never, verbose: true })
    return moves.some((m) => m.to === to && Boolean(m.promotion))
  } catch {
    return false
  }
}

export function formatEvalShort(cp: number | null, mate: number | null): string {
  if (mate !== null && mate !== undefined) {
    if (mate > 0) return `M${mate}`
    if (mate < 0) return `-M${Math.abs(mate)}`
    return 'M'
  }
  if (cp === null || cp === undefined) return '0.0'
  const val = cp / 100
  if (Math.abs(val) < 0.05) return '0.0'
  const sign = val > 0 ? '+' : ''
  return `${sign}${val.toFixed(1)}`
}

export function evalToBarPercent(cp: number | null, mate: number | null): number {
  if (mate !== null && mate !== undefined) {
    return mate > 0 ? 100 : 0
  }
  if (cp === null || cp === undefined) return 50
  // Smooth sigmoid-like mapping clamped to [5, 95] for non-mate positions
  const clamped = Math.max(-1200, Math.min(1200, cp))
  const pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1)
  return Math.max(4, Math.min(96, pct))
}

export function evalToGraphValue(cp: number | null, mate: number | null): number {
  if (mate !== null && mate !== undefined) {
    return mate > 0 ? 10 : -10
  }
  if (cp === null || cp === undefined) return 0
  return Number(Math.max(-10, Math.min(10, cp / 100)).toFixed(2))
}

export function getMainlinePath(nodes: Record<string, MoveNode>, rootId: string): string[] {
  const path: string[] = []
  let curr: MoveNode | undefined = nodes[rootId]
  while (curr) {
    path.push(curr.id)
    const nextId: string | undefined = curr.children[0]
    curr = nextId ? nodes[nextId] : undefined
  }
  return path
}

export function getActiveBranchPath(
  nodes: Record<string, MoveNode>,
  rootId: string,
  activeNodeId: string
): string[] {
  // Path from root up to activeNodeId, then following children[0] downwards
  const upPath: string[] = []
  let cursor: MoveNode | undefined = nodes[activeNodeId]
  while (cursor) {
    upPath.push(cursor.id)
    if (cursor.id === rootId || !cursor.parent_id) break
    cursor = nodes[cursor.parent_id]
  }
  upPath.reverse()

  const downPath: string[] = []
  let curr = nodes[activeNodeId]
  while (curr && curr.children.length > 0) {
    const nextId = curr.children[0]
    if (!nodes[nextId]) break
    downPath.push(nextId)
    curr = nodes[nextId]
  }
  return [...upPath, ...downPath]
}

export function getSquarePercent(square: string, orientation: 'white' | 'black'): { leftPct: number; topPct: number } {
  const fileChar = square[0]
  const rankChar = square[1]
  const fileIdx = 'abcdefgh'.indexOf(fileChar) // 0..7
  const rankIdx = '12345678'.indexOf(rankChar) // 0..7 (0 is rank 1)
  if (fileIdx < 0 || rankIdx < 0) return { leftPct: 0, topPct: 0 }

  if (orientation === 'white') {
    return {
      leftPct: fileIdx * 12.5,
      topPct: (7 - rankIdx) * 12.5,
    }
  }
  return {
    leftPct: (7 - fileIdx) * 12.5,
    topPct: rankIdx * 12.5,
  }
}

export function parseUciSquares(uci: string | null | undefined): { from: Key; to: Key } | null {
  if (!uci || uci.length < 4) return null
  return {
    from: uci.slice(0, 2) as Key,
    to: uci.slice(2, 4) as Key,
  }
}

export function getMaterialSummary(fen: string): {
  whiteCaptured: string[]
  blackCaptured: string[]
  whiteLead: number
} {
  const startCounts: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 }
  const currentWhite: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 }
  const currentBlack: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 }
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

  const placement = fen.split(' ')[0] || ''
  for (const ch of placement) {
    const lower = ch.toLowerCase()
    if (!(lower in startCounts)) continue
    if (ch >= 'A' && ch <= 'Z') {
      currentWhite[lower] += 1
    } else {
      currentBlack[lower] += 1
    }
  }

  const order = ['q', 'r', 'b', 'n', 'p']
  const whiteCaptured: string[] = []
  const blackCaptured: string[] = []
  let whiteMat = 0
  let blackMat = 0

  for (const pt of order) {
    whiteMat += currentWhite[pt] * values[pt]
    blackMat += currentBlack[pt] * values[pt]
    const missingBlack = Math.max(0, startCounts[pt] - currentBlack[pt])
    const missingWhite = Math.max(0, startCounts[pt] - currentWhite[pt])
    for (let i = 0; i < missingBlack; i++) whiteCaptured.push(pt)
    for (let i = 0; i < missingWhite; i++) blackCaptured.push(pt)
  }

  return {
    whiteCaptured,
    blackCaptured,
    whiteLead: whiteMat - blackMat,
  }
}

export const PIECE_GLYPHS: Record<string, string> = {
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
}
