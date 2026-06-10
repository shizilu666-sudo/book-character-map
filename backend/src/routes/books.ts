import { Router, Request, Response } from 'express'
import { analyzeBook } from '../services/ai'
import { getCachedData, saveToCache, listCachedBooks, deleteCache, getVersions } from '../storage/cache'

const router = Router()

router.post('/analyze', async (req: Request, res: Response) => {
  try {
    const { bookTitle, forceRefresh } = req.body
    if (!bookTitle || typeof bookTitle !== 'string') return res.status(400).json({ error: '请提供书名' })
    const t = bookTitle.trim()
    if (!t) return res.status(400).json({ error: '书名不能为空' })

    if (!forceRefresh) {
      const cached = getCachedData(t)
      if (cached) return res.json({ source: 'cache', ...cached })
    }

    const data = await analyzeBook(t)
    if (data.needMoreInfo) return res.json({ source: 'ai', needMoreInfo: true, message: data.message || '无法确定该书的详细人物信息' })

    saveToCache(t, data)
    return res.json({ source: 'ai', data })
  } catch (error: any) {
    console.error('Analysis error:', error)
    return res.status(500).json({ error: error.message || '分析过程中出错' })
  }
})

router.get('/cache', (_req: Request, res: Response) => {
  try { return res.json(listCachedBooks()) }
  catch (error: any) { return res.status(500).json({ error: error.message }) }
})

router.get('/cache/:bookTitle', (req: Request, res: Response) => {
  try {
    const cached = getCachedData(req.params.bookTitle)
    if (cached) return res.json(cached)
    return res.status(404).json({ error: '未找到缓存' })
  } catch (error: any) { return res.status(500).json({ error: error.message }) }
})

// 获取某本书的所有版本
router.get('/versions/:bookTitle', (req: Request, res: Response) => {
  try {
    const versions = getVersions(req.params.bookTitle)
    return res.json(versions)
  } catch (error: any) { return res.status(500).json({ error: error.message }) }
})

router.delete('/cache/:bookTitle', (req: Request, res: Response) => {
  try {
    if (deleteCache(req.params.bookTitle)) return res.json({ success: true })
    return res.status(404).json({ error: '未找到缓存' })
  } catch (error: any) { return res.status(500).json({ error: error.message }) }
})

export default router
