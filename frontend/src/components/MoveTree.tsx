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
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-medium transition cursor-pointer tabular-nums ${
        isActive
          ? 'bg-[#4e7357]/20 text-[#231f1c] dark:text-[#ebe6df] ring-1 ring-[#4e7357]/70'
          : 'text-[#231f1c] dark:text-[#d8d2ca] hover:bg-[#efebe4] dark:hover:bg-[#262320]'
      }`}
    >
      {prefix && <span className="text-[#8c8379] font-mono text-[11px]">{prefix}</span>}
      <span className="font-semibold tracking-tight">{node.san}</span>
      {node.is_first_out_of_book && (
        <span
          title="First out-of-book move"
          className="px-1 py-0.2 rounded bg-[#6688a8]/15 text-[#476887] dark:text-[#88a8c7] border border-[#6688a8]/30 text-[9px] font-semibold uppercase tracking-tight"
        >
          OOB
        </span>
      )}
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
      className={`my-1 ml-2 pl-2.5 border-l-2 border-[#4e7357]/45 bg-[#f5f2ed] dark:bg-[#141312] rounded-r-md py-1 pr-1.5 space-y-1 ${
        depth > 0 ? 'border-[#6688a8]/45' : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-1 leading-relaxed">
        <GitBranch className="w-3 h-3 text-[#4e7357] dark:text-[#6a996e] mr-0.5 shrink-0" />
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
    <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl flex flex-col min-h-0 flex-1 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] shrink-0">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
          Move List & Variations
        </span>
        <button
          type="button"
          onClick={() => onSelectNode(rootId)}
          className={`text-[11px] px-2 py-0.5 rounded-md border transition cursor-pointer ${
            activeNodeId === rootId
              ? 'bg-[#4e7357] border-[#4e7357] text-[#f4f6f4]'
              : 'bg-[#efebe4] dark:bg-[#262320] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
          }`}
        >
          Start
        </button>
      </div>

      <div className="overflow-y-auto p-2.5 space-y-1 flex-1 min-h-[150px]">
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
              <div className="grid grid-cols-[36px_1fr_1fr] items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[#f5f2ed] dark:hover:bg-[#262320]/60 tabular-nums">
                <span className="text-[11px] font-mono text-[#8c8379] dark:text-[#7c746c] select-none">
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
