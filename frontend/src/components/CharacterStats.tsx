import { useMemo } from 'react'
import type { Character } from '../types'
import { getFactionColor } from '../types'

interface CharacterStatsProps {
  characters: Character[]
  onClose: () => void
}

export default function CharacterStats({ characters, onClose }: CharacterStatsProps) {
  const sorted = useMemo(() => [...characters].sort((a, b) => b.importance - a.importance), [characters])

  // 统计所有出场章节
  const allChapters = useMemo(() => {
    const chapters = new Set<number>()
    characters.forEach(c => c.chapters?.forEach(ch => chapters.add(ch)))
    return Array.from(chapters).sort((a, b) => a - b)
  }, [characters])

  const maxChapters = allChapters.length > 0 ? allChapters[allChapters.length - 1] : 0
  const maxAppearances = Math.max(...characters.map(c => c.chapters?.length || 0), 1)

  // 按阵营分组统计
  const factionStats = useMemo(() => {
    const map = new Map<string, number>()
    characters.forEach(c => { map.set(c.faction, (map.get(c.faction) || 0) + 1) })
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [characters])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface/80 animate-fade-in font-mono" onClick={onClose}>
      <div className="panel p-6 w-[700px] max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-title text-text">人物统计</h2>
          <button onClick={onClose} className="btn-ghost w-6 h-6">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
          </button>
        </div>

        {/* 概览 */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="panel-inset p-3 text-center">
            <div className="text-display text-text">{characters.length}</div>
            <div className="text-tiny text-text-muted">人物</div>
          </div>
          <div className="panel-inset p-3 text-center">
            <div className="text-display text-text">{factionStats.length}</div>
            <div className="text-tiny text-text-muted">阵营</div>
          </div>
          <div className="panel-inset p-3 text-center">
            <div className="text-display text-text">{maxChapters}</div>
            <div className="text-tiny text-text-muted">章节</div>
          </div>
        </div>

        {/* 阵营分布 */}
        <div className="mb-5">
          <h3 className="text-tiny text-text-muted mb-2">阵营分布</h3>
          <div className="space-y-1.5">
            {factionStats.map(([faction, count]) => (
              <div key={faction} className="flex items-center gap-3">
                <span className="text-caption text-text-secondary w-24 truncate">{faction}</span>
                <div className="flex-1 h-4 bg-surface-raised relative">
                  <div className="absolute left-0 top-0 h-full transition-all" style={{ width: `${(count / characters.length) * 100}%`, backgroundColor: getFactionColor(faction) }} />
                  <span className="absolute right-2 top-0 h-full flex items-center text-tiny text-text-muted font-mono tabular-nums">{count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 人物出场统计 */}
        <div className="flex-1 overflow-y-auto">
          <h3 className="text-tiny text-text-muted mb-2">出场统计</h3>
          {sorted.some(c => c.chapters && c.chapters.length > 0) ? (
            <div className="space-y-1">
              {sorted.map(char => {
                const appearances = char.chapters?.length || 0
                return (
                  <div key={char.id} className="flex items-center gap-2 py-1">
                    <div className="w-5 h-5 flex items-center justify-center text-tiny text-white shrink-0 font-mono"
                      style={{ backgroundColor: getFactionColor(char.faction) }}>{char.name[0]}</div>
                    <span className="text-caption text-text-secondary w-20 truncate">{char.name}</span>
                    <div className="flex-1 h-3 bg-surface-raised relative">
                      <div className="absolute left-0 top-0 h-full" style={{ width: `${(appearances / maxAppearances) * 100}%`, backgroundColor: getFactionColor(char.faction), opacity: 0.7 }} />
                    </div>
                    <span className="text-tiny text-text-muted font-mono tabular-nums w-6 text-right">{appearances}</span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-caption text-text-muted text-center py-4">暂无章节数据</p>
          )}
        </div>
      </div>
    </div>
  )
}
