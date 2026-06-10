import fs from 'fs'
import path from 'path'
import { createWork, updateWork, findWorkByTitle, upsertEdition } from './works'

const OLD_CACHE_DIR = path.resolve(__dirname, '../../../data/cache')
const STATE_FILE = path.resolve(__dirname, '../../../data/.migrate-state.json')
const SCHEMA_VERSION = 3

interface MigrateState {
  schemaVersion: number
  migratedAt: string
  succeeded: string[]
  failed: string[]
}

function getState(): MigrateState | null {
  if (!fs.existsSync(STATE_FILE)) return null
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')) }
  catch { return null }
}

function saveState(state: MigrateState) {
  const dir = path.dirname(STATE_FILE)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8')
}

function normalizeAnalysis(data: any): any {
  const characters = Array.isArray(data.characters) ? data.characters : []
  const validIds = new Set(characters.map((character: any) => character.id))
  return {
    ...data,
    characters,
    relations: (data.relations || []).filter((relation: any) =>
      validIds.has(relation.source) && validIds.has(relation.target)
    ),
    keyEvents: (data.keyEvents || []).map((event: any) => ({
      ...event,
      relatedCharacters: (event.relatedCharacters || []).filter((id: string) => validIds.has(id)),
    })),
  }
}

export function migrateIfNeeded() {
  if (!fs.existsSync(OLD_CACHE_DIR)) {
    saveState({ schemaVersion: SCHEMA_VERSION, migratedAt: new Date().toISOString(), succeeded: [], failed: [] })
    return
  }

  const allFiles = fs.readdirSync(OLD_CACHE_DIR).filter(f => f.endsWith('.json'))
  if (allFiles.length === 0) {
    saveState({ schemaVersion: SCHEMA_VERSION, migratedAt: new Date().toISOString(), succeeded: [], failed: [] })
    return
  }

  const state = getState()
  const schemaUpgraded = !state || state.schemaVersion < SCHEMA_VERSION

  let toProcess: string[]
  let prevSucceeded: string[]

  if (schemaUpgraded) {
    // schema 升级：全部重跑，忽略旧 succeeded
    toProcess = allFiles
    prevSucceeded = []
  } else {
    // 同一 schema：只跑未成功的
    const alreadyDone = new Set(state?.succeeded || [])
    toProcess = allFiles.filter(f => !alreadyDone.has(f))
    prevSucceeded = state?.succeeded || []
  }

  if (toProcess.length === 0) return

  console.log(`  迁移: ${toProcess.length} 个待处理${schemaUpgraded ? ' (schema 升级，全部重跑)' : ''}...`)

  const newSucceeded: string[] = []
  const newFailed: string[] = []

  for (const file of toProcess) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(OLD_CACHE_DIR, file), 'utf-8'))
      const title = raw.bookTitle
      if (!title) { newSucceeded.push(file); continue }

      let data = raw.data || raw
      if (raw.versions && raw.versions.length > 0) {
        data = raw.versions[raw.versions.length - 1].data
      }
      data = normalizeAnalysis(data)

      const workData = {
        title: data.bookTitle,
        summary: data.summary,
        characters: (data.characters || []).map((c: any) => ({
          id: c.id, canonicalName: c.name, role: c.role, description: c.description,
          faction: c.faction, importance: c.importance, coreEvents: c.events || [],
        })),
        relations: (data.relations || []).map((r: any) => ({
          source: r.source, target: r.target, type: r.type, description: r.description,
          strength: r.strength, coreEvents: r.events || [],
        })),
        keyEvents: data.keyEvents || [],
      }
      const characterNames = Object.fromEntries((data.characters || []).map((c: any) => [c.id, c.name]))

      const existing = findWorkByTitle(title)

      if (existing) {
        // 作品已存在：原地更新 Work 核心字段，保留所有 editions
        updateWork(existing.id, workData)
        // 只刷新 default edition 的 metadata 和 analysis
        upsertEdition(existing.id, { id: 'default', label: '默认版本', source: 'ai', characterNames }, data)
      } else {
        // 新作品：创建 Work + default edition
        const work = createWork(workData)
        upsertEdition(work.id, { id: 'default', label: '默认版本', source: 'ai', characterNames }, data)
      }

      newSucceeded.push(file)
      console.log(`  ✓ ${title}`)
    } catch (e: any) {
      newFailed.push(file)
      console.error(`  ✗ ${file}: ${e.message}`)
    }
  }

  // 合并：旧成功的 + 本次新成功的（去重）
  const allSucceeded = [...new Set([...prevSucceeded, ...newSucceeded])]

  saveState({
    schemaVersion: newFailed.length > 0 ? (state?.schemaVersion || 0) : SCHEMA_VERSION,
    migratedAt: new Date().toISOString(),
    succeeded: allSucceeded,
    failed: newFailed,
  })

  console.log(`  迁移: ${newSucceeded.length} 成功, ${newFailed.length} 失败`)
}
