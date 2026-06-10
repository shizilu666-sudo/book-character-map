// ── 基础类型（现有） ──

export interface Character {
  id: string
  name: string
  role: string
  description: string
  faction: string
  importance: number
  events: string[]
  chapters?: number[]
  personality?: Record<string, number> // 性格维度 0-10，如 {智慧: 8, 勇气: 6}
}

export interface Relation {
  source: string
  target: string
  type: string
  description: string
  strength: number
  events: string[]
  bidirectional?: boolean // true=双向(朋友/夫妻), false/undefined=单向(主仆/追求)
}

export interface KeyEvent {
  title: string
  description: string
  relatedCharacters: string[]
  chapter?: number
}

export interface BookData {
  bookTitle: string
  summary: string
  characters: Character[]
  relations: Relation[]
  keyEvents: KeyEvent[]
}

// ── 新增：Work & Edition ──

export interface CanonicalCharacter {
  id: string
  canonicalName: string
  role: string
  description: string
  faction: string
  importance: number
  coreEvents: string[]
  chapters?: number[]
  personality?: Record<string, number>
}

export interface CanonicalRelation {
  source: string
  target: string
  type: string
  description: string
  strength: number
  coreEvents: string[]
  bidirectional?: boolean
}

export interface Work {
  id: string
  title: string
  summary: string
  characters: CanonicalCharacter[]
  relations: CanonicalRelation[]
  keyEvents: KeyEvent[]
  editions: EditionMeta[]
  createdAt?: string
  updatedAt?: string
}

export interface EditionMeta {
  id: string
  label: string
  translator?: string
  publisher?: string
  year?: number
  isbn?: string
  language?: string
  source: 'ai' | 'upload'
  chapterCount?: number
}

export interface EditionDetail extends EditionMeta {
  characterNames: Record<string, string>
  characterAliases: Record<string, string[]>
  chapterMapping: Record<string, string>
  analysis?: BookData
}

// ── 兼容旧类型 ──

export interface CacheEntry {
  bookTitle: string
  data: BookData
  cachedAt: string
}

export interface BookVersion {
  data: BookData
  timestamp: string
  source: 'ai' | 'cache' | 'import'
}

export type DetailPanelMode =
  | { type: 'empty' }
  | { type: 'character'; character: Character; relatedCharacters: Array<{ character: Character; relation: Relation }> }
  | { type: 'relation'; relation: Relation; sourceCharacter: Character; targetCharacter: Character }
  | { type: 'event'; event: KeyEvent; relatedCharacters: Character[] }
  | { type: 'stats'; characters: Character[] }

// ── 工具函数 ──

export const FACTION_COLORS: Record<string, string> = {}
const DEFAULT_COLORS = [
  '#9B7048', '#8B554A', '#6F785C', '#A08452', '#6B7782', '#8D674D',
  '#65745F', '#7A6654', '#9A7A58', '#6D6159', '#887047', '#716B60',
]
let colorIndex = 0

export function getFactionColor(faction: string): string {
  if (!faction) return '#716B60'
  if (!FACTION_COLORS[faction]) {
    FACTION_COLORS[faction] = DEFAULT_COLORS[colorIndex % DEFAULT_COLORS.length]
    colorIndex++
  }
  return FACTION_COLORS[faction]
}

export function resetFactionColors() {
  Object.keys(FACTION_COLORS).forEach(key => delete FACTION_COLORS[key])
  colorIndex = 0
}

// 将 CanonicalCharacter 转换为 Character（用于图谱渲染）
export function toCharacter(cc: CanonicalCharacter, aliases?: string[], editionName?: string): Character {
  return {
    id: cc.id,
    name: editionName || cc.canonicalName,
    role: cc.role,
    description: cc.description,
    faction: cc.faction,
    importance: cc.importance,
    events: cc.coreEvents || [],
    chapters: cc.chapters,
    personality: cc.personality,
  }
}

// 将 CanonicalRelation 转换为 Relation
export function toRelation(cr: CanonicalRelation): Relation {
  return {
    source: cr.source,
    target: cr.target,
    type: cr.type,
    description: cr.description,
    strength: cr.strength,
    events: cr.coreEvents || [],
    bidirectional: cr.bidirectional,
  }
}

// Work 转换为 BookData（用于图谱渲染）
export function workToBookData(work: Work, editionId?: string): BookData {
  let aliases: Record<string, string[]> = {}
  if (editionId && editionId !== 'all') {
    const edition = work.editions?.find(e => e.id === editionId)
    if (edition && 'characterAliases' in edition) {
      aliases = (edition as any).characterAliases || {}
    }
  }

  return {
    bookTitle: work.title,
    summary: work.summary,
    characters: work.characters.map(c => toCharacter(c, aliases[c.id])),
    relations: work.relations.map(toRelation),
    keyEvents: work.keyEvents || [],
  }
}
