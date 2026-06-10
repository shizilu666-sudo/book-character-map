import { Router, Request, Response } from 'express'
import path from 'path'
import fs from 'fs'
import { analyzeBook, analyzeEdition, suggestEditions } from '../services/ai'
import {
  listWorks, getWork, findWorkByTitle, createWork, deleteWork,
  listEditions, getEdition, createEdition, updateEdition, deleteEdition, editionExists,
} from '../storage/works'

const router = Router()

const MAX_UPLOAD_SIZE = 50 * 1024 * 1024 // 50MB
const ANALYSIS_SNIPPET_SIZE = 50000 // 50K 字符，约覆盖前几章

// 从整本书中智能提取样本：开头 + 中间 + 结尾
function extractBookSample(text: string): string {
  if (text.length <= ANALYSIS_SNIPPET_SIZE) return text

  const chunkSize = Math.floor(ANALYSIS_SNIPPET_SIZE / 3)
  const beginning = text.substring(0, chunkSize)
  const midStart = Math.floor(text.length / 2) - Math.floor(chunkSize / 2)
  const middle = text.substring(midStart, midStart + chunkSize)
  const end = text.substring(text.length - chunkSize)

  return `${beginning}\n\n[... 中间部分省略 ...]\n\n${middle}\n\n[... 中间部分省略 ...]\n\n${end}`
}

function getCharacterNames(work: any, data: any): Record<string, string> {
  const names: Record<string, string> = {}
  const provided = data.characterNames && typeof data.characterNames === 'object' ? data.characterNames : {}
  const analyzed = new Map((data.characters || []).map((c: any) => [c.id, c.name]))
  for (const character of work.characters || []) {
    const name = provided[character.id] || analyzed.get(character.id) || character.canonicalName
    names[character.id] = typeof name === 'string' && name.trim() ? name.trim() : character.canonicalName
  }
  return names
}

// 过滤 AI 输出中的无效引用（人物自身引用）
function normalizeNewAnalysis(data: any): any {
  const characters = Array.isArray(data.characters) ? data.characters : []
  const validIds = new Set(characters.map((c: any) => c.id))
  return {
    ...data,
    characters,
    relations: (data.relations || []).filter((r: any) => validIds.has(r.source) && validIds.has(r.target)),
    keyEvents: (data.keyEvents || []).map((e: any) => ({
      ...e,
      relatedCharacters: (e.relatedCharacters || []).filter((id: string) => validIds.has(id)),
    })),
  }
}

function normalizeEditionAnalysis(work: any, data: any): any {
  const validIds = new Set((work.characters || []).map((c: any) => c.id))
  const characters = (data.characters || []).filter((c: any) => validIds.has(c.id))
  const relations = (data.relations || []).filter((r: any) => validIds.has(r.source) && validIds.has(r.target))
  const keyEvents = (data.keyEvents || []).map((event: any) => ({
    ...event,
    relatedCharacters: (event.relatedCharacters || []).filter((id: string) => validIds.has(id)),
  }))
  return { ...data, bookTitle: work.title, characters, relations, keyEvents }
}

// ── Works ──

function sanitizeEditionSuggestions(suggestions: any[]): any[] {
  return suggestions.filter((item: any) =>
    item && typeof item === 'object' && typeof item.label === 'string' && item.label.trim()
  ).map((item: any) => ({
    label: item.label.trim(),
    translator: typeof item.translator === 'string' ? item.translator.trim() : undefined,
    publisher: typeof item.publisher === 'string' ? item.publisher.trim() : undefined,
    year: Number.isInteger(item.year) ? item.year : undefined,
    isbn: typeof item.isbn === 'string' ? item.isbn.trim() : undefined,
  }))
}

router.get('/', (_req: Request, res: Response) => {
  try { return res.json(listWorks()) }
  catch (e: any) { return res.status(500).json({ error: e.message }) }
})

router.get('/edition-suggestions/by-title', async (req: Request, res: Response) => {
  try {
    const bookTitle = typeof req.query.bookTitle === 'string' ? req.query.bookTitle.trim() : ''
    if (!bookTitle) return res.status(400).json({ error: '请提供书名' })
    return res.json(sanitizeEditionSuggestions(await suggestEditions(bookTitle)))
  } catch (e: any) {
    console.error('Suggest editions by title error:', e)
    return res.status(500).json({ error: e.message || '获取版本建议失败' })
  }
})

