import { useState, useCallback, useRef } from 'react'
import Header from './components/Header'
import CytoscapeGraph from './components/CytoscapeGraph'
import DetailPanel from './components/DetailPanel'
import Sidebar from './components/Sidebar'
import type { FilterState } from './components/Sidebar'
import WelcomeScreen from './components/WelcomeScreen'
import LoadingOverlay from './components/LoadingOverlay'
import ImportModal from './components/ImportModal'
import BookShelf from './components/BookShelf'
import CharacterTimeline from './components/CharacterTimeline'
import VersionCompare from './components/VersionCompare'
import EditionCompare from './components/EditionCompare'
import CharacterStats from './components/CharacterStats'
import EditionSelector from './components/EditionSelector'
import ErrorBoundary from './components/ErrorBoundary'
import { resetFactionColors, workToBookData } from './types'
import { getEdition } from './utils/api'
import type { BookData, Work, Character, Relation, KeyEvent, DetailPanelMode } from './types'

const EMPTY_FILTER: FilterState = { factionFilter: '', relationTypeFilter: '', search: '' }

export default function App() {
  const [bookData, setBookData] = useState<BookData | null>(null)
  const [currentWork, setCurrentWork] = useState<Work | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [detail, setDetail] = useState<DetailPanelMode>({ type: 'empty' })
  const [showImport, setShowImport] = useState(false)
  const [showBookshelf, setShowBookshelf] = useState(false)
  const [showVersions, setShowVersions] = useState(false)
  const [showEditionCompare, setShowEditionCompare] = useState(false)
  const [showStats, setShowStats] = useState(false)
  const [showTimeline, setShowTimeline] = useState(false)
  const [showEditionSelector, setShowEditionSelector] = useState(false)
  const [pendingTitle, setPendingTitle] = useState('')
  const [title, setTitle] = useState('')
  const [currentEditionId, setCurrentEditionId] = useState<string>('')
  const [sideCollapsed, setSideCollapsed] = useState(false)
  const [detCollapsed, setDetCollapsed] = useState(false)
  const [strangerMode, setStrangerMode] = useState(false)
  const [filter, setFilter] = useState<FilterState>(EMPTY_FILTER)
  const editionRequestRef = useRef(0)

  // 用户输入书名 → 打开版本选择器
  const handleAnalyze = useCallback((t: string) => {
    setPendingTitle(t)
    setShowEditionSelector(true)
  }, [])

  // 版本选择器确认 → 加载数据
  const handleEditionSelect = useCallback(async (work: Work, editionId: string) => {
    const requestId = ++editionRequestRef.current
    setLoading(true); setError(null)
    try {
      let data: BookData
      if (editionId === 'all' || !editionId) {
        data = workToBookData(work, 'all')
      } else {
        const edition = await getEdition(work.id, editionId)
        if (edition.analysis) {
          const names: Record<string, string> = edition.characterNames || {}
          data = {
            ...edition.analysis,
            characters: edition.analysis.characters.map((c: any) => ({
              ...c,
              name: names[c.id] || c.name,
            })),
          }
        } else {
          data = workToBookData(work, editionId)
        }
      }
      if (requestId !== editionRequestRef.current) return
      setCurrentWork(work)
      setCurrentEditionId(editionId)
      resetFactionColors()
      setBookData(data)
      setTitle(work.title)
      setDetail({ type: 'empty' })
      setFilter(EMPTY_FILTER)
      setSideCollapsed(false)
      setDetCollapsed(false)
    } catch (e: any) {
      if (requestId !== editionRequestRef.current) return
      setError(e.message || '加载版本失败')
    } finally {
      if (requestId === editionRequestRef.current) {
        setLoading(false)
        setShowEditionSelector(false)
      }
    }
  }, [])

  const clear = useCallback(() => {
    setBookData(null); setCurrentWork(null); setCurrentEditionId(''); setDetail({ type: 'empty' }); setError(null); setTitle(''); resetFactionColors(); setFilter(EMPTY_FILTER)
  }, [])

  const selectChar = useCallback((c: Character) => {
    if (!bookData) return
    const rel = bookData.relations.filter(r => r.source === c.id || r.target === c.id).map(r => {
      const oId = r.source === c.id ? r.target : r.source
      const o = bookData.characters.find(ch => ch.id === oId)
      return o ? { character: o, relation: r } : null
    }).filter(Boolean) as Array<{ character: Character; relation: Relation }>
    setDetail({ type: 'character', character: c, relatedCharacters: rel }); setDetCollapsed(false)
  }, [bookData])

  const selectRel = useCallback((r: Relation) => {
    if (!bookData) return
    const s = bookData.characters.find(c => c.id === r.source)
    const t = bookData.characters.find(c => c.id === r.target)
    if (s && t) { setDetail({ type: 'relation', relation: r, sourceCharacter: s, targetCharacter: t }); setDetCollapsed(false) }
  }, [bookData])

  const selectEvt = useCallback((e: KeyEvent) => {
    if (!bookData) return
    const rel = e.relatedCharacters.map(id => bookData.characters.find(c => c.id === id)).filter(Boolean) as Character[]
    setDetail({ type: 'event', event: e, relatedCharacters: rel }); setDetCollapsed(false)
  }, [bookData])

  const clearSel = useCallback(() => setDetail({ type: 'empty' }), [])

  const doImport = useCallback((d: BookData) => {
    resetFactionColors(); setBookData(d); setTitle(d.bookTitle); setDetail({ type: 'empty' }); setFilter(EMPTY_FILTER)
  }, [])

  const has = !!bookData

  return (
    <div className="h-screen flex flex-col bg-surface overflow-hidden">
      <Header
        onAnalyze={handleAnalyze} onClear={clear} onImportClick={() => setShowImport(true)}
        loading={loading} currentData={bookData}
        sidebarCollapsed={sideCollapsed} onToggleSidebar={() => setSideCollapsed(!sideCollapsed)}
        detailCollapsed={detCollapsed} onToggleDetail={() => setDetCollapsed(!detCollapsed)}
        strangerMode={strangerMode} onToggleStranger={() => setStrangerMode(!strangerMode)}
        onOpenBookshelf={() => setShowBookshelf(true)} onOpenStats={() => setShowStats(true)}
        onOpenTimeline={() => setShowTimeline(true)}
        onOpenVersions={() => setShowVersions(true)}
        onOpenEditionCompare={() => setShowEditionCompare(true)}
        canCompareEditions={(currentWork?.editions?.length || 0) >= 2}
      />

      {error && (
        <div className="mx-4 mt-2 px-3 py-2 bg-red-500/10 border border-red-500/20 flex items-center justify-between shrink-0 font-mono">
          <span className="text-caption text-red-400">{error}</span>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300 p-0.5">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
          </button>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden relative">
        {!has ? <WelcomeScreen /> : (
          <>
            {!sideCollapsed && (
              <div className="w-60 shrink-0 border-r border-border overflow-hidden drawer-shell">
                <Sidebar data={bookData} selectedDetail={detail} onSelectCharacter={selectChar} onSelectEvent={selectEvt} filter={filter} onFilterChange={setFilter} />
              </div>
            )}

            <div className="flex-1 relative overflow-hidden bg-[#090806]">
              <ErrorBoundary>
                <CytoscapeGraph data={bookData} selectedDetail={detail} onSelectCharacter={selectChar}
                  onSelectRelation={selectRel} onClearSelection={clearSel} strangerMode={strangerMode} filter={filter} />
              </ErrorBoundary>
              {loading && <LoadingOverlay bookTitle={title} />}
            </div>

            {!detCollapsed && (
              <div className="w-64 shrink-0 border-l border-border overflow-hidden drawer-shell">
                <DetailPanel detail={detail} onSelectCharacter={selectChar} onClose={clearSel}
                  workId={currentWork?.id} editionId={currentEditionId !== 'all' ? currentEditionId : undefined}
                  onAliasUpdate={async () => {
                    if (currentWork && currentEditionId) {
                      try {
                        const edition = await getEdition(currentWork.id, currentEditionId)
                        if (edition.analysis) {
                          const names: Record<string, string> = edition.characterNames || {}
                          const data = {
                            ...edition.analysis,
                            characters: edition.analysis.characters.map((c: any) => ({
                              ...c,
                              name: names[c.id] || c.name,
                            })),
                          }
                          setBookData(data)
                          // 清除旧的详情选中状态，避免显示过期数据
                          setDetail({ type: 'empty' })
                        }
                      } catch (e: any) {
                        setError(`刷新失败: ${e.message || '未知错误'}`)
                      }
                    }
                  }} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Modals */}
      <ImportModal isOpen={showImport} onClose={() => setShowImport(false)} onImport={doImport} />
      <BookShelf isOpen={showBookshelf} onClose={() => setShowBookshelf(false)} onSelectBook={(t) => { setPendingTitle(t); setShowEditionSelector(true); setShowBookshelf(false) }} currentBook={title} />
      <VersionCompare isOpen={showVersions} onClose={() => setShowVersions(false)} bookTitle={title}
        onApplyVersion={(d) => { resetFactionColors(); setBookData(d); setDetail({ type: 'empty' }); setFilter(EMPTY_FILTER) }} />
      {showStats && bookData && <CharacterStats characters={bookData.characters} onClose={() => setShowStats(false)} />}
      {showTimeline && bookData && <CharacterTimeline data={bookData} onSelectCharacter={selectChar} onClose={() => setShowTimeline(false)} />}
      <EditionSelector isOpen={showEditionSelector} onClose={() => setShowEditionSelector(false)} bookTitle={pendingTitle} onSelectWork={handleEditionSelect} />
      {showEditionCompare && currentWork && currentWork.editions && currentWork.editions.length >= 2 && (
        <EditionCompare isOpen={showEditionCompare} onClose={() => setShowEditionCompare(false)} work={currentWork} />
      )}
    </div>
  )
}
