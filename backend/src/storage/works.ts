import fs from 'fs'
import path from 'path'

const WORKS_DIR = path.resolve(__dirname, '../../../data/works')

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

// 路径穿越校验
function validateId(id: string): boolean {
  if (!id || id.includes('..') || id.includes('/') || id.includes('\\') || id.length > 100) return false
  return /^[a-zA-Z0-9_一-鿿-]+$/.test(id)
}

function sanitizeId(name: string): string {
  return name
    .replace(/[《》""''「」『』【】\s·—：、，。！？（）()\/\\:]/g, '_')
    .replace(/[^a-zA-Z0-9_一-鿿-]/g, '')
    .toLowerCase()
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    || 'unknown'
}

function workDir(workId: string) { return path.join(WORKS_DIR, workId) }
function workFile(workId: string) { return path.join(workDir(workId), 'work.json') }
function editionsDir(workId: string) { return path.join(workDir(workId), 'editions') }
function editionDir(workId: string, editionId: string) { return path.join(editionsDir(workId), editionId) }
function editionFile(workId: string, editionId: string) { return path.join(editionDir(workId, editionId), 'edition.json') }
function analysisFile(workId: string, editionId: string) { return path.join(editionDir(workId, editionId), 'analysis.json') }

// ── Work CRUD ──

export function listWorks(): Array<{ id: string; title: string; editionCount: number; updatedAt: string }> {
  ensureDir(WORKS_DIR)
  const dirs = fs.readdirSync(WORKS_DIR).filter(d => {
    try { return fs.statSync(path.join(WORKS_DIR, d)).isDirectory() && fs.existsSync(path.join(WORKS_DIR, d, 'work.json')) }
    catch { return false }
  })
  return dirs.map(d => {
    try {
      const work = JSON.parse(fs.readFileSync(workFile(d), 'utf-8'))
      const editions = fs.existsSync(editionsDir(d)) ? fs.readdirSync(editionsDir(d)).filter(e => fs.existsSync(editionFile(d, e))) : []
      return { id: work.id, title: work.title, editionCount: editions.length, updatedAt: work.updatedAt || '' }
    } catch { return null }
  }).filter(Boolean) as Array<{ id: string; title: string; editionCount: number; updatedAt: string }>
}

export function getWork(workId: string): any | null {
  if (!validateId(workId)) return null
  const f = workFile(workId)
  if (!fs.existsSync(f)) return null
  try {
    const work = JSON.parse(fs.readFileSync(f, 'utf-8'))
    work.editions = listEditions(workId)
    return work
  } catch { return null }
}

export function findWorkByTitle(title: string): any | null {
  const id = sanitizeId(title)
  if (fs.existsSync(workFile(id))) return getWork(id)
  ensureDir(WORKS_DIR)
  const dirs = fs.readdirSync(WORKS_DIR)
  for (const d of dirs) {
    try {
      const work = JSON.parse(fs.readFileSync(workFile(d), 'utf-8'))
      if (work.title === title || work.id === id) return getWork(d)
    } catch { continue }
  }
  return null
}

export function createWork(data: any): any {
  const id = sanitizeId(data.title)
  const dir = workDir(id)
  ensureDir(dir)
  ensureDir(editionsDir(id))

  const work = {
    id,
    title: data.title,
    summary: data.summary || '',
    characters: data.characters || [],
    relations: data.relations || [],
    keyEvents: data.keyEvents || [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  fs.writeFileSync(workFile(id), JSON.stringify(work, null, 2), 'utf-8')
  return work
}

export function updateWork(workId: string, data: any): any | null {
  if (!validateId(workId)) return null
  const existing = getWork(workId)
  if (!existing) return null
  const updated = { ...existing, ...data, id: workId, updatedAt: new Date().toISOString() }
  delete updated.editions
  fs.writeFileSync(workFile(workId), JSON.stringify(updated, null, 2), 'utf-8')
  return getWork(workId)
}

export function deleteWork(workId: string): boolean {
  if (!validateId(workId)) return false
  const dir = workDir(workId)
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true })
    return true
  }
  return false
}

// ── Edition CRUD ──

export function listEditions(workId: string): Array<{ id: string; label: string; translator?: string; publisher?: string; year?: number; isbn?: string; source: string; chapterCount?: number }> {
  if (!validateId(workId)) return []
  const dir = editionsDir(workId)
  ensureDir(dir)
  const editions = fs.readdirSync(dir).filter(e => fs.existsSync(editionFile(workId, e)))
  return editions.map(e => {
    try {
      const meta = JSON.parse(fs.readFileSync(editionFile(workId, e), 'utf-8'))
      return { id: meta.id, label: meta.label, translator: meta.translator, publisher: meta.publisher, year: meta.year, isbn: meta.isbn, source: meta.source, chapterCount: meta.chapterCount }
    } catch { return null }
  }).filter(Boolean) as Array<any>
}

