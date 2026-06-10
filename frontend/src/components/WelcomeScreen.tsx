export default function WelcomeScreen() {
  return (
    <div className="flex-1 relative flex items-center justify-center animate-fade-in overflow-hidden">
      <div className="absolute inset-0 opacity-50" style={{ background: 'radial-gradient(circle at 50% 48%, rgba(77,61,39,0.22), transparent 38%)' }} />
      <div className="absolute left-[12%] right-[12%] top-1/2 h-px bg-border/60" />
      <div className="relative max-w-xl px-8 text-center">
        <p className="eyebrow mb-5">Literary character atlas</p>
        <h1 className="literary-title text-[2.4rem] leading-tight text-text mb-4">人物关系网</h1>
        <p className="text-body text-text-secondary leading-7 max-w-md mx-auto mb-10">
          从一本书出发，梳理人物、关系与事件。<br />
          在顶部输入书名，或从书架中打开一部作品。
        </p>
        <div className="inline-flex items-center gap-3 px-4 py-2 border-y border-border text-caption text-text-muted">
          <span className="w-1.5 h-1.5 rounded-full bg-accent" />
          点击人物节点阅读札记，拖动画布探索关系
        </div>
      </div>
    </div>
  )
}
