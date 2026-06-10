import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import path from 'path'
import booksRouter from './routes/books'
import worksRouter from './routes/works'
import { migrateIfNeeded } from './storage/migrate'

dotenv.config({ path: path.resolve(__dirname, '../.env') })

const app = express()
const PORT = parseInt(process.env.PORT || '3001', 10)

app.use(cors())
app.use(express.json({ limit: '50mb' }))

// 旧路由（兼容）
app.use('/api', booksRouter)
// 新路由
app.use('/api/works', worksRouter)

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// 启动前迁移旧数据
migrateIfNeeded()

function startServer(port: number) {
  const server = app.listen(port, () => {
    console.log(`\n  📖 人物关系网 API`)
    console.log(`  ─────────────────`)
    console.log(`  http://localhost:${port}`)
    const hasKey = !!process.env.AI_API_KEY
    console.log(`  AI: ${process.env.AI_PROVIDER || 'openai'} | Key: ${hasKey ? '✓' : '✗'}`)
    if (!hasKey) console.log(`  ⚠  请在 backend/.env 中配置 AI_API_KEY`)
    console.log()
  })

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`  端口 ${port} 被占用，尝试 ${port + 1}...`)
      startServer(port + 1)
    } else {
      console.error('  服务器启动失败:', err.message)
      process.exit(1)
    }
  })
}

startServer(PORT)
