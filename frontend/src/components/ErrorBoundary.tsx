import { Component, type ReactNode } from 'react'

export default class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { hasError: true, error } }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex items-center justify-center p-8 font-mono">
          <div className="panel p-6 max-w-md text-left">
            <h2 className="text-subtitle text-text mb-2">渲染出错</h2>
            <pre className="text-tiny text-red-400 bg-surface p-3 overflow-auto max-h-32 mb-4">{this.state.error?.message}</pre>
            <button onClick={() => window.location.reload()} className="btn-primary text-caption">刷新页面</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
