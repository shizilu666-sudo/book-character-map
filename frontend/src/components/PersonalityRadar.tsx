import { useEffect, useRef } from 'react'
import type { Character } from '../types'

interface PersonalityRadarProps {
  character: Character
  onClose?: () => void
}

const DIMENSIONS = ['智慧', '勇气', '善良', '野心', '幽默', '忠诚']
const DIMENSION_COLORS = ['#6366f1', '#ef4444', '#22c55e', '#f59e0b', '#ec4899', '#14b8a6']

export default function PersonalityRadar({ character }: PersonalityRadarProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const personality = character.personality || {}

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    const size = 200
    canvas.width = size * dpr
    canvas.height = size * dpr
    canvas.style.width = size + 'px'
    canvas.style.height = size + 'px'
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const cx = size / 2
    const cy = size / 2
    const maxR = 75
    const sides = DIMENSIONS.length
    const angleStep = (Math.PI * 2) / sides
    const startAngle = -Math.PI / 2

    ctx.clearRect(0, 0, size, size)

    // 背景网格
    for (let level = 1; level <= 5; level++) {
      const r = (level / 5) * maxR
      ctx.beginPath()
      for (let i = 0; i <= sides; i++) {
        const angle = startAngle + i * angleStep
        const x = cx + Math.cos(angle) * r
        const y = cy + Math.sin(angle) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'
      ctx.lineWidth = 0.5
      ctx.stroke()
    }

    // 轴线
    for (let i = 0; i < sides; i++) {
      const angle = startAngle + i * angleStep
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR)
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'
      ctx.lineWidth = 0.5
      ctx.stroke()
    }

    // 数据多边形
    const values = DIMENSIONS.map(d => (personality[d] || 0) / 10)
    ctx.beginPath()
    for (let i = 0; i <= sides; i++) {
      const idx = i % sides
      const angle = startAngle + idx * angleStep
      const r = values[idx] * maxR
      const x = cx + Math.cos(angle) * r
      const y = cy + Math.sin(angle) * r
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fillStyle = 'rgba(99, 102, 241, 0.15)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.7)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // 数据点
    for (let i = 0; i < sides; i++) {
      const angle = startAngle + i * angleStep
      const r = values[i] * maxR
      const x = cx + Math.cos(angle) * r
      const y = cy + Math.sin(angle) * r
      ctx.beginPath()
      ctx.arc(x, y, 3, 0, Math.PI * 2)
      ctx.fillStyle = '#6366f1'
      ctx.fill()
    }

    // 标签
    ctx.font = '11px "IBM Plex Mono", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let i = 0; i < sides; i++) {
      const angle = startAngle + i * angleStep
      const labelR = maxR + 18
      const x = cx + Math.cos(angle) * labelR
      const y = cy + Math.sin(angle) * labelR
      ctx.fillStyle = DIMENSION_COLORS[i]
      ctx.fillText(DIMENSIONS[i], x, y)
    }
  }, [personality])

  return (
    <div className="flex flex-col items-center">
      <canvas ref={canvasRef} className="mb-2" />
      <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-tiny">
        {DIMENSIONS.map((dim, i) => (
          <div key={dim} className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: DIMENSION_COLORS[i] }} />
            <span className="text-text-muted">{dim}</span>
            <span className="text-text tabular-nums font-mono">{personality[dim] || 0}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