router.get('/:workId', (req: Request, res: Response) => {
  try {
    const work = getWork(req.params.workId)
    if (!work) return res.status(404).json({ error: '未找到作品' })
    return res.json(work)
  } catch (e: any) { return res.status(500).json({ error: e.message }) }
})

router.post('/', async (req: Request, res: Response) => {
  try {
    const { bookTitle, createDefaultEdition = true, rawText } = req.body
    if (!bookTitle || typeof bookTitle !== 'string' || !bookTitle.trim()) {
      return res.status(400).json({ error: '请提供书名' })
    }
    const title = bookTitle.trim()

    const existing = findWorkByTitle(title)
    if (existing) return res.json(existing)

    // 如果有原始文本，智能提取片段供 AI 分析
    let contextText: string | undefined
    if (rawText && typeof rawText === 'string') {
      contextText = extractBookSample(rawText)
    }
    let data = await analyzeBook(title, false, contextText)
    if (data.needMoreInfo) return res.json({ needMoreInfo: true, message: data.message || '无法识别该书' })
    data = normalizeNewAnalysis(data)

    const work = createWork({
      title: data.bookTitle || title,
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
    })

    if (createDefaultEdition !== false) {
      const characterNames = Object.fromEntries((data.characters || []).map((c: any) => [c.id, c.name]))
      createEdition(work.id, { id: 'default', label: '默认版本', source: 'ai', characterNames }, data)
    }
    return res.json(getWork(work.id))
  } catch (e: any) {
    console.error('Create work error:', e)
    return res.status(500).json({ error: e.message || '创建失败' })
  }
})

router.delete('/:workId', (req: Request, res: Response) => {
  try {
    if (deleteWork(req.params.workId)) return res.json({ success: true })
    return res.status(404).json({ error: '未找到作品' })
  } catch (e: any) { return res.status(500).json({ error: e.message }) }
})

// ── Editions ──

router.get('/:workId/editions', (req: Request, res: Response) => {
  try { return res.json(listEditions(req.params.workId)) }
  catch (e: any) { return res.status(500).json({ error: e.message }) }
})

router.get('/:workId/edition-suggestions', async (req: Request, res: Response) => {
  try {
    const work = getWork(req.params.workId)
    if (!work) return res.status(404).json({ error: '未找到作品' })
    const suggestions = await suggestEditions(work.title)
    return res.json(sanitizeEditionSuggestions(suggestions))
  } catch (e: any) {
    console.error('Suggest editions error:', e)
    return res.status(500).json({ error: e.message || '获取版本建议失败' })
  }
})

router.get('/:workId/editions/:editionId', (req: Request, res: Response) => {
  try {
    const edition = getEdition(req.params.workId, req.params.editionId)
    if (!edition) return res.status(404).json({ error: '未找到版本' })
    return res.json(edition)
  } catch (e: any) { return res.status(500).json({ error: e.message }) }
})

// 添加新版本（AI 分析）
router.post('/:workId/editions', async (req: Request, res: Response) => {
  try {
    const work = getWork(req.params.workId)
    if (!work) return res.status(404).json({ error: '未找到作品' })

    const { label, translator, publisher, year, isbn } = req.body
    if (!label || typeof label !== 'string' || !label.trim()) {
      return res.status(400).json({ error: '请提供版本标签' })
    }
    if (translator !== undefined && translator !== null && typeof translator !== 'string') {
      return res.status(400).json({ error: 'translator 必须是字符串' })
    }
    if (publisher !== undefined && publisher !== null && typeof publisher !== 'string') {
      return res.status(400).json({ error: 'publisher 必须是字符串' })
    }
    if (isbn !== undefined && isbn !== null && typeof isbn !== 'string') {
      return res.status(400).json({ error: 'isbn 必须是字符串' })
    }
    // 校验年份（严格整数）
    let parsedYear: number | null = null
    if (year !== undefined && year !== null && year !== '') {
      const raw = String(year).trim()
      if (!/^\d+$/.test(raw)) return res.status(400).json({ error: '年份必须是整数' })
      parsedYear = parseInt(raw, 10)
      if (parsedYear < 0 || parsedYear > 2100) return res.status(400).json({ error: '年份必须在 0-2100 之间' })
    }
    if (translator || publisher || parsedYear || isbn) {
      const duplicate = listEditions(req.params.workId).find(ed =>
        (ed.translator || '') === (translator?.trim() || '') &&
        (ed.publisher || '') === (publisher?.trim() || '') &&
        (ed.year || null) === parsedYear
      )
      if (duplicate) return res.status(409).json({ error: `版本「${duplicate.label}」已存在` })
    }

    const editionLabel = `${label.trim()}${translator ? `（${translator.trim()}译）` : ''}${publisher ? ` · ${publisher.trim()}` : ''}${parsedYear ? ` · ${parsedYear}年` : ''}`
    const data = normalizeEditionAnalysis(work, await analyzeEdition(work.title, editionLabel, work.characters))
    if (data.needMoreInfo) return res.json({ needMoreInfo: true, message: data.message || '无法分析该版本' })
    const characterNames = getCharacterNames(work, data)

    try {
      const edition = createEdition(req.params.workId, {
        label: label.trim(),
        translator: translator?.trim() || null,
        publisher: publisher?.trim() || null,
        year: parsedYear,
        isbn: isbn?.trim() || null,
        source: 'ai',
        characterNames,
      }, data)
      return res.json(edition)
    } catch (e: any) {
      return res.status(409).json({ error: e.message })
    }
  } catch (e: any) {
    console.error('Create edition error:', e)
    return res.status(500).json({ error: e.message || '创建版本失败' })
  }
})

