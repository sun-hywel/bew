/**
 * [INPUT]: React、App、Excalidraw 样式与 Kumo + Tailwind 样式入口。
 * [OUTPUT]: renderer 根节点与可见错误边界。
 * [POS]: UI 启动入口；意外异常显示恢复提示，不静默重置内容。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@excalidraw/excalidraw/index.css'
import './styles/app.css'
import { App } from './App'

;(window as unknown as { EXCALIDRAW_ASSET_PATH?: string }).EXCALIDRAW_ASSET_PATH = './excalidraw/'

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed
      ? <div className="flex h-full flex-col items-center justify-center gap-3 bg-kumo-canvas p-8 text-center text-kumo-default" role="alert">
          <h1 className="text-xl font-semibold text-kumo-strong">界面遇到了问题</h1>
          <p className="max-w-md text-sm text-kumo-subtle">请关闭并重新打开窗口。已有工作空间设置不会被自动清空；演示内容仅当前运行。</p>
        </div>
      : this.props.children
  }
}

createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>)