export function getEdition(workId: string, editionId: string): any | null {
  if (!validateId(workId) || !validateId(editionId)) return null
  const f = editionFile(workId, editionId)
  if (!fs.existsSync(f)) return null
  try {
    const meta = JSON.parse(fs.readFileSync(f, 'utf-8'))
    const af = analysisFile(workId, editionId)
    if (fs.existsSync(af)) meta.analysis = JSON.parse(fs.readFileSync(af, 'utf-8'))
    return meta
  } catch { return null }
}

export function editionExists(workId: string, editionId: string): boolean {
  if (!validateId(workId) || !validateId(editionId)) return false
  return fs.existsSync(editionFile(workId, editionId))
}

export function createEdition(workId: string, data: any, analysis?: any): any {
  if (!validateId(workId)) throw new Error('无效的作品 ID')
  const id = data.id || sanitizeId(data.label || data.publisher || 'custom')
  if (!validateId(id)) throw new Error('无效的版本 ID')

  // 检查重复
  if (editionExists(workId, id)) {
    throw new Error(`版本 "${id}" 已存在，请使用不同的标签`)
  }

  const dir = editionDir(workId, id)
  ensureDir(dir)

  const edition = {
    id,
    workId,
    label: data.label || '自定义版本',
    translator: data.translator || null,
    publisher: data.publisher || null,
    year: data.year || null,
    isbn: data.isbn || null,
    language: data.language || 'zh',
    source: data.source || 'ai',
    chapterCount: data.chapterCount || null,
    characterNames: data.characterNames || {},
    characterAliases: data.characterAliases || {},
    chapterMapping: data.chapterMapping || {},
    createdAt: new Date().toISOString(),
  }

  fs.writeFileSync(editionFile(workId, id), JSON.stringify(edition, null, 2), 'utf-8')
  if (analysis) {
    fs.writeFileSync(analysisFile(workId, id), JSON.stringify(analysis, null, 2), 'utf-8')
  }
  return edition
}

export function updateEdition(workId: string, editionId: string, data: any): any | null {
  if (!validateId(workId) || !validateId(editionId)) return null
  const existing = getEdition(workId, editionId)
  if (!existing) return null
  const updated = { ...existing, ...data, id: editionId, workId }
  delete updated.analysis
  fs.writeFileSync(editionFile(workId, editionId), JSON.stringify(updated, null, 2), 'utf-8')
  return getEdition(workId, editionId)
}

export function deleteEdition(workId: string, editionId: string): boolean {
  if (!validateId(workId) || !validateId(editionId)) return false
  const dir = editionDir(workId, editionId)
  if (!fs.existsSync(dir)) return false
  // 防止删除最后一个版本
  const editions = listEditions(workId)
  if (editions.length <= 1) throw new Error('不能删除最后一个版本')
  fs.rmSync(dir, { recursive: true, force: true })
  return true
}

export function getWorkIdForTitle(title: string): string {
  return sanitizeId(title)
}

export function workExists(workId: string): boolean {
  if (!validateId(workId)) return false
  return fs.existsSync(workFile(workId))
}

/**
 * 安全 upsert edition：存在则覆写 metadata + analysis，不存在则创建。
 * 不会触碰其他 edition。
 */
export function upsertEdition(workId: string, data: any, analysis?: any): any {
  if (!validateId(workId)) throw new Error('无效的作品 ID')
  const id = data.id || sanitizeId(data.label || 'default')
  if (!validateId(id)) throw new Error('无效的版本 ID')

  const dir = editionDir(workId, id)
  const existing = getEdition(workId, id)

  const edition = {
    id,
    workId,
    label: data.label || '默认版本',
    translator: data.translator || null,
    publisher: data.publisher || null,
    year: data.year || null,
    isbn: data.isbn || null,
    language: data.language || 'zh',
    source: data.source || 'ai',
    chapterCount: data.chapterCount || null,
    characterNames: data.characterNames || existing?.characterNames || {},
    characterAliases: data.characterAliases || existing?.characterAliases || {},
    chapterMapping: data.chapterMapping || existing?.chapterMapping || {},
    createdAt: existing?.createdAt || new Date().toISOString(),
  }

  ensureDir(dir)
  fs.writeFileSync(editionFile(workId, id), JSON.stringify(edition, null, 2), 'utf-8')
  if (analysis) {
    fs.writeFileSync(analysisFile(workId, id), JSON.stringify(analysis, null, 2), 'utf-8')
  }
  return edition
}
