import { useEffect, useRef, useState, useMemo } from 'react'
import type { BookData, Character, Relation, DetailPanelMode } from '../types'
import { getFactionColor } from '../types'
import type { FilterState } from './Sidebar'

interface CytoscapeGraphProps {
  data: BookData
  selectedDetail: DetailPanelMode
  onSelectCharacter: (character: Character) => void
  onSelectRelation: (relation: Relation) => void
  onClearSelection: () => void
  strangerMode?: boolean
  filter?: FilterState
}

interface GraphNode {
  id: string; name: string; role: string; description: string
  faction: string; importance: number; chapters?: number[]
  color: string; radius: number
  x: number; y: number; vx: number; vy: number
  fx: number | null; fy: number | null
  // 聚类用
  clusterX: number; clusterY: number
}

interface GraphLink {
  source: GraphNode; target: GraphNode
  label: string; description: string
  strength: number; events: string[]
  relationIndex: number; bidirectional: boolean
}

function buildGraph(bookData: BookData) {
  const maxImp = Math.max(...bookData.characters.map(c => c.importance), 1)
  const nodeMap = new Map<string, GraphNode>()

  // 计算阵营聚类位置
  const factions = Array.from(new Set(bookData.characters.map(c => c.faction).filter(Boolean)))
  const factionCenters = new Map<string, { x: number; y: number }>()
  const clusterRadius = 300
  factions.forEach((f, i) => {
    const angle = (i / factions.length) * Math.PI * 2
    factionCenters.set(f, { x: Math.cos(angle) * clusterRadius, y: Math.sin(angle) * clusterRadius })
  })

  const nodes: GraphNode[] = bookData.characters.map((char, i) => {
    const angle = (i / bookData.characters.length) * Math.PI * 2
    const r = 180 + Math.random() * 120
    const center = factionCenters.get(char.faction) || { x: 0, y: 0 }
    const node: GraphNode = {
      id: char.id, name: char.name, role: char.role, description: char.description,
      faction: char.faction, importance: char.importance, chapters: char.chapters,
      color: getFactionColor(char.faction),
      radius: 18 + (char.importance / maxImp) * 26,
      x: Math.cos(angle) * r + (Math.random() - 0.5) * 60,
      y: Math.sin(angle) * r + (Math.random() - 0.5) * 60,
      vx: 0, vy: 0, fx: null, fy: null,
      clusterX: center.x + (Math.random() - 0.5) * 120,
      clusterY: center.y + (Math.random() - 0.5) * 120,
    }
    nodeMap.set(char.id, node)
    return node
  })

  const links: GraphLink[] = bookData.relations
    .filter(rel => nodeMap.has(rel.source) && nodeMap.has(rel.target))
    .map((rel, i) => ({
      source: nodeMap.get(rel.source)!,
      target: nodeMap.get(rel.target)!,
      label: rel.type, description: rel.description,
      strength: rel.strength, events: rel.events,
      relationIndex: i,
      bidirectional: rel.bidirectional !== false, // 默认双向
    }))

  return { nodes, links }
}

