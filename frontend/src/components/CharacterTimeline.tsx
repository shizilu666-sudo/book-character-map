import { useMemo, useRef } from 'react'
import type { BookData, Character } from '../types'
import { getFactionColor } from '../types'

interface CharacterTimelineProps {
  data: BookData
  onSelectCharacter: (c: Character) => void
  onClose: () => void
}

export default function CharacterTimeline({ data, onSelectCharacter, onClose }: CharacterTimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  const maxChapter = useMemo(() => {
    const chs = data.characters.flatMap(c => c.chapters || [])
    return chs.length > 0 ? Math.max(...chs) : 30
  }, [data])

  const chapters = useMemo(() => Array.from({ length: maxChapter }, (_, i) => i + 1), [maxChapter])

  const sortedChars = useMemo(
    () => [...data.characters].sort((a, b) => {
      const aFirst = Math.min(...(a.chapters || [999]))
      const bFirst = Math.min(...(b.chapters || [999]))
      return aFirst - bFirst
    }),
    [data.characters]
  )

  // 事件按章节分组
  const eventsByChapter = useMemo(() => {
    const map = new Map<number, typeof data.keyEvents>()
    for (const e of data.keyEvents) {
      const ch = e.chapter || 0
      if (!map.has(ch)) map.set(ch, [])
      map.get(ch)!.push(e)
    }
    return map
  }, [data.keyEvents])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 animate-fade-in" onClick={onClose}>
      <div className="panel p-6 w-[90vw] max-w-[1200px] max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-tiny text-text-muted mb-1">TIMELINE</p>
            <h2 className="text-title text-text">人物出场时间线</h2>
          </div>
          <button onClick={onClose} className="btn-ghost w-6 h-6">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-auto">
          <div className="min-w-max">
            {/* 章节表头 */}
            <div className="flex border-b border-border sticky top-0 bg-surface z-10">
              <div className="w-32 shrink-0 px-3 py-2 text-tiny text-text-muted">人物</div>
              {chapters.map(ch => (
                <div key={ch} className="w-12 shrink-0 text-center text-tiny text-text-muted py-2 border-l border-border/50 tabular-nums">
                  {ch}
                </div>
              ))}
            </div>

            {/* 事件行 */}
            {data.keyEvents.length > 0 && (
              <div className="flex border-b border-border/50">
                <div className="w-32 shrink-0 px-3 py-1.5 text-tiny text-accent flex items-center">事件</div>
                <div className="flex flex-1">
                  {chapters.map(ch => {
                    const events = eventsByChapter.get(ch) || []
                    return (
                      <div key={ch} className="w-12 shrink-0 flex items-center justify-center border-l border-border/30">
                        {events.length > 0 && (
                          <div className="w-2 h-2 rounded-full bg-accent" title={events.map(e => e.title).join('、')} />
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* 人物行 */}
            {sortedChars.map(char => {
              const color = getFactionColor(char.faction)
              const charChapters = new Set(char.chapters || [])
              const charEvents = data.keyEvents.filter(e => e.relatedCharacters.includes(char.id))
              const eventChapters = new Set(charEvents.map(e => e.chapter).filter(Boolean) as number[])

              return (
                <div key={char.id} className="flex hover:bg-surface-overlay transition-colors group">
                  <button
                    onClick={() => onSelectCharacter(char)}
                    className="w-32 shrink-0 px-3 py-1.5 text-left flex items-center gap-2 border-b border-border/30"
                  >
                    <div className="w-4 h-4 rounded flex items-center justify-center text-tiny text-white shrink-0"
                      style={{ backgroundColor: color }}>{char.name[0]}</div>
                    <span className="text-caption text-text-secondary truncate group-hover:text-text transition-colors">
                      {char.name}
                    </span>
                  </button>
                  <div className="flex flex-1">
                    {chapters.map(ch => {
                      const hasChapter = charChapters.has(ch)
                      const hasEvent = eventChapters.has(ch)
                      return (
                        <div key={ch} className="w-12 shrink-0 flex items-center justify-center border-l border-border/30 border-b border-b-border/30">
                          {hasChapter && (
                            <div
                              className="w-3 h-3 rounded-full transition-transform group-hover:scale-110"
                              style={{ backgroundColor: color, opacity: hasEvent ? 1 : 0.5 }}
                              title={hasEvent ? charEvents.filter(e => e.chapter === ch).map(e => e.title).join('、') : ''}
                            />
                          )}
                          {!hasChapter && hasEvent && (
                            <div className="w-1.5 h-1.5 rounded-full bg-accent/60" />
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* 图例 */}
        <div className="flex items-center gap-4 mt-3 pt-3 border-t border-border text-tiny text-text-muted">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-accent opacity-50" /> 出场
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-accent" /> 有关键事件
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-accent/60" /> 仅事件出场
          </span>
        </div>
      </div>
    </div>
  )
}
