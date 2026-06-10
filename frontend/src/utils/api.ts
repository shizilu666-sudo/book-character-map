import type { BookData, Work, EditionDetail } from '../types'

export interface EditionSuggestion {
  label: string
  translator?: string
  publisher?: string
  year?: number
  isbn?: string
}

const API_BASE = '/api'

// ── Works API ──

export async function listWorks(): Promise<Array<{ id: string; title: string; editionCount: number; updatedAt: string }>> {
  const res = await fetch(`${API_BASE}/works`)
  if (!res.ok) throw new Error('获取作品列表失败')
  return res.json()
}

export async function getWork(workId: string): Promise<Work> {
  const res = await fetch(`${API_BASE}/works/${encodeURIComponent(workId)}`, {
    cache: 'no-store',
  })
  if (!res.ok) throw new Error('获取作品失败')
  return res.json()
}

export async function createWork(bookTitle: string, createDefaultEdition = true): Promise<Work> {
  const res = await fetch(`${API_BASE}/works`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookTitle, createDefaultEdition }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: '请求失败' }))
    throw new Error(err.error || `HTTP ${res.status}`)
  }
  return res.json()
}

export async function deleteWork(workId: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/works/${encodeURIComponent(workId)}`, { method: 'DELETE' })
  return res.ok
}

// ── Editions API ──

export async function getEdition(workId: string, editionId: string): Promise<EditionDetail> {
  const res = await fetch(`${API_BASE}/works/${encodeURIComponent(workId)}/editions/${encodeURIComponent(editionId)}`, {
    cache: 'no-store',
  })
  if (!res.ok) throw new Error('获取版本失败')
  return res.json()
}

export async function createEdition(workId: string, data: { label: string; translator?: string; publisher?: string; year?: number | string; isbn?: string }): Promise<any> {
  const res = await fetch(`${API_BASE}/works/${encodeURIComponent(workId)}/editions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: '请求失败' }))
    throw new Error(err.error || `HTTP ${res.status}`)
  }
  return res.json()
}

export async function getEditionSuggestions(workId: string): Promise<EditionSuggestion[]> {
  const res = await fetch(`${API_BASE}/works/${encodeURIComponent(workId)}/edition-suggestions`)
  if (!res.ok) throw new Error('获取常见版本失败')
  return res.json()
}

export async function getEditionSuggestionsByTitle(bookTitle: string): Promise<EditionSuggestion[]> {
  const res = await fetch(`${API_BASE}/works/edition-suggestions/by-title?bookTitle=${encodeURIComponent(bookTitle)}`, {
    cache: 'no-store',
  })
  if (!res.ok) throw new Error('获取常见版本失败')
  return res.json()
}

export async function uploadEdition(workId: string, label: string, text: string, targetEditionId?: string): Promise<any> {
  const res = await fetch(`${API_BASE}/works/${encodeURIComponent(workId)}/editions/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label, text, targetEditionId }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: '上传失败' }))
    throw new Error(err.error || `HTTP ${res.status}`)
  }
  return res.json()
}

export async function deleteEdition(workId: string, editionId: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/works/${encodeURIComponent(workId)}/editions/${encodeURIComponent(editionId)}`, { method: 'DELETE' })
  return res.ok
}

// ── 兼容旧 API ──

export async function analyzeBook(bookTitle: string, forceRefresh = false): Promise<{ source: string; data?: BookData; needMoreInfo?: boolean; message?: string }> {
  const res = await fetch(`${API_BASE}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookTitle, forceRefresh }),
  })
  if (!res.ok) { const err = await res.json().catch(() => ({ error: '请求失败' })); throw new Error(err.error || `HTTP ${res.status}`) }
  return res.json()
}

export async function listCachedBooks(): Promise<Array<{ bookTitle: string; cachedAt: string; versionCount: number }>> {
  const res = await fetch(`${API_BASE}/cache`)
  if (!res.ok) return []
  return res.json()
}

export async function getVersions(bookTitle: string): Promise<any[]> {
  const res = await fetch(`${API_BASE}/versions/${encodeURIComponent(bookTitle)}`)
  if (!res.ok) return []
  return res.json()
}

export async function deleteCache(bookTitle: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/cache/${encodeURIComponent(bookTitle)}`, { method: 'DELETE' })
  return res.ok
}

export function exportBookData(data: BookData): void {
  const json = JSON.stringify(data, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${data.bookTitle}_人物关系.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