// 力导向模拟
function simulate(nodes: GraphNode[], links: GraphLink[], iterations: number, clusterMode: boolean) {
  for (let iter = 0; iter < iterations; iter++) {
    const alpha = Math.max(0.01, 1 - iter / iterations)

    // 排斥力
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[j].x - nodes[i].x
        const dy = nodes[j].y - nodes[i].y
        const dist = Math.sqrt(dx * dx + dy * dy) || 1
        const force = 6000 / (dist * dist) * alpha
        const fx = (dx / dist) * force
        const fy = (dy / dist) * force
        nodes[i].vx -= fx; nodes[i].vy -= fy
        nodes[j].vx += fx; nodes[j].vy += fy
      }
    }

    // 弹簧力
    for (const link of links) {
      const dx = link.target.x - link.source.x
      const dy = link.target.y - link.source.y
      const dist = Math.sqrt(dx * dx + dy * dy) || 1
      const target = 180
      const force = (dist - target) * 0.004 * alpha
      link.source.vx += (dx / dist) * force
      link.source.vy += (dy / dist) * force
      link.target.vx -= (dx / dist) * force
      link.target.vy -= (dy / dist) * force
    }

    // 聚类引力
    if (clusterMode) {
      for (const node of nodes) {
        const dx = node.clusterX - node.x
        const dy = node.clusterY - node.y
        node.vx += dx * 0.008 * alpha
        node.vy += dy * 0.008 * alpha
      }
    } else {
      // 中心引力
      for (const node of nodes) {
        node.vx -= node.x * 0.0008 * alpha
        node.vy -= node.y * 0.0008 * alpha
      }
    }

    // 应用速度
    for (const node of nodes) {
      if (node.fx !== null) { node.x = node.fx; node.vx = 0 }
      else { node.vx *= 0.82; node.x += node.vx }
      if (node.fy !== null) { node.y = node.fy; node.vy = 0 }
      else { node.vy *= 0.82; node.y += node.vy }
    }
  }
}

