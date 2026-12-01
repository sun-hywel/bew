/**
 * [INPUT]: React、App 与设计系统/工作区样式。
 * [OUTPUT]: renderer 根节点与可见错误边界。
 * [POS]: UI 启动入口；意外异常显示恢复提示，不静默重置内容。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles/tokens.css'
import './styles/components.css'
import './styles/workspace.css'
import './styles/design-system.css'

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <div className="boot-screen" role="alert"><h1>界面遇到了问题</h1><p>请关闭并重新打开窗口。已有工作空间设置不会被自动清空；演示内容仅当前运行。</p></div> : this.props.children }
}
createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>)
