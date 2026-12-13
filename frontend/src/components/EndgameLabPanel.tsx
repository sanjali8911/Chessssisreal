import { useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { ENDGAME_LESSONS, type EndgameLesson } from '../data/endgames'
import type { EndgameProgressEntry } from '../types/chess'

interface EndgameLabPanelProps {
  activeLessonId: string
  endgameProgress: Record<string, EndgameProgressEntry>
  status: 'playing' | 'won' | 'drawn' | 'lost'
  feedback: string
  moveCount: number
  moveHistorySan: string[]
  replayStepIndex: number | null
  isEngineThinking: boolean
  isDeepDiving: boolean
  deepDiveText: string | null
  deepDiveModel?: string | null
  deepDiveError: string | null
  onSelectLesson: (lesson: EndgameLesson) => void
  onRestartLesson: () => void
  onDeepDiveAI: () => void
  onSelectReplayStep: (step: number | null) => void
}

export function EndgameLabPanel({
  activeLessonId,
  endgameProgress,
  status,
  feedback,
  moveCount,
  moveHistorySan,
  replayStepIndex,
  isEngineThinking,
  isDeepDiving,
  deepDiveText,
  deepDiveModel,
  deepDiveError,
  onSelectLesson,
  onRestartLesson,
  onDeepDiveAI,
  onSelectReplayStep,
}: EndgameLabPanelProps) {
  const [showHint, setShowHint] = useState(false)
  const [showTheory, setShowTheory] = useState(false)
  const activeLesson =
    ENDGAME_LESSONS.find((l) => l.id === activeLessonId) || ENDGAME_LESSONS[0]
  const completedCount = ENDGAME_LESSONS.filter((l) => endgameProgress[l.id]?.completed).length

  return (
    <div className="flex flex-col gap-2.5 w-full lg:h-[calc(100vh-5rem)] lg:min-h-[680px]">
      {/* Active Endgame Header Card */}
      <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl p-3 space-y-2.5 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-[#231f1c] dark:text-[#ebe6df]">
                {activeLesson.title}
              </h2>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                  activeLesson.goal === 'win'
                    ? 'bg-[#4e7357]/15 text-[#3f5e47] dark:text-[#86b48a]'
                    : 'bg-[#6688a8]/15 text-[#476887] dark:text-[#88a8c7]'
                }`}
              >
                Goal: {activeLesson.goal} as {activeLesson.playerColor}
              </span>
            </div>
            <p className="text-xs text-[#6d655d] dark:text-[#9c948b] mt-0.5 tabular-nums">
              {activeLesson.category} · Target {activeLesson.rating} · Moves: {moveCount}
            </p>
          </div>

          <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-md bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#4e7357] dark:text-[#86b48a] shrink-0">
            {completedCount}/{ENDGAME_LESSONS.length}
          </span>
        </div>

        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border ${
            status === 'won' || status === 'drawn'
              ? 'bg-[#4e7357]/12 border-[#4e7357]/35 text-[#3f5e47] dark:text-[#86b48a]'
              : status === 'lost'
                ? 'bg-[#b85c5c]/10 border-[#b85c5c]/30 text-[#904141] dark:text-[#cf7c7c]'
                : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca]'
          }`}
        >
          {isEngineThinking ? (
            <Cpu className="w-4 h-4 animate-spin text-[#4e7357] shrink-0" />
          ) : (status === 'won' || status === 'drawn') ? (
            <Trophy className="w-4 h-4 shrink-0" />
          ) : null}
          <span>{isEngineThinking ? 'Stockfish is calculating its defense…' : feedback}</span>
        </div>

        {showHint && (
          <div className="text-xs leading-relaxed text-[#231f1c] dark:text-[#d8d2ca] bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg px-3 py-2">
            {activeLesson.hint}
          </div>
        )}

        {showTheory && (
          <div className="text-xs leading-relaxed text-[#231f1c] dark:text-[#d8d2ca] bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7f5c39] dark:text-[#c49c73]">
                <BookOpen className="w-3.5 h-3.5" />
                Endgame Principle
              </span>
              <button
                type="button"
                onClick={onDeepDiveAI}
                disabled={isDeepDiving || isEngineThinking}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-[11px] font-medium transition disabled:opacity-45 cursor-pointer"
              >
                {isDeepDiving ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {isDeepDiving ? 'Analyzing…' : 'Deep Dive (AI)'}
              </button>
            </div>
            <p>{activeLesson.theory}</p>

            {deepDiveError && (
              <div className="text-[11px] text-[#904141] dark:text-[#cf7c7c] bg-[#b85c5c]/10 border border-[#b85c5c]/30 rounded-lg px-2.5 py-1.5">
                {deepDiveError}
              </div>
            )}

            {deepDiveText && (
              <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg px-2.5 py-2 space-y-1">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
                  <span>Grounded AI Coach</span>
                  {deepDiveModel && <span className="font-mono">{deepDiveModel}</span>}
                </div>
                <p className="text-[#231f1c] dark:text-[#ebe6df]">{deepDiveText}</p>
              </div>
            )}
          </div>
        )}

        {status !== 'playing' && moveHistorySan.length > 0 && (() => {
          const activePly = replayStepIndex ?? moveHistorySan.length
          return (
            <div className="bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-lg px-2.5 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#6d655d] dark:text-[#9c948b]">
                  Replay Moves ({activePly}/{moveHistorySan.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous move"
                    onClick={() => onSelectReplayStep(Math.max(0, activePly - 1))}
                    disabled={activePly <= 0}
                    className="p-1 rounded bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] text-[#231f1c] dark:text-[#d8d2ca] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next move"
                    onClick={() => {
                      const next = Math.min(moveHistorySan.length, activePly + 1)
                      onSelectReplayStep(next >= moveHistorySan.length ? null : next)
                    }}
                    disabled={activePly >= moveHistorySan.length}
                    className="p-1 rounded bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] text-[#231f1c] dark:text-[#d8d2ca] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-xs font-mono tabular-nums flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {moveHistorySan.map((san, idx) => {
                  const plyNum = idx + 1
                  const isActive = activePly === plyNum
                  return (
                    <button
                      key={`${idx}-${san}`}
                      type="button"
                      onClick={() =>
                        onSelectReplayStep(plyNum >= moveHistorySan.length ? null : plyNum)
                      }
                      className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                        isActive
                          ? 'bg-[#4e7357] text-[#f4f6f4] font-semibold'
                          : 'bg-[#efebe4] dark:bg-[#262320] text-[#231f1c] dark:text-[#d8d2ca] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28]'
                      }`}
                    >
                      {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}
                      {san}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })()}

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#c4a35a] shrink-0" />
            <span className="truncate">{showHint ? 'Hide Hint' : 'Strategy Hint'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowTheory((v) => !v)}
            className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e5dfd6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-[#231f1c] dark:text-[#d8d2ca] text-xs font-medium transition cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#a67c52] shrink-0" />
            <span className="truncate">{showTheory ? 'Hide Theory' : 'Explain Theory'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowHint(false)
              setShowTheory(false)
              onRestartLesson()
            }}
            className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-xs font-medium transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Restart Position</span>
          </button>
        </div>
      </div>

      {/* 12 Endgame Lessons List */}
      <div className="bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl flex-1 min-h-[240px] flex flex-col overflow-hidden">
        <div className="shrink-0 px-3 py-2 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
            12 Essential Endgames (1000–1600)
          </span>
        </div>

        <div className="overflow-y-auto flex-1 p-2.5 space-y-1.5">
          {ENDGAME_LESSONS.map((lesson) => {
            const isSelected = lesson.id === activeLesson.id
            const prog = endgameProgress[lesson.id]
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => {
                  setShowHint(false)
                  setShowTheory(false)
                  onSelectLesson(lesson)
                }}
                className={`w-full text-left p-2.5 rounded-lg border transition flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-[#4e7357]/15 border-[#4e7357]/55'
                    : 'bg-[#f5f2ed] dark:bg-[#141312] border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] hover:border-[#4e7357]/40'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#231f1c] dark:text-[#ebe6df] truncate">
                      {lesson.title}
                    </span>
                    {prog?.completed && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#4e7357] dark:text-[#6a996e] shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] text-[#6d655d] dark:text-[#9c948b] tabular-nums">
                    {lesson.category} · {lesson.goal === 'win' ? 'Win' : 'Draw'} as {lesson.playerColor}
                  </div>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#6d655d] dark:text-[#9c948b] shrink-0">
                  {lesson.rating}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
