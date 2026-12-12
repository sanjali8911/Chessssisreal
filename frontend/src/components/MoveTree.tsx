import { useEffect, useRef } from 'react'
import { GitBranch } from 'lucide-react'
import { CLASSIFICATION_META, type MoveNode } from '../types/chess'

interface MoveTreeProps {
  rootId: string
  nodes: Record<string, MoveNode>
  activeNodeId: string
  onSelectNode: (nodeId: string) => void
}

function MoveChip({
  node,
  isActive,
  prefix,
  onSelect,
}: {
  node: MoveNode
  isActive: boolean
  prefix?: string
  onSelect: (id: string) => void
}) {
  const ref = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (isActive && ref.current) {
      ref.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [isActive])

  const meta = node.classification ? CLASSIFICATION_META[node.classification] : null
  const showSymbol =
    node.classification &&
    ['Brilliant', 'Great', 'Inaccuracy', 'Mistake', 'Miss', 'Blunder'].includes(node.classification)

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onSelect(node.id)}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium transition cursor-pointer ${
        isActive
          ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/70'
          : 'text-stone-200 hover:bg-stone-800/90'
      }`}
    >
      {prefix && <span className="text-stone-500 font-mono text-[11px]">{prefix}</span>}
      <span className="font-semibold tracking-tight">{node.san}</span>
      {meta && showSymbol && (
        <span
          className={`inline-flex items-center justify-center px-1 min-w-[16px] h-4 rounded-full text-[9px] font-black leading-none ${meta.badgeBg} ${meta.badgeText}`}
        >
          {meta.symbol}
        </span>
      )}
      {meta && !showSymbol && (
        <span
          className={`w-1.5 h-1.5 rounded-full ${meta.badgeBg}`}
          title={meta.label}
        />
      )}
    </button>
  )
}

function VariationLine({
  startNodeId,
  nodes,
  activeNodeId,
  onSelectNode,
  depth = 0,
}: {
  startNodeId: string
  nodes: Record<string, MoveNode>
  activeNodeId: string
  onSelectNode: (id: string) => void
  depth?: number
}) {
  // Collect linear chain along children[0], noting any sub-branches along the way
  const items: Array<{ node: MoveNode; subBranches: string[] }> = []
  let curr: MoveNode | undefined = nodes[startNodeId]
  while (curr) {
    const nextId: string | undefined = curr.children[0]
    items.push({
      node: curr,
      subBranches: curr.children.slice(1),
    })
    curr = nextId ? nodes[nextId] : undefined
  }

  return (
    <div
      className={`my-1 ml-2 pl-2.5 border-l-2 border-amber-500/35 bg-stone-900/45 rounded-r-md py-1 pr-1.5 space-y-1 ${
        depth > 0 ? 'border-sky-500/35' : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-1 leading-relaxed">
        <GitBranch className="w-3 h-3 text-amber-400/80 mr-0.5 shrink-0" />
        {items.map(({ node }, idx) => {
          const needsMoveNum = node.mover_color === 'w' || idx === 0
          const prefix = needsMoveNum
            ? `${node.move_number}${node.mover_color === 'w' ? '.' : '...'}`
            : undefined
          return (
            <MoveChip
              key={node.id}
              node={node}
              isActive={node.id === activeNodeId}
              prefix={prefix}
              onSelect={onSelectNode}
            />
          )
        })}
      </div>

      {/* Render any nested variations branching off moves in this variation */}
      {items.map(({ node, subBranches }) =>
        subBranches.length > 0 ? (
          <div key={`${node.id}-sub`} className="space-y-1">
            {subBranches.map((branchId) => (
              <VariationLine
                key={branchId}
                startNodeId={branchId}
                nodes={nodes}
                activeNodeId={activeNodeId}
                onSelectNode={onSelectNode}
                depth={depth + 1}
              />
            ))}
          </div>
        ) : null
      )}
    </div>
  )
}

