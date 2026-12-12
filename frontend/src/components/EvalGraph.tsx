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
    fill = '#f59e0b'
    r = 5
  } else if (cls === 'Blunder') {
    fill = '#dc2626'
    r = 3.5
  } else if (cls === 'Mistake') {
    fill = '#f97316'
    r = 3
  } else if (cls === 'Brilliant') {
    fill = '#06b6d4'
    r = 3.5
  } else if (cls === 'Great') {
    fill = '#0ea5e9'
    r = 3
  }

  if (r === 0) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={fill}
      stroke="#181512"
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
    <div className="bg-[#1e1814]/82 backdrop-blur-xs border border-stone-700/55 rounded-xl p-2.5 shrink-0 shadow-md">
      <div className="flex items-center justify-between px-1 mb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
          Evaluation Graph
        </span>
        <span className="text-[11px] text-stone-500">Click any point to jump</span>
      </div>

      <div className="h-[112px] w-full">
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
                <stop offset="0%" stopColor="#f5f0e6" stopOpacity={0.7} />
                <stop offset="50%" stopColor="#a89f91" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#26211c" stopOpacity={0.65} />
              </linearGradient>
            </defs>
            <XAxis dataKey="index" hide />
            <YAxis domain={[-10, 10]} hide />
            <ReferenceLine y={0} stroke="#57534e" strokeDasharray="3 3" />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload[0]) return null
                const pt = payload[0].payload as GraphPoint
                return (
                  <div className="bg-stone-950/95 border border-stone-700 rounded-md px-2.5 py-1.5 text-xs shadow-xl">
                    <div className="font-semibold text-stone-100">{pt.label}</div>
                    <div className="text-stone-400 font-mono">
                      Eval: <span className="text-amber-300">{pt.evalText}</span>
                      {pt.classification ? ` · ${pt.classification}` : ''}
                    </div>
                  </div>
                )
              }}
            />
            <Area
              type="monotone"
              dataKey="evalValue"
              stroke="#e7dfd3"
              strokeWidth={1.75}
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
              activeDot={{ r: 5, fill: '#f59e0b', stroke: '#181512', strokeWidth: 1.5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
