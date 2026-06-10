import { useState, useEffect } from 'react'
import type { Work } from '../types'
import { getWork, createWork, createEdition, uploadEdition, listWorks, getEditionSuggestions, getEditionSuggestionsByTitle } from '../utils/api'
import type { EditionSuggestion } from '../utils/api'

interface EditionSelectorProps {
  isOpen: boolean
  onClose: () => void
  bookTitle: string
  onSelectWork: (work: Work, editionId: string) => void | Promise<void>
}

export default function EditionSelector({ isOpen, onClose, bookTitle, onSelectWork }: EditionSelectorProps) {
  const [work, setWork] = useState<Work | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedEdition, setSelectedEdition] = useState('all')
  const [showAddForm, setShowAddForm] = useState(false)
  const [showUploadForm, setShowUploadForm] = useState(false)
  const [addLabel, setAddLabel] = useState('')
  const [addTranslator, setAddTranslator] = useState('')
  const [addPublisher, setAddPublisher] = useState('')
  const [addYear, setAddYear] = useState('')
  const [addIsbn, setAddIsbn] = useState('')
  const [uploadLabel, setUploadLabel] = useState('')
  const [uploadText, setUploadText] = useState('')
  const [uploadTarget, setUploadTarget] = useState('')
  const [creating, setCreating] = useState(false)
  const [busyMessage, setBusyMessage] = useState('')
  const [uploadMsg, setUploadMsg] = useState('')
  const [suggestions, setSuggestions] = useState<EditionSuggestion[]>([])
  const [suggestionsLoading, setSuggestionsLoading] = useState(false)

  useEffect(() => {
    if (isOpen && bookTitle) { loadWork(); setUploadMsg('') }
  }, [isOpen, bookTitle])

  async function loadWork() {
    setLoading(true); setError('')
    try {
      const works = await listWorks()
      const found = works.find(w => w.title === bookTitle)
      if (found) {
        const w = await getWork(found.id)
        setWork(w)
        setSelectedEdition(w.editions?.length === 1 ? w.editions[0].id : 'all')
        loadSuggestions(w.id)
      } else {
        setWork(null)
        setSelectedEdition('all')
        loadTitleSuggestions()
      }
    } catch (e: any) { setError(e.message || '加载失败') }
    finally { setLoading(false) }
  }

  async function loadSuggestions(workId: string) {
    setSuggestionsLoading(true)
    try { setSuggestions(await getEditionSuggestions(workId)) }
    catch { setSuggestions([]) }
    finally { setSuggestionsLoading(false) }
  }

  async function loadTitleSuggestions() {
    setSuggestionsLoading(true)
    try { setSuggestions(await getEditionSuggestionsByTitle(bookTitle)) }
    catch (e: any) {
      setSuggestions([])
      setError(e.message || '获取常见版本失败')
    }
    finally { setSuggestionsLoading(false) }
  }

  async function handleCreate() {
    setCreating(true); setError('')
    try {
      const w = await createWork(bookTitle)
      if ((w as any).needMoreInfo) { setError((w as any).message || '无法识别该书'); return }
      setWork(w as unknown as Work)
      setSelectedEdition((w as any).editions?.[0]?.id || 'all')
      loadSuggestions((w as any).id)
    } catch (e: any) { setError(e.message || '创建失败') }
    finally { setCreating(false) }
  }

  async function handleSuggestion(suggestion: EditionSuggestion) {
    if (!work) return
    setCreating(true); setBusyMessage(`正在生成 ${suggestion.label}...`); setError('')
    try {
      const edition = await createEdition(work.id, suggestion)
      const w = await getWork(work.id)
      setWork(w)
      setSelectedEdition(edition.id)
      await onSelectWork(w, edition.id)
      onClose()
    } catch (e: any) { setError(e.message || '生成版本失败') }
    finally { setCreating(false); setBusyMessage('') }
  }

  async function handleInitialSuggestion(suggestion: EditionSuggestion) {
    setCreating(true); setBusyMessage(`正在生成 ${suggestion.label}...`); setError('')
    try {
      const createdWork = await createWork(bookTitle, false)
      if ((createdWork as any).needMoreInfo) {
        setError((createdWork as any).message || '无法识别该书')
        return
      }
      const edition = await createEdition(createdWork.id, suggestion)
      const w = await getWork(createdWork.id)
      setWork(w)
      setSelectedEdition(edition.id)
      await onSelectWork(w, edition.id)
      onClose()
    } catch (e: any) { setError(e.message || '生成版本失败') }
    finally { setCreating(false); setBusyMessage('') }
  }

  async function handleAddEdition() {
    if (!work || !addLabel.trim()) return
    setCreating(true); setError('')
    try {
      await createEdition(work.id, { label: addLabel.trim(), translator: addTranslator.trim() || undefined, publisher: addPublisher.trim() || undefined, year: addYear ? parseInt(addYear) : undefined, isbn: addIsbn.trim() || undefined })
      const w = await getWork(work.id)
      setWork(w)
      setShowAddForm(false); setAddLabel(''); setAddTranslator(''); setAddPublisher(''); setAddYear(''); setAddIsbn('')
    } catch (e: any) { setError(e.message || '添加失败') }
    finally { setCreating(false) }
  }

  async function handleUpload() {
    if (!work || !uploadLabel.trim() || !uploadText.trim()) return
    setCreating(true); setError(''); setUploadMsg('')
    try {
      const result = await uploadEdition(work.id, uploadLabel.trim(), uploadText, uploadTarget || undefined)
      if (result.message) setUploadMsg(result.message)
      const w = await getWork(work.id)
      setWork(w)
      setShowUploadForm(false); setUploadLabel(''); setUploadText(''); setUploadTarget('')
    } catch (e: any) { setError(e.message || '上传失败') }
    finally { setCreating(false) }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const ext = file.name.toLowerCase().split('.').pop()
    if (ext !== 'txt' && ext !== 'md') {
      setError('仅支持 .txt 和 .md 文件'); return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(`文件过大（${Math.round(file.size / 1024)}KB），最大 5MB`); return
    }
    try {
      const text = await file.text()
      setUploadText(text)
      if (!uploadLabel) setUploadLabel(file.name.replace(/\.(txt|md)$/i, ''))
    } catch (err: any) {
      setError(`文件读取失败: ${err.message || '未知错误'}`)
    }
  }

  async function handleConfirm() {
    if (!work) return
    setCreating(true); setBusyMessage('正在打开所选版本...')
    try {
      await onSelectWork(work, selectedEdition)
      onClose()
    } finally {
      setCreating(false); setBusyMessage('')
    }
  }

  async function handleImmediateSelect(editionId: string) {
    if (!work) return
    setSelectedEdition(editionId)
    setCreating(true); setBusyMessage(editionId === 'all' ? '正在打开全部版本...' : '正在打开所选译本...')
    try {
      await onSelectWork(work, editionId)
      onClose()
    } finally {
      setCreating(false); setBusyMessage('')
    }
  }

  function renderInitialEditionChoices() {
    return (
      <div className="flex-1 overflow-y-auto">
        <p className="text-caption text-text-secondary mb-1">请选择要阅读的译本</p>
        <p className="text-tiny text-text-muted mb-4">选择后才会开始生成对应译本的人物名称和关系图谱。</p>
        {suggestionsLoading ? (
          <div className="flex items-center justify-center py-10"><div className="spinner" /></div>
        ) : suggestions.length > 0 ? (
          <div className="space-y-1">
            {suggestions.map((suggestion, i) => (
              <button
                type="button"
                key={`${suggestion.label}-${i}`}
                onClick={() => handleInitialSuggestion(suggestion)}
                className="w-full text-left flex items-center gap-3 p-3 border border-border/60 hover:border-accent/40 hover:bg-accent-muted transition-colors disabled:opacity-50"
                disabled={creating}
              >
                <span className="w-3 h-3 rounded-full border border-text-muted shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-caption text-text truncate">{suggestion.label}</span>
                  <span className="block text-tiny text-text-muted">
                    {suggestion.translator || '原著 / 通用版本'}
                    {suggestion.publisher && ` · ${suggestion.publisher}`}
                    {suggestion.year && ` · ${suggestion.year}`}
                  </span>
                </span>
                <span className="text-tiny text-accent">{creating ? '生成中...' : '选择并生成'}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-caption text-text-muted mb-4">暂时没有找到常见译本，可以先按通用版本整理。</p>
            <button onClick={handleCreate} className="btn-primary" disabled={creating}>
              {creating ? '分析中...' : '生成通用版本'}
            </button>
          </div>
        )}
        <div className="flex justify-end mt-4 pt-3 border-t border-border">
          <button onClick={onClose} className="btn-secondary" disabled={creating}>取消</button>
        </div>
      </div>
    )
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 animate-fade-in" onClick={() => !creating && onClose()}>
      <div className="panel p-6 w-[560px] max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <p className="eyebrow mb-2">Edition catalogue</p>
        <h2 className="literary-title text-title text-text mb-1">选择阅读版本</h2>
        <p className="text-caption text-text-muted mb-5">《{bookTitle}》</p>

        {error && <div className="mb-3 px-3 py-2 bg-red-500/10 border border-red-500/20 text-caption text-red-400">{error}</div>}
        {uploadMsg && <div className="mb-3 px-3 py-2 bg-accent-muted border border-accent/20 text-caption text-accent">{uploadMsg}</div>}
        {busyMessage && <div className="mb-3 px-3 py-2 bg-accent-muted border border-accent/20 text-caption text-accent flex items-center gap-2"><div className="spinner !w-3 !h-3" />{busyMessage}</div>}

        {loading ? (
          <div className="flex-1 flex items-center justify-center py-12"><div className="spinner" /></div>
        ) : !work ? (
          <>
            {renderInitialEditionChoices()}
          </>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto space-y-1 mb-4">
              {work.editions && work.editions.length > 1 && (
                <button type="button" onClick={() => handleImmediateSelect('all')} disabled={creating} className={`w-full text-left flex items-center gap-3 p-3 cursor-pointer transition-colors disabled:opacity-50 ${selectedEdition === 'all' ? 'bg-accent-muted border border-accent/30' : 'hover:bg-surface-overlay border border-transparent'}`}>
                  <span className={`w-3 h-3 rounded-full border ${selectedEdition === 'all' ? 'border-accent bg-accent' : 'border-text-muted'}`} />
                  <div>
                    <div className="text-caption text-text">全部版本（作品级数据）</div>
                    <div className="text-tiny text-text-muted">使用各版本共通的人物和关系</div>
                  </div>
                </button>
              )}
              {work.editions?.map(ed => (
                <button type="button" key={ed.id} onClick={() => handleImmediateSelect(ed.id)} disabled={creating} className={`w-full text-left flex items-center gap-3 p-3 cursor-pointer transition-colors disabled:opacity-50 ${selectedEdition === ed.id ? 'bg-accent-muted border border-accent/30' : 'hover:bg-surface-overlay border border-transparent'}`}>
                  <span className={`w-3 h-3 rounded-full border ${selectedEdition === ed.id ? 'border-accent bg-accent' : 'border-text-muted'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-caption text-text truncate">{ed.label}</div>
                    <div className="text-tiny text-text-muted">
                      {ed.translator && `${ed.translator} · `}
                      {ed.publisher && `${ed.publisher} · `}
                      {ed.year && `${ed.year} · `}
                      {ed.source === 'upload' ? '用户上传' : '系统整理'}
                    </div>
                  </div>
                  <span className="text-tiny text-accent">打开</span>
                </button>
              ))}
              <div className="pt-4">
                <p className="eyebrow mb-2">Suggested editions</p>
                {suggestionsLoading && <p className="text-tiny text-text-muted">正在查找常见版本...</p>}
                {!suggestionsLoading && suggestions.filter(s => !work.editions?.some(ed => ed.label === s.label && ed.translator === s.translator)).map((suggestion, i) => (
                  <button type="button" key={`${suggestion.label}-${i}`} onClick={() => handleSuggestion(suggestion)} className="w-full text-left flex items-center gap-3 p-3 border border-border/60 hover:border-accent/40 hover:bg-accent-muted transition-colors disabled:opacity-50 mb-1" disabled={creating}>
                    <div className="flex-1 min-w-0">
                      <div className="text-caption text-text truncate">{suggestion.label}</div>
                      <div className="text-tiny text-text-muted">
                        {suggestion.translator && `${suggestion.translator} · `}
                        {suggestion.publisher && `${suggestion.publisher} · `}
                        {suggestion.year || ''}
                      </div>
                    </div>
                    <span className="text-tiny text-accent">生成</span>
                  </button>
                ))}
              </div>
            </div>

            {!showAddForm && !showUploadForm && (
              <div className="flex gap-2 mb-2">
                <button onClick={() => setShowAddForm(true)} className="btn-secondary flex-1 text-tiny">添加版本</button>
                <button onClick={() => setShowUploadForm(true)} className="btn-secondary flex-1 text-tiny">上传电子书</button>
              </div>
            )}

            {showAddForm && (
              <div className="panel-inset p-3 space-y-2 mb-2">
                <input value={addLabel} onChange={e => setAddLabel(e.target.value)} placeholder="版本标签（如：人民文学2008版）" className="input !py-1 text-caption" />
                <div className="flex gap-2">
                  <input value={addTranslator} onChange={e => setAddTranslator(e.target.value)} placeholder="译者" className="input !py-1 text-caption flex-1" />
                  <input value={addPublisher} onChange={e => setAddPublisher(e.target.value)} placeholder="出版社" className="input !py-1 text-caption flex-1" />
                </div>
                <div className="flex gap-2">
                  <input value={addYear} onChange={e => setAddYear(e.target.value)} placeholder="年份" type="number" className="input !py-1 text-caption flex-1" />
                  <input value={addIsbn} onChange={e => setAddIsbn(e.target.value)} placeholder="ISBN" className="input !py-1 text-caption flex-1" />
                </div>
                <div className="flex gap-2">
                  <button onClick={handleAddEdition} className="btn-primary flex-1 text-tiny" disabled={creating || !addLabel.trim()}>{creating ? '分析中...' : '确定'}</button>
                  <button onClick={() => setShowAddForm(false)} className="btn-secondary text-tiny">取消</button>
                </div>
              </div>
            )}

            {showUploadForm && (
              <div className="panel-inset p-3 space-y-2 mb-2">
                <input value={uploadLabel} onChange={e => setUploadLabel(e.target.value)} placeholder="版本标签" className="input !py-1 text-caption" />
                <select value={uploadTarget} onChange={e => setUploadTarget(e.target.value)} className="input !py-1 text-caption">
                  <option value="">创建新的上传版本</option>
                  {work.editions?.map(ed => <option key={ed.id} value={ed.id}>校正已有版本：{ed.label}</option>)}
                </select>
                <div className="flex items-center gap-2">
                  <label className="btn-secondary text-tiny cursor-pointer">
                    选择文件
                    <input type="file" accept=".txt,.md,.TXT,.MD" onChange={handleFileUpload} className="hidden" />
                  </label>
                  <span className="text-tiny text-text-muted">支持 .txt / .md，最大 5MB</span>
                </div>
                <textarea value={uploadText} onChange={e => setUploadText(e.target.value)}
                  placeholder="或直接粘贴文本内容..." className="input !py-1 text-caption h-24 resize-none" />
                {uploadText.length > 8000 && (
                  <p className="text-tiny text-text-muted">文本较长，将基于前 8000 字进行分析，结果可能不完整。</p>
                )}
                <div className="flex gap-2">
                  <button onClick={handleUpload} className="btn-primary flex-1 text-tiny" disabled={creating || !uploadLabel.trim() || !uploadText.trim()}>
                    {creating ? '上传分析中...' : '上传并分析'}
                  </button>
                  <button onClick={() => { setShowUploadForm(false); setUploadText('') }} className="btn-secondary text-tiny">取消</button>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 mt-2">
              <button onClick={onClose} className="btn-secondary" disabled={creating}>取消</button>
              <button onClick={handleConfirm} className="btn-primary" disabled={creating}>打开所选版本</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
