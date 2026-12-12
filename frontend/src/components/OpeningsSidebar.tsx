import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Plus, Search, Trash2, X } from 'lucide-react'
import { PRESET_OPENINGS, type PresetOpening } from '../data/openings'
import type { SavedRepertoire } from '../types/chess'

export interface SidebarOpeningItem {
  id: string
  name: string
  eco?: string
  color: 'white' | 'black'
  pgn: string
  isCustom: boolean
}

interface OpeningsSidebarProps {
  customRepertoires: SavedRepertoire[]
  activeOpeningId: string | null
  isDrillActive: boolean
  onSelectOpening: (item: SidebarOpeningItem) => void
  onAddCustom: (name: string, pgn: string, color: 'white' | 'black', eco?: string) => void
  onDeleteCustom: (id: string) => void
}

export function OpeningsSidebar({
  customRepertoires,
  activeOpeningId,
  isDrillActive,
  onSelectOpening,
  onAddCustom,
  onDeleteCustom,
}: OpeningsSidebarProps) {
  const [query, setQuery] = useState('')
  const [colorFilter, setColorFilter] = useState<'all' | 'white' | 'black'>('all')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isAddingCustom, setIsAddingCustom] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customEco, setCustomEco] = useState('')
  const [customColor, setCustomColor] = useState<'white' | 'black'>('white')
  const [customPgn, setCustomPgn] = useState('')
  const [customError, setCustomError] = useState<string | null>(null)

  const allItems = useMemo<SidebarOpeningItem[]>(() => {
    const customItems: SidebarOpeningItem[] = customRepertoires.map((r) => ({
      id: r.id,
      name: r.name,
      eco: r.eco,
      color: r.color,
      pgn: r.pgn,
      isCustom: true,
    }))
    const presetItems: SidebarOpeningItem[] = PRESET_OPENINGS.map((p: PresetOpening) => ({
      id: p.id,
      name: p.name,
      eco: p.eco,
      color: p.color,
      pgn: p.pgn,
      isCustom: false,
    }))
    return [...customItems, ...presetItems]
  }, [customRepertoires])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allItems.filter((item) => {
      if (colorFilter !== 'all' && item.color !== colorFilter) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        (item.eco && item.eco.toLowerCase().includes(q))
      )
    })
  }, [allItems, colorFilter, query])

  const whiteItems = useMemo(
    () => filtered.filter((i) => i.color === 'white'),
    [filtered]
  )
  const blackItems = useMemo(
    () => filtered.filter((i) => i.color === 'black'),
    [filtered]
  )

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!customName.trim()) {
      setCustomError('Enter an opening name.')
      return
    }
    if (!customPgn.trim()) {
      setCustomError('Paste a PGN line.')
      return
    }
    setCustomError(null)
    onAddCustom(
      customName.trim(),
      customPgn.trim(),
      customColor,
      customEco.trim().toUpperCase() || undefined
    )
    setCustomName('')
    setCustomEco('')
    setCustomPgn('')
    setIsAddingCustom(false)
  }

  const renderGroup = (title: string, items: SidebarOpeningItem[]) => {
    if (items.length === 0) return null
    return (
      <div className="space-y-1">
        <div className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6d655d] dark:text-[#9c948b]">
          {title}
        </div>
        <div className="space-y-0.5">
          {items.map((item) => {
            const isActive = isDrillActive && activeOpeningId === item.id
            return (
              <div
                key={item.id}
                className={`group flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 transition ${
                  isActive
                    ? 'bg-[#4e7357] text-[#f4f6f4]'
                    : 'hover:bg-[#efebe4] dark:hover:bg-[#262320] text-[#231f1c] dark:text-[#ebe6df]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectOpening(item)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
                      item.color === 'white'
                        ? 'bg-[#f4efe7] border-[#b7afa3]'
                        : 'bg-[#2a2724] border-[#787067]'
                    }`}
                  />
                  <span className="text-xs font-medium truncate flex-1">{item.name}</span>
                  {item.eco && (
                    <span
                      className={`text-[10px] font-mono tabular-nums shrink-0 ${
                        isActive
                          ? 'text-[#dce5de]'
                          : 'text-[#7b7268] dark:text-[#9c948b]'
                      }`}
                    >
                      {item.eco}
                    </span>
                  )}
                </button>
                {item.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustom(item.id)}
                    title="Delete custom opening"
                    className={`p-0.5 rounded opacity-65 hover:opacity-100 cursor-pointer ${
                      isActive
                        ? 'text-[#f4f6f4] hover:bg-black/15'
                        : 'text-[#8c8379] hover:text-[#b85c5c]'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <aside className="w-full bg-[#ffffff] dark:bg-[#1c1a18] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] rounded-xl flex flex-col lg:h-[calc(100vh-5.25rem)] lg:min-h-[600px] overflow-hidden">
      {/* Header / Mobile Collapse Toggle */}
      <div className="px-3 py-2.5 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] flex items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#231f1c] dark:text-[#ebe6df]">
            Openings Drill
          </h2>
          <p className="text-[11px] text-[#6d655d] dark:text-[#9c948b]">
            Click any line to drill
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[#efebe4] dark:bg-[#262320] text-[#231f1c] dark:text-[#d8d2ca] cursor-pointer"
        >
          {mobileOpen ? 'Hide' : 'Show'}
          {mobileOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Collapsible body on <lg, always visible on lg+ */}
      <div className={`${mobileOpen ? 'flex' : 'hidden'} lg:flex flex-col flex-1 min-h-0`}>
        {/* Search & Filter */}
        <div className="p-2.5 space-y-2 border-b border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8c8379] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search opening or ECO…"
              className="w-full rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] pl-8 pr-2.5 py-1.5 text-xs text-[#231f1c] dark:text-[#ebe6df] placeholder:text-[#8c8379] dark:placeholder:text-[#7c746c] focus:outline-none focus:border-[#4e7357]"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
            {(['all', 'white', 'black'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setColorFilter(f)}
                className={`py-1 rounded-md text-[11px] font-medium capitalize transition cursor-pointer ${
                  colorFilter === f
                    ? 'bg-[#4e7357] text-[#f4f6f4]'
                    : 'text-[#6d655d] dark:text-[#9c948b] hover:text-[#231f1c] dark:hover:text-[#ebe6df]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Opening List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-3 min-h-[200px]">
          {renderGroup('Play as White', whiteItems)}
          {renderGroup('Play as Black', blackItems)}
          {whiteItems.length === 0 && blackItems.length === 0 && (
            <div className="text-xs text-[#8c8379] dark:text-[#9c948b] text-center py-6">
              No openings match your filter.
            </div>
          )}
        </div>

        {/* Custom Repertoire Inline Form or + Add Custom Button */}
        <div className="p-2.5 border-t border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] shrink-0">
          {isAddingCustom ? (
            <form onSubmit={handleSaveCustom} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#231f1c] dark:text-[#ebe6df]">
                  Add Custom Opening
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingCustom(false)
                    setCustomError(null)
                  }}
                  className="text-[#8c8379] hover:text-[#231f1c] dark:hover:text-[#ebe6df] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-[1fr_64px] gap-1.5">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Opening name"
                  className="rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] px-2 py-1 text-xs text-[#231f1c] dark:text-[#ebe6df] focus:outline-none focus:border-[#4e7357]"
                />
                <input
                  type="text"
                  value={customEco}
                  onChange={(e) => setCustomEco(e.target.value)}
                  placeholder="ECO"
                  maxLength={4}
                  className="rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] px-2 py-1 text-xs font-mono uppercase text-[#231f1c] dark:text-[#ebe6df] focus:outline-none focus:border-[#4e7357]"
                />
              </div>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)]">
                {(['white', 'black'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCustomColor(c)}
                    className={`py-1 rounded-md text-[11px] font-medium capitalize cursor-pointer ${
                      customColor === c
                        ? 'bg-[#4e7357] text-[#f4f6f4]'
                        : 'text-[#6d655d] dark:text-[#9c948b]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <textarea
                value={customPgn}
                onChange={(e) => setCustomPgn(e.target.value)}
                rows={3}
                placeholder="Paste PGN e.g. 1. e4 c5 2. Nf3 d6"
                className="w-full rounded-lg bg-[#f5f2ed] dark:bg-[#141312] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] p-2 text-[11px] font-mono text-[#231f1c] dark:text-[#ebe6df] focus:outline-none focus:border-[#4e7357]"
              />
              {customError && (
                <div className="text-[11px] text-[#b85c5c]">{customError}</div>
              )}
              <button
                type="submit"
                className="w-full py-1.5 rounded-lg bg-[#4e7357] hover:bg-[#5b8465] text-[#f4f6f4] text-xs font-medium transition cursor-pointer"
              >
                Save Opening
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingCustom(true)}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#efebe4] dark:bg-[#262320] hover:bg-[#e6e0d6] dark:hover:bg-[#302c28] border border-[#e5dfd6] dark:border-[rgba(255,248,240,0.08)] text-xs font-medium text-[#231f1c] dark:text-[#d8d2ca] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
