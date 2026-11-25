/**
 * [INPUT]: Vitest；共享契约与可信层的纯函数/文件存储测试。
 * [OUTPUT]: 无浏览器、无用户素材访问的逻辑测试配置。
 * [POS]: 测试入口，与真实 Electron 的 Playwright 验证分开。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], environment: 'node' } })
