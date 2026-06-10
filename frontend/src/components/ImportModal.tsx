import { useState, useRef } from 'react'
import type { BookData } from '../types'

interface ImportModalProps {
  isOpen: boolean
  onClose: () => void
  onImport: (data: BookData) => void
}

const ACCEPT = '.json,.txt,.md,.markdown,.zip,.rar,.7z'

export default function ImportModal({ isOpen, onClose, onImport }: ImportModalProps) {
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [fileName, setFileName] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!isOpen) return null

  function getExt(name: string): string {
    return (name.split('.').pop() || '').toLowerCase()
  }

  async function processFile(file: File) {
    setError(''); setFileName(file.name); setProcessing(true)

    const ext = getExt(file.name)
    const validExts = ['json', 'txt', 'md', 'markdown', 'zip', 'rar', '7z']
    if (!validExts.includes(ext)) {
      setError(`不支持 .${ext} 格式，请使用 JSON / TXT / MD / ZIP`)
      setProcessing(false); return
    }

    // 大小限制 50MB
    if (file.size > 50 * 1024 * 1024) {
      setError(`文件过大（${(file.size / 1024 / 1024).toFixed(1)}MB），最大 50MB`)
      setProcessing(false); return
    }

    try {
      if (ext === 'json') {
        await handleJson(file)
      } else if (ext === 'txt' || ext === 'md' || ext === 'markdown') {
        await handleText(file)
      } else if (ext === 'zip') {
        await handleZip(file)
      } else {
        setError(`暂不支持 .${ext}，请使用 JSON / TXT / MD / ZIP`)
      }
    } catch (e: any) {
      setError(e.message || '处理失败')
    } finally {
      setProcessing(false)
    }
  }

  async function handleJson(file: File) {
    const text = await file.text()
    const data = JSON.parse(text)
    if (!data.bookTitle || !Array.isArray(data.characters) || !Array.isArray(data.relations)) {
      setError('JSON 格式不正确，缺少 bookTitle / characters / relations')
      return
    }
    onImport(data); onClose()
  }

  async function handleText(file: File) {
    const text = await file.text()
    // 尝试解析为 JSON
    try {
      const data = JSON.parse(text)
      if (data.bookTitle && Array.isArray(data.characters)) {
        onImport(data); onClose()
        return
      }
    } catch { /* 不是 JSON，继续 */ }

    // 作为纯文本上传到后端，让 AI 分析
    const bookTitle = file.name.replace(/\.(txt|md|markdown)$/i, '').replace(/[_-]/g, ' ')
    const fileSizeKB = Math.round(file.size / 1024)
    setFileName(`${file.name}（${fileSizeKB}KB，正在提取关键片段并分析...）`)

    try {
      const res = await fetch('/api/works', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookTitle, rawText: text }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '上传失败' }))
        setError(err.error || 'AI 分析失败')
        return
      }
      const work = await res.json()
      if (work.needMoreInfo) {
        setError(work.message || 'AI 无法分析此文本')
        return
      }
      // 转为 BookData 格式
      const bookData: BookData = {
        bookTitle: work.title || bookTitle,
        summary: work.summary || '',
        characters: (work.characters || []).map((c: any) => ({
          id: c.id, name: c.canonicalName || c.name, role: c.role,
          description: c.description, faction: c.faction,
          importance: c.importance, events: c.coreEvents || c.events || [],
          chapters: c.chapters, personality: c.personality,
        })),
        relations: (work.relations || []).map((r: any) => ({
          source: r.source, target: r.target, type: r.type,
          description: r.description, strength: r.strength,
          events: r.coreEvents || r.events || [], bidirectional: r.bidirectional,
        })),
        keyEvents: work.keyEvents || [],
      }
      onImport(bookData); onClose()
    } catch (e: any) {
      const msg = e.message || 'AI 分析请求失败'
      if (msg.includes('timeout') || msg.includes('超时')) {
        setError('分析超时，文件可能过大。请尝试截取部分章节后再导入。')
      } else {
        setError(msg)
      }
    }
  }

  async function handleZip(file: File) {
    // 使用 JSZip 解压
    try {
      const JSZip = (await import('jszip')).default
      const zip = await JSZip.loadAsync(file)

      // 找到 JSON 文件
      const jsonFiles = Object.keys(zip.files).filter(f =>
        f.endsWith('.json') && !f.startsWith('__MACOSX') && !f.startsWith('.')
      )

      if (jsonFiles.length === 0) {
        // 没有 JSON，尝试读取所有文本文件
        const textFiles = Object.keys(zip.files).filter(f =>
          (f.endsWith('.txt') || f.endsWith('.md')) && !f.startsWith('__MACOSX')
        )
        if (textFiles.length === 0) {
          setError('压缩包内没有找到 JSON / TXT / MD 文件')
          return
        }
        // 合并所有文本
        let combined = ''
        for (const tf of textFiles) {
          const content = await zip.files[tf].async('string')
          combined += `\n\n--- ${tf} ---\n${content}`
        }
        const bookTitle = file.name.replace(/\.zip$/i, '').replace(/[_-]/g, ' ')
        // 创建临时文件并调用 handleText 逻辑
        const blob = new Blob([combined], { type: 'text/plain' })
        const tempFile = new File([blob], `${bookTitle}.txt`, { type: 'text/plain' })
        await handleText(tempFile)
        return
      }

      // 读取第一个 JSON 文件
      const content = await zip.files[jsonFiles[0]].async('string')
      const data = JSON.parse(content)
      if (!data.bookTitle || !Array.isArray(data.characters)) {
        setError('JSON 格式不正确')
        return
      }
      onImport(data); onClose()
    } catch (e: any) {
      if (e.message?.includes('ZIP')) {
        setError('无法解析此压缩包，可能已损坏')
      } else {
        setError(e.message || '处理压缩包失败')
      }
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) processFile(file)
    e.target.value = ''
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault(); setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }

  const extLabel = 'JSON / TXT / MD / ZIP'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 animate-fade-in font-mono" onClick={onClose}>
      <div className="panel p-6 w-[440px]" onClick={e => e.stopPropagation()}>
        <h2 className="text-subtitle text-text mb-4">导入数据</h2>

        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all duration-200
            ${dragOver ? 'border-accent/50 bg-accent/5' : 'border-border hover:border-text-muted/30'}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          {processing ? (
            <div className="flex flex-col items-center gap-3">
              <div className="spinner" />
              <p className="text-caption text-text-muted">正在处理 {fileName}...</p>
            </div>
          ) : (
            <>
              <p className="text-caption text-text-secondary mb-1">点击选择或拖放文件</p>
              <p className="text-tiny text-text-muted">支持 {extLabel}</p>
            </>
          )}
        </div>

        <input ref={fileInputRef} type="file" accept={ACCEPT} onChange={handleFileChange} className="hidden" />

        {error && <p className="text-tiny text-red-400 mt-3">{error}</p>}

        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="btn-secondary">取消</button>
        </div>
      </div>
    </div>
  )
}
