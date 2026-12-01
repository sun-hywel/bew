/**
 * [INPUT]: shared/contracts 的 DesktopAPI 类型。
 * [OUTPUT]: 受限 window.desktop 声明。
 * [POS]: renderer 类型边界；运行时仍须检查 preload 是否存在。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { DesktopAPI } from '../../shared/contracts'
declare global { interface Window { desktop?: DesktopAPI } }
