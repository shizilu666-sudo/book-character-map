import fs from 'fs'
import path from 'path'

const CACHE_DIR = path.resolve(__dirname, '../../../data/cache')

function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true })
}

function getCacheKey(bookTitle: string): string {
  return bookTitle.replace(/[《》""''「」『』【】\s]/g, '_').replace(/[^a-zA-Z0-9_一-鿿-]/g, '').toLowerCase()
}

function getCachePath(bookTitle: string): string {
  return path.join(CACHE_DIR, `${getCacheKey(bookTitle)}.json`)
}

// 获取缓存（返回最新版本）
export function getCachedData(bookTitle: string): any | null {
  ensureCacheDir()
  const p = getCachePath(bookTitle)
  if (!fs.existsSync(p)) return null
  try {
    const raw = JSON.parse(fs.readFileSync(p, 'utf-8'))
    // 兼容旧格式（单版本）和新格式（多版本）
    if (raw.versions && raw.versions.length > 0) {
      return { bookTitle: raw.bookTitle, data: raw.versions[raw.versions.length - 1].data, cachedAt: raw.versions[raw.versions.length - 1].timestamp }
    }
    return raw
  } catch { return null }
}

// 保存（追加版本）
export function saveToCache(bookTitle: string, data: any): void {
  ensureCacheDir()
  const p = getCachePath(bookTitle)
  const now = new Date().toISOString()

  let existing: any = { bookTitle, versions: [] }
  if (fs.existsSync(p)) {
    try {
      existing = JSON.parse(fs.readFileSync(p, 'utf-8'))
      if (!existing.versions) {
        // 迁移旧格式
        existing = { bookTitle, versions: [{ data: existing.data || existing, timestamp: existing.cachedAt || now, source: 'cache' }] }
      }
    } catch { existing = { bookTitle, versions: [] } }
  }

  existing.versions.push({ data, timestamp: now, source: 'ai' })
  // 最多保留 5 个版本
  if (existing.versions.length > 5) existing.versions = existing.versions.slice(-5)

  fs.writeFileSync(p, JSON.stringify(existing, null, 2), 'utf-8')
}

// 获取所有版本
export function getVersions(bookTitle: string): Array<{ data: any; timestamp: string; source: string }> {
  ensureCacheDir()
  const p = getCachePath(bookTitle)
  if (!fs.existsSync(p)) return []
  try {
    const raw = JSON.parse(fs.readFileSync(p, 'utf-8'))
    if (raw.versions) return raw.versions
    // 旧格式兼容
    return [{ data: raw.data || raw, timestamp: raw.cachedAt || new Date().toISOString(), source: 'cache' }]
  } catch { return [] }
}

// 列出所有缓存的书
export function listCachedBooks(): Array<{ bookTitle: string; cachedAt: string; versionCount: number }> {
  ensureCacheDir()
  const files = fs.readdirSync(CACHE_DIR).filter(f => f.endsWith('.json'))
  return files.map(f => {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, f), 'utf-8'))
      if (raw.versions && raw.versions.length > 0) {
        const latest = raw.versions[raw.versions.length - 1]
        return { bookTitle: raw.bookTitle, cachedAt: latest.timestamp, versionCount: raw.versions.length }
      }
      return { bookTitle: raw.bookTitle, cachedAt: raw.cachedAt || '', versionCount: 1 }
    } catch { return null }
  }).filter(Boolean) as Array<{ bookTitle: string; cachedAt: string; versionCount: number }>
}

// 删除缓存
export function deleteCache(bookTitle: string): boolean {
  const p = getCachePath(bookTitle)
  if (fs.existsSync(p)) { fs.unlinkSync(p); return true }
  return false
}
