/**
 * [INPUT]: Playwright、已安装的 Chrome 与本机网页预览服务。
 * [OUTPUT]: 后台浏览器交互验证配置，不弹出桌面窗口。
 * [POS]: renderer 回归入口；不替代 Electron IPC 和原生输入验证。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests', testMatch: '**/*.browser.ts', workers: 1,
  timeout: 30_000, expect: { timeout: 5_000 }, reporter: 'list',
  outputDir: 'test-results/browser',
  use: { channel: 'chrome', headless: true, baseURL: 'http://127.0.0.1:5174', viewport: { width: 1440, height: 900 }, screenshot: 'only-on-failure' },
  webServer: { command: 'pnpm dev:web', url: 'http://127.0.0.1:5174', reuseExistingServer: true },
})