export default function CytoscapeGraph({
  data, selectedDetail, onSelectCharacter, onSelectRelation, onClearSelection,
  strangerMode = false, filter,
}: CytoscapeGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<{ nodes: GraphNode[]; links: GraphLink[] } | null>(null)
  const [hoverNode, setHoverNode] = useState<GraphNode | null>(null)
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 })
  const [showAllEdges, setShowAllEdges] = useState(false)
  const [clusterMode, setClusterMode] = useState(false)
  const [chapterSlider, setChapterSlider] = useState(0) // 0=全部
  const selectedNodeIdRef = useRef<string | null>(null)
  const showAllEdgesRef = useRef(false)
  const hoverNodeRef = useRef<GraphNode | null>(null)
  const clusterModeRef = useRef(false)
  const chapterSliderRef = useRef(0)
  const cameraRef = useRef({ x: 0, y: 0, zoom: 1 })
  const draggingRef = useRef<{ node: GraphNode | null; startX: number; startY: number; camStartX: number; camStartY: number } | null>(null)
  const rafRef = useRef<number>(0)
  const dataRef = useRef(data)
  dataRef.current = data

  // 计算最大章节数
  const maxChapter = useMemo(() => {
    const chs = data.characters.flatMap(c => c.chapters || [])
    return chs.length > 0 ? Math.max(...chs) : 0
  }, [data])

  const graphData = useMemo(() => buildGraph(data), [data])

  // 鼠标追踪
  useEffect(() => {
    const h = (e: MouseEvent) => setTooltipPos({ x: e.clientX, y: e.clientY })
    window.addEventListener('mousemove', h)
    return () => window.removeEventListener('mousemove', h)
  }, [])

  // 选中变化
  useEffect(() => {
    if (selectedDetail.type === 'character') {
      selectedNodeIdRef.current = selectedDetail.character.id
      const node = graphRef.current?.nodes.find(n => n.id === selectedDetail.character.id)
      if (node) cameraRef.current = { x: -node.x, y: -node.y, zoom: 1.5 }
    } else {
      selectedNodeIdRef.current = null
    }
    scheduleDraw()
  }, [selectedDetail])

  useEffect(() => { showAllEdgesRef.current = showAllEdges; scheduleDraw() }, [showAllEdges])
  useEffect(() => { scheduleDraw() }, [strangerMode, filter])

  // 聚类模式切换时重新布局
  useEffect(() => {
    clusterModeRef.current = clusterMode
    if (graphRef.current) {
      simulate(graphRef.current.nodes, graphRef.current.links, 200, clusterMode)
      scheduleDraw()
    }
  }, [clusterMode])

  // 章节滑块
  useEffect(() => { chapterSliderRef.current = chapterSlider; scheduleDraw() }, [chapterSlider])

  // 初始化
  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return
    const { nodes, links } = graphData
    simulate(nodes, links, 300, false)
    graphRef.current = { nodes, links }
    const bounds = getBounds(nodes)
    cameraRef.current = { x: -(bounds.minX + bounds.maxX) / 2, y: -(bounds.minY + bounds.maxY) / 2, zoom: 1 }
    scheduleDraw()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphData])

  // Resize
  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return
    const canvas = canvasRef.current
    const container = containerRef.current
    const resize = () => {
      const rect = container.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      canvas.style.width = rect.width + 'px'
      canvas.style.height = rect.height + 'px'
      scheduleDraw()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(container)
    return () => ro.disconnect()
  }, [])

  function scheduleDraw() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(draw)
  }

  // 检查节点是否在章节范围内
  function isNodeVisible(node: GraphNode): boolean {
    const ch = chapterSliderRef.current
    if (ch === 0) return true
    if (!node.chapters || node.chapters.length === 0) return true
    return node.chapters.some(c => c <= ch)
  }

  // 检查边是否在章节范围内
  function isLinkVisible(link: GraphLink): boolean {
    const ch = chapterSliderRef.current
    if (ch === 0) return true
    const srcCh = link.source.chapters || []
    const tgtCh = link.target.chapters || []
    const srcOk = srcCh.length === 0 || srcCh.some(c => c <= ch)
    const tgtOk = tgtCh.length === 0 || tgtCh.some(c => c <= ch)
    return srcOk && tgtOk
  }

  function draw() {
    const canvas = canvasRef.current
    const graph = graphRef.current
    if (!canvas || !graph) return

    const ctx = canvas.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    const w = canvas.width / dpr
    const h = canvas.height / dpr
    const cam = cameraRef.current
    const selectedId = selectedNodeIdRef.current
    const hNode = hoverNodeRef.current

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.scale(cam.zoom, cam.zoom)
    ctx.translate(cam.x, cam.y)

    // 画边
    if (!strangerMode) for (const link of graph.links) {
      if (!isLinkVisible(link)) continue

      // 筛选
      if (filter?.relationTypeFilter && link.label !== filter.relationTypeFilter) continue
      if (filter?.factionFilter && link.source.faction !== filter.factionFilter && link.target.faction !== filter.factionFilter) continue

      let visible = false
      let highlighted = false

      if (showAllEdgesRef.current) {
        visible = true
      } else {
        const sId = link.source.id
        const tId = link.target.id
        if (hNode && (sId === hNode.id || tId === hNode.id)) { visible = true; highlighted = true }
        if (selectedId && (sId === selectedId || tId === selectedId)) { visible = true; highlighted = true }
      }

      if (!visible) continue

      const sx = link.source.x, sy = link.source.y
      const tx = link.target.x, ty = link.target.y

      // 单向关系用虚线
      if (!link.bidirectional) {
        ctx.setLineDash([6, 4])
      } else {
        ctx.setLineDash([])
      }

      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(tx, ty)
      ctx.strokeStyle = highlighted ? 'rgba(99,102,241,0.6)' : 'rgba(99,102,241,0.12)'
      ctx.lineWidth = highlighted ? Math.max(1.5, link.strength * 0.35) : 0.8
      ctx.stroke()
      ctx.setLineDash([])

      // 单向关系箭头
      if (!link.bidirectional && highlighted) {
        const angle = Math.atan2(ty - sy, tx - sx)
        const arrowLen = 8
        const ax = tx - Math.cos(angle) * (link.target.radius + 2)
        const ay = ty - Math.sin(angle) * (link.target.radius + 2)
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(ax - Math.cos(angle - 0.4) * arrowLen, ay - Math.sin(angle - 0.4) * arrowLen)
        ctx.moveTo(ax, ay)
        ctx.lineTo(ax - Math.cos(angle + 0.4) * arrowLen, ay - Math.sin(angle + 0.4) * arrowLen)
        ctx.strokeStyle = 'rgba(99,102,241,0.7)'
        ctx.lineWidth = 1.5
        ctx.stroke()
      }

      // 边标签
      if (highlighted) {
        const mx = (sx + tx) / 2
        const my = (sy + ty) / 2
        ctx.font = '10px "IBM Plex Mono", monospace'
        ctx.fillStyle = 'rgba(99,102,241,0.7)'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        const label = link.bidirectional ? link.label : `${link.label} →`
        ctx.fillText(label, mx, my - 6)
      }
    }

    // 画节点
    for (const node of graph.nodes) {
      if (!isNodeVisible(node)) continue
      if (filter?.factionFilter && node.faction !== filter.factionFilter) continue

      const isFaded = (selectedId || hNode) && node.id !== selectedId && node.id !== hNode?.id &&
        !graph.links.some(l =>
          (l.source.id === selectedId || l.source.id === hNode?.id) && l.target.id === node.id ||
          (l.target.id === selectedId || l.target.id === hNode?.id) && l.source.id === node.id
        ) && node.id !== selectedId && node.id !== hNode?.id

      const isSelected = node.id === selectedId
      const isHovered = node.id === hNode?.id
      const r = node.radius

      // 光晕
      if (isSelected || isHovered) {
        const glow = ctx.createRadialGradient(node.x, node.y, r, node.x, node.y, r * 2.2)
        glow.addColorStop(0, `${node.color}25`)
        glow.addColorStop(1, `${node.color}00`)
        ctx.beginPath()
        ctx.arc(node.x, node.y, r * 2.2, 0, Math.PI * 2)
        ctx.fillStyle = glow
        ctx.fill()
      }

      // 节点圆
      ctx.beginPath()
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2)
      ctx.fillStyle = isFaded ? `${node.color}12` : `${node.color}cc`
      ctx.fill()

      // 边框
      ctx.strokeStyle = isSelected ? '#fff' : isHovered ? '#fff9' : `${node.color}40`
      ctx.lineWidth = isSelected ? 2.5 : isHovered ? 2 : 1.5
      ctx.stroke()

      // 文字
      ctx.font = `600 ${Math.max(10, r * 0.45)}px "IBM Plex Mono", sans-serif`
      ctx.fillStyle = isFaded ? 'rgba(228,228,231,0.12)' : 'rgba(228,228,231,0.9)'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillText(node.name, node.x, node.y + r + 5)
    }

    ctx.restore()
  }

  function screenToWorld(sx: number, sy: number) {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    const cam = cameraRef.current
    return { x: (sx - rect.left - rect.width / 2) / cam.zoom - cam.x, y: (sy - rect.top - rect.height / 2) / cam.zoom - cam.y }
  }

  function hitTest(sx: number, sy: number): GraphNode | null {
    const graph = graphRef.current
    if (!graph) return null
    const { x, y } = screenToWorld(sx, sy)
    for (let i = graph.nodes.length - 1; i >= 0; i--) {
      const n = graph.nodes[i]
      if (!isNodeVisible(n)) continue
      const dx = x - n.x, dy = y - n.y
      if (dx * dx + dy * dy <= n.radius * n.radius) return n
    }
    return null
  }

  function edgeHitTest(sx: number, sy: number): GraphLink | null {
    const graph = graphRef.current
    if (!graph) return null
    const { x, y } = screenToWorld(sx, sy)
    const threshold = 8 / cameraRef.current.zoom
    for (const link of graph.links) {
      if (!isLinkVisible(link)) continue
      const s = link.source, t = link.target
      const dx = t.x - s.x, dy = t.y - s.y
      const len2 = dx * dx + dy * dy
      if (len2 === 0) continue
      const t_param = Math.max(0, Math.min(1, ((x - s.x) * dx + (y - s.y) * dy) / len2))
      const px = s.x + t_param * dx, py = s.y + t_param * dy
      const dist = Math.sqrt((x - px) ** 2 + (y - py) ** 2)
      if (dist < threshold) return link
    }
    return null
  }

  function handleMouseDown(e: React.MouseEvent) {
    const node = hitTest(e.clientX, e.clientY)
    if (node) {
      draggingRef.current = { node, startX: e.clientX, startY: e.clientY, camStartX: 0, camStartY: 0 }
      node.fx = node.x; node.fy = node.y
    } else {
      draggingRef.current = { node: null, startX: e.clientX, startY: e.clientY, camStartX: cameraRef.current.x, camStartY: cameraRef.current.y }
    }
  }

  function handleMouseMove(e: React.MouseEvent) {
    const drag = draggingRef.current
    if (!drag) {
      const node = hitTest(e.clientX, e.clientY)
      setHoverNode(node)
      hoverNodeRef.current = node
      const overEdge = !node && edgeHitTest(e.clientX, e.clientY)
      document.body.style.cursor = node ? 'pointer' : overEdge ? 'pointer' : 'grab'
      scheduleDraw()
      return
    }
    if (drag.node) {
      const { x, y } = screenToWorld(e.clientX, e.clientY)
      drag.node.x = x; drag.node.y = y; drag.node.fx = x; drag.node.fy = y
    } else {
      cameraRef.current.x = drag.camStartX + (e.clientX - drag.startX) / cameraRef.current.zoom
      cameraRef.current.y = drag.camStartY + (e.clientY - drag.startY) / cameraRef.current.zoom
    }
    scheduleDraw()
  }

  function handleMouseUp() {
    const drag = draggingRef.current
    if (drag?.node) { drag.node.fx = null; drag.node.fy = null }
    draggingRef.current = null
    document.body.style.cursor = 'default'
  }

  function handleClick(e: React.MouseEvent) {
    if (draggingRef.current) return
    const node = hitTest(e.clientX, e.clientY)
    if (node) {
      onSelectCharacter(dataRef.current.characters.find(c => c.id === node.id)!)
      selectedNodeIdRef.current = node.id
      cameraRef.current = { x: -node.x, y: -node.y, zoom: 1.5 }
    } else {
      const edge = edgeHitTest(e.clientX, e.clientY)
      if (edge) {
        const rel = dataRef.current.relations[edge.relationIndex]
        if (rel) onSelectRelation(rel)
      } else {
        selectedNodeIdRef.current = null
        onClearSelection()
      }
    }
    scheduleDraw()
  }

  function handleWheel(e: React.WheelEvent) {
    const factor = e.deltaY > 0 ? 0.9 : 1.1
    cameraRef.current.zoom = Math.max(0.15, Math.min(4, cameraRef.current.zoom * factor))
    scheduleDraw()
  }

  return (
    <div ref={containerRef} className="relative w-full h-full">
      <canvas ref={canvasRef} className="w-full h-full" style={{ cursor: 'grab' }}
        onMouseDown={handleMouseDown} onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
        onClick={handleClick} onWheel={handleWheel} />

      {/* Tooltip */}
      {hoverNode && (
        <div style={{
          position: 'fixed', left: Math.min(tooltipPos.x + 16, window.innerWidth - 300),
          top: Math.min(tooltipPos.y - 10, window.innerHeight - 140),
          pointerEvents: 'none', zIndex: 100, maxWidth: 280, padding: '10px 14px',
          background: 'rgba(10,10,12,0.95)', border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 0, fontFamily: '"IBM Plex Mono", monospace',
          color: '#E4E4E7', fontSize: 12, lineHeight: 1.6,
        }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>{hoverNode.name}</div>
          <div style={{ fontSize: 10, color: '#71717A', marginBottom: 6, paddingBottom: 6, borderBottom: '1px solid rgba(255,255,255,0.06)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {hoverNode.role} · {hoverNode.faction}
          </div>
          <div style={{ fontSize: 11, color: '#A1A1AA' }}>{hoverNode.description}</div>
        </div>
      )}

      {/* Toolbar */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-1.5 z-10">
        <button onClick={() => { cameraRef.current.zoom = Math.min(4, cameraRef.current.zoom * 1.3); scheduleDraw() }}
          className="graph-toolbar-btn" title="放大">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" /></svg>
        </button>
        <button onClick={() => { cameraRef.current.zoom = Math.max(0.15, cameraRef.current.zoom / 1.3); scheduleDraw() }}
          className="graph-toolbar-btn" title="缩小">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z" clipRule="evenodd" /></svg>
        </button>
        <div className="h-px bg-white/10 my-0.5" />
        <button onClick={() => { const b = getBounds(graphRef.current?.nodes || []); cameraRef.current = { x: -(b.minX + b.maxX) / 2, y: -(b.minY + b.maxY) / 2, zoom: 1 }; scheduleDraw() }}
          className="graph-toolbar-btn" title="适应画布">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L5.414 15H7a1 1 0 110 2H3a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" /></svg>
        </button>
        <button onClick={() => { simulate(graphRef.current?.nodes || [], graphRef.current?.links || [], 200, clusterMode); scheduleDraw() }}
          className="graph-toolbar-btn" title="重新布局">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
        </button>
        <div className="h-px bg-white/10 my-0.5" />
        {/* 聚类模式 */}
        <button onClick={() => setClusterMode(!clusterMode)}
          className={`graph-toolbar-btn ${clusterMode ? '!text-accent !border-accent/30' : ''}`} title={clusterMode ? '散开布局' : '按阵营聚类'}>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M10 18a8 8 0 100-16 8 8 0 000 16zm0-2a6 6 0 110-12 6 6 0 010 12zm0-4a2 2 0 100-4 2 2 0 000 4z" /></svg>
        </button>
        {/* 显示全部关系 */}
        <button onClick={() => setShowAllEdges(!showAllEdges)}
          className={`graph-toolbar-btn ${showAllEdges ? '!text-accent !border-accent/30' : ''}`} title={showAllEdges ? '隐藏关系线' : '显示所有关系'}>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 01-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
        </button>
      </div>

      {/* 章节滑块（防剧透增强） */}
      {strangerMode && maxChapter > 0 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 rounded-lg bg-surface-raised/90 border border-border">
          <span className="text-tiny text-text-muted whitespace-nowrap">章节范围</span>
          <input type="range" min={0} max={maxChapter} value={chapterSlider}
            onChange={e => setChapterSlider(parseInt(e.target.value))}
            className="w-40" />
          <span className="text-caption text-accent font-mono tabular-nums w-8 text-right">
            {chapterSlider === 0 ? '全部' : `≤${chapterSlider}`}
          </span>
          {chapterSlider > 0 && (
            <button onClick={() => setChapterSlider(0)} className="text-tiny text-text-muted hover:text-text">✕</button>
          )}
        </div>
      )}

      {/* 操作提示 */}
      <div className="absolute bottom-4 left-4 z-10 text-tiny text-dark-600 pointer-events-none select-none space-y-0.5">
        <div>鼠标拖拽移动 · 滚轮缩放 · 拖拽节点调整位置</div>
        <div>悬停查看连线 · 点击节点聚焦 · 点击空白取消</div>
        <div>虚线=单向关系 · 实线=双向关系</div>
      </div>
    </div>
  )
}

function getBounds(nodes: GraphNode[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const n of nodes) {
    if (n.x < minX) minX = n.x; if (n.x > maxX) maxX = n.x
    if (n.y < minY) minY = n.y; if (n.y > maxY) maxY = n.y
  }
  return { minX, maxX, minY, maxY }
}