// 上传电子书文本
router.post('/:workId/editions/upload', async (req: Request, res: Response) => {
  try {
    const work = getWork(req.params.workId)
    if (!work) return res.status(404).json({ error: '未找到作品' })

    const { label, text, targetEditionId } = req.body
    if (!label || typeof label !== 'string' || !label.trim()) {
      return res.status(400).json({ error: '请提供版本标签' })
    }
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: '请提供文本内容' })
    }

    // 大小限制（用 UTF-8 字节长度）
    const byteLen = Buffer.byteLength(text, 'utf8')
    if (byteLen > MAX_UPLOAD_SIZE) {
      return res.status(413).json({
        error: `文本过长（${Math.round(byteLen / 1024)}KB），最大允许 ${Math.round(MAX_UPLOAD_SIZE / 1024)}KB。请截取部分章节上传。`,
      })
    }

    if (targetEditionId !== undefined && targetEditionId !== null && typeof targetEditionId !== 'string') {
      return res.status(400).json({ error: 'targetEditionId 必须是字符串' })
    }
    const editionId = targetEditionId || label.trim().replace(/[^a-zA-Z0-9_一-鿿]/g, '_').toLowerCase()
    if (targetEditionId && !getEdition(req.params.workId, targetEditionId)) {
      return res.status(404).json({ error: '未找到要校正的版本' })
    }

    // 先检查是否已存在，避免覆盖
    if (!targetEditionId && editionExists(req.params.workId, editionId)) {
      return res.status(409).json({ error: `版本「${label.trim()}」已存在，请使用不同的标签` })
    }

    // 保存原文
    const dir = path.resolve(__dirname, `../../../data/works/${req.params.workId}/editions/${editionId}`)
    fs.mkdirSync(dir, { recursive: true })
    const ebookPath = path.join(dir, 'ebook.txt')
    const pendingEbookPath = path.join(dir, 'ebook.pending.txt')
    fs.writeFileSync(pendingEbookPath, text, 'utf-8')

    // 基于原文片段分析
    const snippet = text.substring(0, ANALYSIS_SNIPPET_SIZE)
    const isPartial = text.length > ANALYSIS_SNIPPET_SIZE

    let data: any
    try {
      data = normalizeEditionAnalysis(work, await analyzeEdition(work.title, label.trim(), work.characters, snippet))
    } catch (e: any) {
      // 分析失败：清理孤立目录
      if (!targetEditionId) {
        try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
      } else {
        try { fs.rmSync(pendingEbookPath, { force: true }) } catch {}
      }
      return res.status(500).json({ error: `AI 分析失败: ${e.message}` })
    }

    try {
      const characterNames = getCharacterNames(work, data)
      const edition = targetEditionId
        ? updateEdition(req.params.workId, targetEditionId, { characterNames, source: 'upload' })
        : createEdition(req.params.workId, {
          id: editionId,
          label: label.trim(),
          source: 'upload',
          characterNames,
        }, data)
      if (!edition) throw new Error('未找到要校正的版本')
      if (targetEditionId) {
        fs.writeFileSync(path.join(dir, 'analysis.json'), JSON.stringify(data, null, 2), 'utf-8')
      }
      fs.renameSync(pendingEbookPath, ebookPath)

      return res.json({
        ...edition,
        partialAnalysis: isPartial,
        message: isPartial
          ? `已基于前 ${ANALYSIS_SNIPPET_SIZE} 字进行分析。完整文本已保存，但分析可能不完整。`
          : '分析完成',
      })
    } catch (e: any) {
      // 创建失败：清理孤立目录
      if (!targetEditionId) {
        try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
      } else {
        try { fs.rmSync(pendingEbookPath, { force: true }) } catch {}
      }
      return res.status(409).json({ error: e.message })
    }
  } catch (e: any) {
    console.error('Upload edition error:', e)
    return res.status(500).json({ error: e.message || '上传失败' })
  }
})

