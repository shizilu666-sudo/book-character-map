import { useState, useRef, useEffect } from 'react'
import { listWorks, exportBookData } from '../utils/api'
import type { BookData } from '../types'

interface HeaderProps {
  onAnalyze: (bookTitle: string, forceRefresh?: boolean) => void
  onClear: () => void
  onImportClick: () => void
  loading: boolean
  currentData: BookData | null
  sidebarCollapsed: boolean
  onToggleSidebar: () => void
  detailCollapsed: boolean
  onToggleDetail: () => void
  strangerMode: boolean
  onToggleStranger: () => void
  onOpenBookshelf: () => void
  onOpenStats: () => void
  onOpenTimeline: () => void
  onOpenVersions: () => void
  onOpenEditionCompare: () => void
  canCompareEditions: boolean
}

export default function Header({
  onAnalyze, onClear, onImportClick, loading, currentData,
  sidebarCollapsed, onToggleSidebar, detailCollapsed, onToggleDetail,
  strangerMode, onToggleStranger, onOpenBookshelf, onOpenStats, onOpenTimeline, onOpenVersions, onOpenEditionCompare, canCompareEditions,
}: HeaderProps) {
  const [bookTitle, setBookTitle] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState<Array<{ id: string; title: string; editionCount: number; updatedAt: string }>>([])
  const historyRef = useRef<HTMLFormElement>(null)

  useEffect(() => { loadHistory() }, [])

  // 切换书籍时同步输入框
  useEffect(() => {
    if (currentData?.bookTitle) setBookTitle(currentData.bookTitle)
    else if (!currentData) setBookTitle('')
  }, [currentData?.bookTitle, !!currentData])

  useEffect(() => {
    const h = (e: MouseEvent) => { if (historyRef.current && !historyRef.current.contains(e.target as Node)) setShowHistory(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  async function loadHistory() { try { setHistory(await listWorks()) } catch {} }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (bookTitle.trim() && !loading) { onAnalyze(bookTitle.trim()); setShowHistory(false) }
  }

  return (
    <header className="h-14 px-5 flex items-center gap-4 border-b border-border flex-shrink-0 bg-surface-raised">
      <div className="shrink-0">
        <span className="literary-title text-subtitle text-text">人物关系网</span>
        <span className="hidden xl:inline ml-3 eyebrow">Reading map</span>
      </div>
      <div className="w-px h-5 bg-border shrink-0" />

      <form onSubmit={handleSubmit} className="flex-1 flex items-center gap-2 max-w-xl relative" ref={historyRef}>
        <div className="flex-1 relative">
          <input type="text" value={bookTitle} onChange={e => setBookTitle(e.target.value)}
            onFocus={() => history.length > 0 && setShowHistory(true)}
            placeholder="输入书名，打开一部作品..." className="input !py-1.5 !bg-transparent !border-x-0 !border-t-0" disabled={loading} />
          {showHistory && history.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 panel p-1 max-h-48 overflow-y-auto z-50">
              {history.map((item) => (
                <button type="button" key={item.id} onClick={() => { setBookTitle(item.title); onAnalyze(item.title); setShowHistory(false) }}
                  className="w-full text-left px-3 py-1.5 text-caption text-text-secondary hover:text-text hover:bg-surface-overlay transition-colors flex justify-between">
                  <span>{item.title}</span>
                  <span className="text-tiny text-text-muted tabular-nums">{item.editionCount} 版本</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="submit" className="btn-primary shrink-0" disabled={loading || !bookTitle.trim()}>
          {loading ? '...' : '打开'}
        </button>
        {currentData && (
          <button type="button" onClick={() => onAnalyze(currentData.bookTitle, true)} className="btn-secondary shrink-0" disabled={loading}>
            重新整理
          </button>
        )}
      </form>

      <div className="flex items-center gap-1 shrink-0">
        {currentData && (<>
          <button onClick={onToggleStranger} className={`btn-ghost ${strangerMode ? 'active' : ''}`} title={strangerMode ? '退出防剧透' : '防剧透模式'}>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></svg>
          </button>
          <button onClick={onOpenStats} className="btn-ghost" title="统计">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" /></svg>
          </button>
          <button onClick={onOpenTimeline} className="btn-ghost" title="时间线">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" /></svg>
          </button>
          <button onClick={onOpenVersions} className="btn-ghost" title="历史分析对比">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5 6a1 1 0 10-2 0v3.586l-1.293-1.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V8z" clipRule="evenodd" /></svg>
          </button>
          <button onClick={onOpenEditionCompare} className="btn-ghost disabled:opacity-30 disabled:cursor-not-allowed" title={canCompareEditions ? '版本差异对比' : '至少生成两个版本后才能对比'} disabled={!canCompareEditions}>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V4a2 2 0 00-2-2H4zm0 2h12v12H4V4zm3 3a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1zm0 3a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1zm0 3a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1z" clipRule="evenodd" /></svg>
          </button>
          <div className="w-px h-5 bg-border mx-1" />
          <button onClick={onToggleSidebar} className={`btn-ghost ${!sidebarCollapsed ? 'active' : ''}`} title="人物列表">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" /></svg>
          </button>
          <button onClick={onToggleDetail} className={`btn-ghost ${!detailCollapsed ? 'active' : ''}`} title="详情">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 13V5a2 2 0 00-2-2H4a2 2 0 00-2 2v8a2 2 0 002 2h3l3 3 3-3h3a2 2 0 002-2z" clipRule="evenodd" /></svg>
          </button>
          <div className="w-px h-5 bg-border mx-1" />
        </>)}
        <button onClick={onOpenBookshelf} className="btn-ghost" title="书架">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" /></svg>
        </button>
        <button onClick={onImportClick} className="btn-ghost" title="导入">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.707-8.707l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414-1.414z" clipRule="evenodd" /></svg>
        </button>
        {currentData && (
          <>
            <button onClick={() => exportBookData(currentData)} className="btn-ghost" title="导出">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
            </button>
            <button onClick={onClear} className="btn-ghost hover:!text-red-400" title="清空">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
            </button>
          </>
        )}
      </div>
    </header>
  )
}
