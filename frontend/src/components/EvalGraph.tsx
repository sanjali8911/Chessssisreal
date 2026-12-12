import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Classification, MoveNode } from '../types/chess'
import { evalToGraphValue, formatEvalShort } from '../utils/chessHelpers'

interface EvalGraphProps {
  nodes: Record<string, MoveNode>
  pathIds: string[]
  activeNodeId: string
  onSelectNode: (nodeId: string) => void
}

interface GraphPoint {
  index: number
  nodeId: string
  label: string
  evalValue: number
  evalText: string
  classification: Classification | null
}

function CustomDot(props: {
  cx?: number
  cy?: number
  payload?: GraphPoint
  activeNodeId: string
}) {
  const { cx, cy, payload, activeNodeId } = props
  if (cx === undefined || cy === undefined || !payload) return null

  const isSelected = payload.nodeId === activeNodeId
  const cls = payload.classification
  let fill = 'transparent'
  let r = 0

  if (isSelected) {
    fill = '#6a996e'
    r = 4.5
  } else if (cls === 'Blunder' || cls === 'Miss') {
    fill = '#b85c5c'
    r = 3
  } else if (cls === 'Mistake') {
    fill = '#c27d4a'
    r = 2.8
  } else if (cls === 'Brilliant') {
    fill = '#5b9aa0'
    r = 3
  } else if (cls === 'Great') {
    fill = '#6688a8'
    r = 2.8
  }

  if (r === 0) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={fill}
      stroke="#1c1a18"
      strokeWidth={1.5}
    />
  )
}

export function EvalGraph({
  nodes,
  pathIds,
  activeNodeId,
  onSelectNode,
}: EvalGraphProps) {
  const data = useMemo<GraphPoint[]>(() => {
    const pts: GraphPoint[] = []
    pathIds.forEach((id, index) => {
      const node = nodes[id]
      if (!node) return
      const label =
        index === 0 || !node.san
          ? 'Start'
          : `${node.move_number}${node.mover_color === 'w' ? '.' : '...'}${node.san}`
      pts.push({
        index,
        nodeId: node.id,
        label,
        evalValue: evalToGraphValue(node.eval_cp, node.eval_mate),
        evalText: formatEvalShort(node.eval_cp, node.eval_mate),
        classification: node.classification,
      })
    })
    return pts
  }, [nodes, pathIds])

  return (
    <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-2.5 shrink-0">
      <div className="flex items-center justify-between px-1 mb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
          Evaluation Graph
        </span>
        <span className="text-[11px] text-[#8c8379] dark:text-[#7c746c]">Click to jump</span>
      </div>

      <div className="h-[100px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 6, right: 6, left: 6, bottom: 2 }}
            onClick={(state) => {
              const idx =
                typeof state?.activeTooltipIndex === 'number'
                  ? state.activeTooltipIndex
                  : -1
              if (idx >= 0 && data[idx]) {
                onSelectNode(data[idx].nodeId)
              }
            }}
          >
            <defs>
              <linearGradient id="evalFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ebe6df" stopOpacity={0.55} />
                <stop offset="50%" stopColor="#9c948b" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#262320" stopOpacity={0.5} />
              </linearGradient>
            </defs>
            <XAxis dataKey="index" hide />
            <YAxis domain={[-10, 10]} hide />
            <ReferenceLine y={0} stroke="#787067" strokeDasharray="3 3" />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload[0]) return null
                const pt = payload[0].payload as GraphPoint
                return (
                  <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.12)] rounded-lg px-2.5 py-1.5 text-xs shadow-lg">
                    <div className="font-medium text-[#231f1c] dark:text-[#ebe6df] tabular-nums">{pt.label}</div>
                    <div className="text-[#6d655d] dark:text-[#9c948b] font-mono tabular-nums">
                      Eval: <span className="text-[#4e7357] dark:text-[#86b48a]">{pt.evalText}</span>
                      {pt.classification ? ` · ${pt.classification}` : ''}
                    </div>
                  </div>
                )
              }}
            />
            <Area
              type="monotone"
              dataKey="evalValue"
              stroke="#b7afa3"
              strokeWidth={1.6}
              fill="url(#evalFill)"
              isAnimationActive={false}
              dot={(dotProps) => (
                <CustomDot
                  key={dotProps.index}
                  cx={dotProps.cx}
                  cy={dotProps.cy}
                  payload={dotProps.payload as GraphPoint}
                  activeNodeId={activeNodeId}
                />
              )}
              activeDot={{ r: 4.5, fill: '#6a996e', stroke: '#1c1a18', strokeWidth: 1.5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
