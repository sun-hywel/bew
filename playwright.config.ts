/**
 * [INPUT]: Playwright 的 Electron 驱动与独立临时 profile。
 * [OUTPUT]: 本机桌面集成验证配置。
 * [POS]: 原生 Electron 验证入口，不代表人工 IME 或发行矩阵通过。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests', testMatch: '**/*.desktop.ts', workers: 1,
  timeout: 45_000, expect: { timeout: 8_000 }, reporter: 'list',
  use: { screenshot: 'only-on-failure' },
})
