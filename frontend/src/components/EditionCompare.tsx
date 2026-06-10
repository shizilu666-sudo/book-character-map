import { useState, useEffect, useMemo } from 'react'
import { getEdition } from '../utils/api'
import type { Work, EditionDetail } from '../types'
import { getFactionColor } from '../types'

interface EditionCompareProps {
  isOpen: boolean
  onClose: () => void
  work: Work
}

export default function EditionCompare({ isOpen, onClose, work }: EditionCompareProps) {
  const [edA, setEdA] = useState<string>(work.editions?.[0]?.id || '')
  const [edB, setEdB] = useState<string>(work.editions?.[1]?.id || work.editions?.[0]?.id || '')
  const [detailA, setDetailA] = useState<EditionDetail | null>(null)
  const [detailB, setDetailB] = useState<EditionDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (edA === edB) { setDetailA(null); setDetailB(null); setLoadError(''); return }
    if (isOpen && edA && edB) loadEditions()
  }, [isOpen, edA, edB])

  async function loadEditions() {
    if (edA === edB) return
    setLoading(true); setLoadError('')
    try {
      const [a, b] = await Promise.all([getEdition(work.id, edA), getEdition(work.id, edB)])
      setDetailA(a); setDetailB(b)
    } catch (e: any) {
      setLoadError(e.message || '加载版本失败')
      setDetailA(null); setDetailB(null)
    } finally { setLoading(false) }
  }

  const diff = useMemo(() => {
    if (!detailA?.analysis || !detailB?.analysis) return null
    const charsA = new Map(detailA.analysis.characters.map(c => [c.id, c]))
    const charsB = new Map(detailB.analysis.characters.map(c => [c.id, c]))
    // 关系 key 包含类型，避免同端点不同类型合并
    const relKey = (r: { source: string; target: string; type: string }) => `${r.source}->${r.target}::${r.type}`
    const relsA = new Set(detailA.analysis.relations.map(relKey))
    const relsB = new Set(detailB.analysis.relations.map(relKey))

    const addedChars = detailB.analysis.characters.filter(c => !charsA.has(c.id))
    const removedChars = detailA.analysis.characters.filter(c => !charsB.has(c.id))
    const addedRels = detailB.analysis.relations.filter(r => !relsA.has(relKey(r)))
    const removedRels = detailA.analysis.relations.filter(r => !relsB.has(relKey(r)))

    // 别名差异（排序后比较）
    const aliasA = detailA.characterAliases || {}
    const aliasB = detailB.characterAliases || {}
    const namesA = detailA.characterNames || {}
    const namesB = detailB.characterNames || {}
    const allCharIds = new Set([...Object.keys(aliasA), ...Object.keys(aliasB)])
    const aliasDiffs: Array<{ id: string; name: string; a: string[]; b: string[] }> = []
    for (const id of allCharIds) {
      const a = [...(aliasA[id] || [])].sort()
      const b = [...(aliasB[id] || [])].sort()
      if (JSON.stringify(a) !== JSON.stringify(b)) {
        const char = work.characters.find(c => c.id === id)
        aliasDiffs.push({ id, name: char?.canonicalName || id, a, b })
      }
    }
    aliasDiffs.sort((x, y) => x.name.localeCompare(y.name, 'zh'))

    const nameRows = work.characters.map(character => ({
      id: character.id,
      canonicalName: character.canonicalName,
      a: namesA[character.id] || character.canonicalName,
      b: namesB[character.id] || character.canonicalName,
    })).sort((x, y) => Number(x.a === x.b) - Number(y.a === y.b) || x.canonicalName.localeCompare(y.canonicalName, 'zh'))

    const eventKey = (event: { title: string }) => event.title
    const eventsA = new Set(detailA.analysis.keyEvents.map(eventKey))
    const eventsB = new Set(detailB.analysis.keyEvents.map(eventKey))
    const addedEvents = detailB.analysis.keyEvents.filter(event => !eventsA.has(eventKey(event)))
    const removedEvents = detailA.analysis.keyEvents.filter(event => !eventsB.has(eventKey(event)))

    return { addedChars, removedChars, addedRels, removedRels, aliasDiffs, nameRows, addedEvents, removedEvents }
  }, [detailA, detailB, work.characters])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 animate-fade-in" onClick={onClose}>
      <div className="panel p-6 w-[760px] max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <p className="eyebrow mb-2">Edition comparison</p>
        <h2 className="literary-title text-title text-text mb-4">人物译名与版本差异</h2>

        {/* 版本选择 */}
        <div className="flex gap-3 mb-4">
          <div className="flex-1">
            <label className="text-tiny text-text-muted mb-1 block">版本 A</label>
            <select value={edA} onChange={e => setEdA(e.target.value)} className="input !py-1 text-caption">
              {work.editions?.map(ed => <option key={ed.id} value={ed.id}>{ed.label}</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-tiny text-text-muted mb-1 block">版本 B</label>
            <select value={edB} onChange={e => setEdB(e.target.value)} className="input !py-1 text-caption">
              {work.editions?.map(ed => <option key={ed.id} value={ed.id}>{ed.label}</option>)}
            </select>
          </div>
        </div>

        {/* 同版本警告 */}
        {edA === edB && (
          <div className="flex-1 flex items-center justify-center py-12 text-caption text-text-muted">
            请选择两个不同的版本
          </div>
        )}

        {/* 加载错误 */}
        {edA !== edB && loadError && (
          <div className="flex-1 flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-caption text-red-400 mb-2">{loadError}</p>
              <button onClick={loadEditions} className="btn-secondary text-tiny">重试</button>
            </div>
          </div>
        )}

        {/* 加载中 */}
        {edA !== edB && !loadError && loading && (
          <div className="flex-1 flex items-center justify-center py-12"><div className="spinner" /></div>
        )}

        {/* 加载完成但无数据 */}
        {edA !== edB && !loadError && !loading && !diff && (
          <div className="flex-1 flex items-center justify-center py-12 text-caption text-text-muted">
            加载中...
          </div>
        )}

        {/* 对比结果 */}
        {edA !== edB && !loadError && !loading && diff && (
          <div className="flex-1 overflow-y-auto space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="panel-inset p-3">
                <div className="text-tiny text-text-muted mb-1">版本 A</div>
                <div className="text-caption text-text">{detailA?.analysis?.characters.length || 0} 人物 · {detailA?.analysis?.relations.length || 0} 关系</div>
              </div>
              <div className="panel-inset p-3">
                <div className="text-tiny text-text-muted mb-1">版本 B</div>
                <div className="text-caption text-text">{detailB?.analysis?.characters.length || 0} 人物 · {detailB?.analysis?.relations.length || 0} 关系</div>
              </div>
            </div>

            <div>
              <h3 className="text-tiny text-accent mb-1">人物译名对照</h3>
              <div className="border border-border">
                <div className="grid grid-cols-3 gap-2 px-3 py-2 bg-surface-overlay text-tiny text-text-muted">
                  <span>作品级人物</span><span>版本 A</span><span>版本 B</span>
                </div>
                {diff.nameRows.map(row => (
                  <div key={row.id} className={`grid grid-cols-3 gap-2 px-3 py-2 border-t border-border text-caption ${row.a !== row.b ? 'bg-accent-muted' : ''}`}>
                    <span className="text-text-muted">{row.canonicalName}</span>
                    <span className="text-text">{row.a}</span>
                    <span className="text-text">{row.b}</span>
                  </div>
                ))}
              </div>
            </div>

            {diff.addedChars.length > 0 && (
              <div>
                <h3 className="text-tiny text-green-400 mb-1">+ 新增人物 ({diff.addedChars.length})</h3>
                <div className="space-y-px">
                  {diff.addedChars.map(c => (
                    <div key={c.id} className="flex items-center gap-2 px-3 py-1.5 bg-surface-overlay">
                      <div className="w-4 h-4 flex items-center justify-center text-tiny text-white" style={{ backgroundColor: getFactionColor(c.faction) }}>{c.name[0]}</div>
                      <span className="text-caption text-text">{c.name}</span>
                      <span className="text-tiny text-text-muted">{c.role}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {diff.removedChars.length > 0 && (
              <div>
                <h3 className="text-tiny text-red-400 mb-1">- 移除人物 ({diff.removedChars.length})</h3>
                <div className="space-y-px">
                  {diff.removedChars.map(c => (
                    <div key={c.id} className="flex items-center gap-2 px-3 py-1.5 bg-surface-overlay">
                      <div className="w-4 h-4 flex items-center justify-center text-tiny text-white" style={{ backgroundColor: getFactionColor(c.faction) }}>{c.name[0]}</div>
                      <span className="text-caption text-text">{c.name}</span>
                      <span className="text-tiny text-text-muted">{c.role}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {diff.addedRels.length > 0 && (
              <div>
                <h3 className="text-tiny text-green-400 mb-1">+ 新增关系 ({diff.addedRels.length})</h3>
                <div className="space-y-px">
                  {diff.addedRels.map((r, i) => {
                    const sName = work.characters.find(c => c.id === r.source)?.canonicalName || r.source
                    const tName = work.characters.find(c => c.id === r.target)?.canonicalName || r.target
                    return (
                      <div key={`${r.source}-${r.target}-${r.type}-${i}`} className="px-3 py-1.5 bg-surface-overlay text-caption text-text">
                        {sName} → {tName} <span className="text-tiny text-accent ml-1">{r.type}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {diff.removedRels.length > 0 && (
              <div>
                <h3 className="text-tiny text-red-400 mb-1">- 移除关系 ({diff.removedRels.length})</h3>
                <div className="space-y-px">
                  {diff.removedRels.map((r, i) => {
                    const sName = work.characters.find(c => c.id === r.source)?.canonicalName || r.source
                    const tName = work.characters.find(c => c.id === r.target)?.canonicalName || r.target
                    return (
                      <div key={`${r.source}-${r.target}-${r.type}-${i}`} className="px-3 py-1.5 bg-surface-overlay text-caption text-text">
                        {sName} → {tName} <span className="text-tiny text-accent ml-1">{r.type}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {diff.aliasDiffs.length > 0 && (
              <div>
                <h3 className="text-tiny text-accent mb-1">别名差异 ({diff.aliasDiffs.length})</h3>
                <div className="space-y-px">
                  {diff.aliasDiffs.map(d => (
                    <div key={d.id} className="px-3 py-1.5 bg-surface-overlay">
                      <div className="text-caption text-text mb-0.5">{d.name}</div>
                      <div className="text-tiny text-text-muted">A: {d.a.length > 0 ? d.a.join(' / ') : '（无别名）'}</div>
                      <div className="text-tiny text-text-muted">B: {d.b.length > 0 ? d.b.join(' / ') : '（无别名）'}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(diff.addedEvents.length > 0 || diff.removedEvents.length > 0) && (
              <div>
                <h3 className="text-tiny text-accent mb-1">事件差异</h3>
                {diff.addedEvents.map((event, i) => <div key={`add-${i}`} className="px-3 py-1.5 bg-surface-overlay text-caption text-green-400">+ {event.title}</div>)}
                {diff.removedEvents.map((event, i) => <div key={`remove-${i}`} className="px-3 py-1.5 bg-surface-overlay text-caption text-red-400">- {event.title}</div>)}
              </div>
            )}

            {diff.nameRows.every(row => row.a === row.b) && diff.addedChars.length === 0 && diff.removedChars.length === 0 && diff.addedRels.length === 0 && diff.removedRels.length === 0 && diff.aliasDiffs.length === 0 && diff.addedEvents.length === 0 && diff.removedEvents.length === 0 && (
              <div className="text-center py-8 text-caption text-text-muted">两个版本无差异</div>
            )}
          </div>
        )}

        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="btn-secondary">关闭</button>
        </div>
      </div>
    </div>
  )
}
