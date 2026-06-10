import { useState } from 'react'
import type { BookData, Character, KeyEvent, DetailPanelMode } from '../types'
import { getFactionColor } from '../types'

export interface FilterState {
  factionFilter: string
  relationTypeFilter: string
  search: string
}

interface SidebarProps {
  data: BookData
  selectedDetail: DetailPanelMode
  onSelectCharacter: (character: Character) => void
  onSelectEvent: (event: KeyEvent) => void
  filter: FilterState
  onFilterChange: (f: FilterState) => void
}

export default function Sidebar({ data, selectedDetail, onSelectCharacter, onSelectEvent, filter, onFilterChange }: SidebarProps) {
  const [tab, setTab] = useState<'characters' | 'events' | 'filters'>('characters')

  const factions = Array.from(new Set(data.characters.map(c => c.faction).filter(Boolean)))
  const relationTypes = Array.from(new Set(data.relations.map(r => r.type)))

  const chars = data.characters
    .filter(c => {
      if (filter.factionFilter && c.faction !== filter.factionFilter) return false
      if (filter.search && !c.name.includes(filter.search) && !c.description.includes(filter.search)) return false
      return true
    })
    .sort((a, b) => b.importance - a.importance)

  const events = data.keyEvents
    .filter(e => !filter.search || e.title.includes(filter.search) || e.description.includes(filter.search))

  const update = (p: Partial<FilterState>) => onFilterChange({ ...filter, ...p })
  const hasFilter = !!(filter.factionFilter || filter.relationTypeFilter)

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 pt-5 pb-3">
        <p className="eyebrow mb-2">Current work</p>
        <h2 className="literary-title text-title text-text">{data.bookTitle}</h2>
        <p className="text-tiny text-text-muted leading-relaxed mt-1 line-clamp-2">{data.summary}</p>
        <div className="flex gap-4 mt-3 text-tiny text-text-muted font-mono" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span>{data.characters.length} 人物</span>
          <span>{data.relations.length} 关系</span>
        </div>
      </div>

      <div className="px-3 pb-2">
        <input type="text" value={filter.search} onChange={e => update({ search: e.target.value })}
          placeholder="检索人物或事件..." className="input !py-1.5 text-caption" />
      </div>

      <div className="flex px-3 border-b border-border">
        {([
          { key: 'characters' as const, label: '人物' },
          { key: 'events' as const, label: '事件' },
          { key: 'filters' as const, label: '筛选' },
        ]).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-3 py-2 text-caption font-medium transition-colors relative
              ${tab === t.key ? 'text-text' : 'text-text-muted hover:text-text-secondary'}`}>
            {t.label}
            {t.key === 'filters' && hasFilter && <span className="w-1.5 h-1.5 bg-accent rounded-full absolute top-1.5 right-1.5" />}
            {tab === t.key && <div className="absolute bottom-0 left-3 right-3 h-px bg-accent" />}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'characters' && (
          <div className="p-2">
            {chars.length === 0 && <div className="text-center text-text-muted text-caption py-8">无匹配结果</div>}
            {chars.map(c => {
              const color = getFactionColor(c.faction)
              const sel = selectedDetail.type === 'character' && selectedDetail.character.id === c.id
              return (
                <button key={c.id} onClick={() => onSelectCharacter(c)}
                  className={`w-full text-left px-3 py-2 transition-colors flex items-center gap-3
                    ${sel ? 'bg-accent-muted' : 'hover:bg-surface-overlay'}`}>
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-tiny text-white shrink-0 font-serif"
                    style={{ backgroundColor: color }}>{c.name[0]}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-caption text-text truncate">{c.name}</div>
                    <div className="text-tiny text-text-muted truncate">{c.role}</div>
                  </div>
                  <span className="text-tiny text-text-muted tabular-nums font-mono">{c.importance}</span>
                </button>
              )
            })}
          </div>
        )}

        {tab === 'events' && (
          <div className="p-2 space-y-px">
            {events.length === 0 && <div className="text-center text-text-muted text-caption py-8">无匹配事件</div>}
            {events.map((e, i) => (
              <button key={i} onClick={() => onSelectEvent(e)}
                className="w-full text-left px-3 py-2.5 hover:bg-surface-overlay transition-colors">
                <div className="text-caption text-text mb-0.5">{e.title}</div>
                <p className="text-tiny text-text-muted line-clamp-2 leading-relaxed">{e.description}</p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {e.relatedCharacters.map(id => {
                    const ch = data.characters.find(c => c.id === id)
                    return ch ? <span key={id} className="tag">{ch.name}</span> : null
                  })}
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === 'filters' && (
          <div className="px-4 py-3 space-y-5">
            <div>
              <label className="text-caption text-text-secondary mb-2 block">阵营</label>
              <div className="flex flex-wrap gap-1">
                <button onClick={() => update({ factionFilter: '' })}
                  className={`tag cursor-pointer ${!filter.factionFilter ? 'tag-accent' : ''}`}>全部</button>
                {factions.map(f => (
                  <button key={f} onClick={() => update({ factionFilter: filter.factionFilter === f ? '' : f })}
                    className="tag cursor-pointer"
                    style={filter.factionFilter === f ? { backgroundColor: `${getFactionColor(f)}20`, color: getFactionColor(f) } : {}}>
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-caption text-text-secondary mb-2 block">关系类型</label>
              <div className="flex flex-wrap gap-1">
                <button onClick={() => update({ relationTypeFilter: '' })}
                  className={`tag cursor-pointer ${!filter.relationTypeFilter ? 'tag-accent' : ''}`}>全部</button>
                {relationTypes.map(t => (
                  <button key={t} onClick={() => update({ relationTypeFilter: filter.relationTypeFilter === t ? '' : t })}
                    className={`tag cursor-pointer ${filter.relationTypeFilter === t ? 'tag-accent' : ''}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {hasFilter && (
              <div className="panel-inset p-3 space-y-1">
                <div className="text-tiny text-text-muted mb-1">当前筛选</div>
                {filter.factionFilter && (
                  <div className="flex items-center justify-between text-caption">
                    <span className="text-text-secondary">阵营: {filter.factionFilter}</span>
                    <button onClick={() => update({ factionFilter: '' })} className="text-text-muted hover:text-text">✕</button>
                  </div>
                )}
                {filter.relationTypeFilter && (
                  <div className="flex items-center justify-between text-caption">
                    <span className="text-text-secondary">关系: {filter.relationTypeFilter}</span>
                    <button onClick={() => update({ relationTypeFilter: '' })} className="text-text-muted hover:text-text">✕</button>
                  </div>
                )}
              </div>
            )}

            <button onClick={() => onFilterChange({ factionFilter: '', relationTypeFilter: '', search: '' })}
              className="btn-secondary w-full text-tiny">重置筛选</button>
          </div>
        )}
      </div>
    </div>
  )
}