// 更新版本元数据（含别名）— 白名单校验
const ALLOWED_PATCH_FIELDS = ['label', 'translator', 'publisher', 'year', 'isbn', 'language', 'chapterCount', 'characterNames', 'characterAliases', 'chapterMapping']

router.patch('/:workId/editions/:editionId', (req: Request, res: Response) => {
  try {
    // 拒绝非对象 body
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: '请求体必须是 JSON 对象' })
    }

    // 白名单过滤
    const patch: Record<string, any> = {}
    for (const key of ALLOWED_PATCH_FIELDS) {
      if (key in req.body) patch[key] = req.body[key]
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: '没有可更新的字段' })
    }

    // 校验 year（严格整数）
    if ('year' in patch && patch.year !== null && patch.year !== undefined && patch.year !== '') {
      const raw = String(patch.year)
      if (!/^\d+$/.test(raw)) return res.status(400).json({ error: '年份必须是整数' })
      const y = parseInt(raw, 10)
      if (y < 0 || y > 2100) return res.status(400).json({ error: '年份必须在 0-2100 之间' })
      patch.year = y
    }

    // 校验 chapterCount（严格整数）
    if ('chapterCount' in patch && patch.chapterCount !== null && patch.chapterCount !== undefined) {
      const raw = String(patch.chapterCount)
      if (!/^\d+$/.test(raw)) return res.status(400).json({ error: '章节数必须是正整数' })
      const cc = parseInt(raw, 10)
      if (cc < 0) return res.status(400).json({ error: '章节数不能为负' })
      patch.chapterCount = cc
    }

    // 校验 characterAliases
    if ('characterAliases' in patch) {
      const ca = patch.characterAliases
      if (ca !== null && (typeof ca !== 'object' || Array.isArray(ca))) {
        return res.status(400).json({ error: 'characterAliases 必须是对象' })
      }
      if (ca) {
        for (const [k, v] of Object.entries(ca)) {
          if (!Array.isArray(v) || !v.every((x: any) => typeof x === 'string')) {
            return res.status(400).json({ error: `characterAliases.${k} 必须是字符串数组` })
          }
        }
      }
    }

    if ('characterNames' in patch) {
      const names = patch.characterNames
      if (names !== null && (typeof names !== 'object' || Array.isArray(names))) {
        return res.status(400).json({ error: 'characterNames 必须是对象' })
      }
      if (names) {
        for (const [k, v] of Object.entries(names)) {
          if (typeof v !== 'string') return res.status(400).json({ error: `characterNames.${k} 必须是字符串` })
        }
      }
    }

    // 校验 chapterMapping
    if ('chapterMapping' in patch) {
      const cm = patch.chapterMapping
      if (cm !== null && (typeof cm !== 'object' || Array.isArray(cm))) {
        return res.status(400).json({ error: 'chapterMapping 必须是对象' })
      }
      if (cm) {
        for (const [k, v] of Object.entries(cm)) {
          if (typeof v !== 'string') {
            return res.status(400).json({ error: `chapterMapping.${k} 的值必须是字符串` })
          }
        }
      }
    }

    // 校验字符串类型字段
    for (const key of ['label', 'translator', 'publisher', 'isbn', 'language']) {
      if (key in patch && patch[key] !== null && patch[key] !== undefined && typeof patch[key] !== 'string') {
        return res.status(400).json({ error: `${key} 必须是字符串` })
      }
    }

    const updated = updateEdition(req.params.workId, req.params.editionId, patch)
    if (!updated) return res.status(404).json({ error: '未找到版本' })
    return res.json(updated)
  } catch (e: any) { return res.status(500).json({ error: e.message }) }
})

// 删除版本（带最后一个版本保护）
router.delete('/:workId/editions/:editionId', (req: Request, res: Response) => {
  try {
    if (deleteEdition(req.params.workId, req.params.editionId)) return res.json({ success: true })
    return res.status(404).json({ error: '未找到版本' })
  } catch (e: any) {
    const status = e.message.includes('最后一个版本') ? 409 : 500
    return res.status(status).json({ error: e.message })
  }
})

export default router
