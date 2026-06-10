import { useState, useEffect } from 'react'
import { listWorks, deleteWork } from '../utils/api'

interface BookShelfProps {
  isOpen: boolean
  onClose: () => void
  onSelectBook: (bookTitle: string) => void
  currentBook: string
  compareMode?: boolean
}

// 为每本书生成一个固定的封面色
const COVER_COLORS = ['#9B7048', '#6F785C', '#8B554A', '#6B7782', '#A08452', '#8D674D', '#65745F', '#7A6654']

export default function BookShelf({ isOpen, onClose, onSelectBook, currentBook, compareMode }: BookShelfProps) {
  const [books, setBooks] = useState<Array<{ id: string; title: string; editionCount: number; updatedAt: string }>>([])
  const [loading, setLoading] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  useEffect(() => { if (isOpen) loadBooks() }, [isOpen])

  async function loadBooks() {
    setLoading(true)
    try { setBooks(await listWorks()) } catch {} finally { setLoading(false) }
  }

  async function handleDelete(workId: string, e: React.MouseEvent) {
    e.stopPropagation()
    if (await deleteWork(workId)) setBooks(books.filter(b => b.id !== workId))
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 animate-fade-in" onClick={onClose}>
      <div className="panel p-6 w-[640px] max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-tiny text-text-muted mb-1">LIBRARY</p>
            <h2 className="text-title text-text">{compareMode ? '选择第二本书' : '我的书架'}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setViewMode('grid')} className={`btn-ghost ${viewMode === 'grid' ? 'active' : ''}`} title="网格">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
            </button>
            <button onClick={() => setViewMode('list')} className={`btn-ghost ${viewMode === 'list' ? 'active' : ''}`} title="列表">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" /></svg>
            </button>
            <button onClick={onClose} className="btn-ghost w-6 h-6">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12"><div className="spinner" /></div>
        ) : books.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-caption text-text-muted">
            暂无书籍，请先输入书名生成
          </div>
        ) : viewMode === 'grid' ? (
          /* 网格视图 */
          <div className="flex-1 overflow-y-auto">
            <div className="grid grid-cols-3 gap-3">
              {books.map((book, i) => {
                const color = COVER_COLORS[i % COVER_COLORS.length]
                const isCurrent = book.title === currentBook
                return (
                  <div key={book.id}
                    className={`group cursor-pointer transition-all hover:scale-[1.02] ${isCurrent ? 'ring-2 ring-accent' : ''}`}
                    onClick={() => { onSelectBook(book.title); onClose() }}>
                    {/* 封面色块 */}
                    <div className="aspect-[3/4] rounded-t-lg flex items-center justify-center relative"
                      style={{ background: `linear-gradient(135deg, ${color}, ${color}dd)` }}>
                      <span className="text-3xl font-serif text-white/80">{book.title[0]}</span>
                      <button onClick={e => handleDelete(book.id, e)}
                        className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-full bg-black/40 text-white/60 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all text-xs">
                        ×
                      </button>
                    </div>
                    {/* 信息 */}
                    <div className="p-2.5 bg-surface-overlay rounded-b-lg">
                      <div className="text-caption text-text truncate font-medium">{book.title}</div>
                      <div className="text-tiny text-text-muted mt-0.5">
                        {book.editionCount} 个版本
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          /* 列表视图 */
          <div className="flex-1 overflow-y-auto space-y-px">
            {books.map((book, i) => {
              const color = COVER_COLORS[i % COVER_COLORS.length]
              return (
                <div key={book.id}
                  className={`flex items-center gap-3 px-4 py-3 transition-colors cursor-pointer group
                    ${book.title === currentBook ? 'bg-accent-muted' : 'hover:bg-surface-overlay'}`}
                  onClick={() => { onSelectBook(book.title); onClose() }}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-caption text-white shrink-0 font-serif"
                    style={{ backgroundColor: color }}>{book.title[0]}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-caption text-text truncate">{book.title}</div>
                    <div className="text-tiny text-text-muted font-mono tabular-nums">
                      {book.editionCount} 个版本 · {book.updatedAt ? new Date(book.updatedAt).toLocaleDateString('zh-CN') : ''}
                    </div>
                  </div>
                  <button onClick={e => handleDelete(book.id, e)}
                    className="btn-ghost w-6 h-6 opacity-0 group-hover:opacity-100 hover:!text-red-400" title="删除">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9z" clipRule="evenodd" /></svg>
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
