import { useState, useEffect } from 'react'
import { getVersions } from '../utils/api'
import type { BookVersion, BookData } from '../types'

interface VersionCompareProps {
  isOpen: boolean
  onClose: () => void
  bookTitle: string
  onApplyVersion: (data: BookData) => void
}

export default function VersionCompare({ isOpen, onClose, bookTitle, onApplyVersion }: VersionCompareProps) {
  const [versions, setVersions] = useState<BookVersion[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedA, setSelectedA] = useState(0)
  const [selectedB, setSelectedB] = useState(1)

  useEffect(() => {
    if (isOpen && bookTitle) {
      setLoading(true)
      getVersions(bookTitle).then(v => { setVersions(v); setSelectedA(0); setSelectedB(Math.min(1, v.length - 1)) })
        .finally(() => setLoading(false))
    }
  }, [isOpen, bookTitle])

  if (!isOpen) return null

  const vA = versions[selectedA]
  const vB = versions[selectedB]

  function diff(a: BookData, b: BookData) {
    const aIds = new Set(a.characters.map(c => c.id))
    const bIds = new Set(b.characters.map(c => c.id))
    const added = b.characters.filter(c => !aIds.has(c.id))
    const removed = a.characters.filter(c => !bIds.has(c.id))
    const aRels = new Set(a.relations.map(r => `${r.source}-${r.target}`))
    const relsAdded = b.relations.filter(r => !aRels.has(`${r.source}-${r.target}`))
    return { added, removed, relsAdded, charCountDiff: b.characters.length - a.characters.length, relCountDiff: b.relations.length - a.relations.length }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface/80 animate-fade-in font-mono" onClick={onClose}>
      <div className="panel p-6 w-[640px] max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-title text-text">历史分析对比</h2>
            <p className="text-tiny text-text-muted mt-0.5">对比同一本书不同次整理的结果</p>
          </div>
          <button onClick={onClose} className="btn-ghost w-6 h-6">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8"><div className="spinner" /></div>
        ) : versions.length < 2 ? (
          <p className="text-caption text-text-muted text-center py-8">需要至少 2 个版本（使用「重新生成」）</p>
        ) : (
          <>
            <div className="flex gap-4 mb-4">
              <div className="flex-1">
                <label className="text-tiny text-text-muted block mb-1">版本 A</label>
                <select value={selectedA} onChange={e => setSelectedA(parseInt(e.target.value))}
                  className="input !py-1.5 text-caption">
                  {versions.map((v, i) => <option key={i} value={i}>V{i + 1} · {new Date(v.timestamp).toLocaleString('zh-CN')}</option>)}
                </select>
              </div>
              <div className="flex-1">
                <label className="text-tiny text-text-muted block mb-1">版本 B</label>
                <select value={selectedB} onChange={e => setSelectedB(parseInt(e.target.value))}
                  className="input !py-1.5 text-caption">
                  {versions.map((v, i) => <option key={i} value={i}>V{i + 1} · {new Date(v.timestamp).toLocaleString('zh-CN')}</option>)}
                </select>
              </div>
            </div>

            {vA && vB && (() => {
              const d = diff(vA.data, vB.data)
              return (
                <div className="flex-1 overflow-y-auto space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="panel-inset p-3">
                      <div className="text-tiny text-text-muted mb-1">人物</div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-display text-text">{vB.data.characters.length}</span>
                        {d.charCountDiff !== 0 && (
                          <span className={`text-caption ${d.charCountDiff > 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {d.charCountDiff > 0 ? '+' : ''}{d.charCountDiff}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="panel-inset p-3">
                      <div className="text-tiny text-text-muted mb-1">关系</div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-display text-text">{vB.data.relations.length}</span>
                        {d.relCountDiff !== 0 && (
                          <span className={`text-caption ${d.relCountDiff > 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {d.relCountDiff > 0 ? '+' : ''}{d.relCountDiff}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {d.added.length > 0 && (
                    <div>
                      <div className="text-tiny text-green-400 mb-1.5">+ 新增人物 ({d.added.length})</div>
                      <div className="flex flex-wrap gap-1">
                        {d.added.map(c => <span key={c.id} className="tag" style={{ borderLeft: '2px solid #22c55e' }}>{c.name}</span>)}
                      </div>
                    </div>
                  )}
                  {d.removed.length > 0 && (
                    <div>
                      <div className="text-tiny text-red-400 mb-1.5">- 移除人物 ({d.removed.length})</div>
                      <div className="flex flex-wrap gap-1">
                        {d.removed.map(c => <span key={c.id} className="tag" style={{ borderLeft: '2px solid #ef4444', textDecoration: 'line-through' }}>{c.name}</span>)}
                      </div>
                    </div>
                  )}
                  {d.relsAdded.length > 0 && (
                    <div>
                      <div className="text-tiny text-green-400 mb-1.5">+ 新增关系 ({d.relsAdded.length})</div>
                      <div className="space-y-px">
                        {d.relsAdded.slice(0, 10).map((r, i) => {
                          const s = vB.data.characters.find(c => c.id === r.source)?.name || r.source
                          const t = vB.data.characters.find(c => c.id === r.target)?.name || r.target
                          return <div key={i} className="text-caption text-text-secondary px-2 py-1 bg-surface-raised">{s} → {t} ({r.type})</div>
                        })}
                        {d.relsAdded.length > 10 && <div className="text-tiny text-text-muted px-2">+{d.relsAdded.length - 10} more</div>}
                      </div>
                    </div>
                  )}
                  {d.added.length === 0 && d.removed.length === 0 && d.relsAdded.length === 0 && (
                    <p className="text-caption text-text-muted text-center py-4">无差异</p>
                  )}
                </div>
              )
            })()}

            <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-border">
              <button onClick={() => { if (vA) onApplyVersion(vA.data); onClose() }} className="btn-secondary">使用版本 {selectedA + 1}</button>
              <button onClick={() => { if (vB) onApplyVersion(vB.data); onClose() }} className="btn-primary">使用版本 {selectedB + 1}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