export function MoveTree({ rootId, nodes, activeNodeId, onSelectNode }: MoveTreeProps) {
  const root = nodes[rootId]
  if (!root) return null

  // Build mainline rows: each row has { moveNumber, whiteNode?, blackNode?, whiteVariations, blackVariations }
  interface MainRow {
    moveNumber: number
    white?: MoveNode
    black?: MoveNode
    afterWhiteVariations: string[]
    afterBlackVariations: string[]
  }

  const rows: MainRow[] = []
  const rootVariations = root.children.slice(1)

  let curr: MoveNode | undefined = root.children[0] ? nodes[root.children[0]] : undefined
  while (curr) {
    if (curr.mover_color === 'w') {
      const whiteNode = curr
      // Alternatives to Black's reply (if White has >1 children) are whiteNode.children.slice(1)
      const blackNode = whiteNode.children[0] ? nodes[whiteNode.children[0]] : undefined
      const afterWhiteVariations = whiteNode.children.slice(1)
      const afterBlackVariations = blackNode ? blackNode.children.slice(1) : []

      rows.push({
        moveNumber: whiteNode.move_number,
        white: whiteNode,
        black: blackNode,
        afterWhiteVariations,
        afterBlackVariations,
      })

      curr = blackNode && blackNode.children[0] ? nodes[blackNode.children[0]] : undefined
    } else {
      // Starting FEN had Black to move
      const blackNode = curr
      rows.push({
        moveNumber: blackNode.move_number,
        white: undefined,
        black: blackNode,
        afterWhiteVariations: [],
        afterBlackVariations: blackNode.children.slice(1),
      })
      curr = blackNode.children[0] ? nodes[blackNode.children[0]] : undefined
    }
  }

  return (
    <div className="bg-[#1e1814]/82 backdrop-blur-xs border border-stone-700/55 rounded-xl flex flex-col min-h-0 flex-1 overflow-hidden shadow-md">
      <div className="flex items-center justify-between px-3 py-2 border-b border-stone-800/90 shrink-0">
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
          Move List & Variations
        </span>
        <button
          type="button"
          onClick={() => onSelectNode(rootId)}
          className={`text-[11px] px-2 py-0.5 rounded border transition cursor-pointer ${
            activeNodeId === rootId
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
              : 'bg-stone-900/70 border-stone-700 text-stone-400 hover:text-stone-200'
          }`}
        >
          Start
        </button>
      </div>

      <div className="overflow-y-auto p-2.5 space-y-1 flex-1 min-h-[160px]">
        {rootVariations.length > 0 && (
          <div className="mb-2">
            {rootVariations.map((varId) => (
              <VariationLine
                key={varId}
                startNodeId={varId}
                nodes={nodes}
                activeNodeId={activeNodeId}
                onSelectNode={onSelectNode}
              />
            ))}
          </div>
        )}

        {rows.length === 0 ? (
          <div className="text-xs text-stone-500 text-center py-6">
            Play moves directly on the board to build and analyze lines.
          </div>
        ) : (
          rows.map((row) => (
            <div key={`${row.moveNumber}-${row.white?.id || row.black?.id}`} className="space-y-0.5">
              <div className="grid grid-cols-[36px_1fr_1fr] items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-stone-800/40">
                <span className="text-[11px] font-mono text-stone-500 select-none">
                  {row.moveNumber}.
                </span>
                <div>
                  {row.white ? (
                    <MoveChip
                      node={row.white}
                      isActive={row.white.id === activeNodeId}
                      onSelect={onSelectNode}
                    />
                  ) : (
                    <span className="text-xs text-stone-600 font-mono">···</span>
                  )}
                </div>
                <div>
                  {row.black ? (
                    <MoveChip
                      node={row.black}
                      isActive={row.black.id === activeNodeId}
                      onSelect={onSelectNode}
                    />
                  ) : null}
                </div>
              </div>

              {row.afterWhiteVariations.map((varId) => (
                <VariationLine
                  key={varId}
                  startNodeId={varId}
                  nodes={nodes}
                  activeNodeId={activeNodeId}
                  onSelectNode={onSelectNode}
                />
              ))}

              {row.afterBlackVariations.map((varId) => (
                <VariationLine
                  key={varId}
                  startNodeId={varId}
                  nodes={nodes}
                  activeNodeId={activeNodeId}
                  onSelectNode={onSelectNode}
                />
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
