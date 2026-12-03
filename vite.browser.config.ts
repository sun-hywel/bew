/**
 * [INPUT]: Vite、React、Tailwind 插件与现有 renderer。
 * [OUTPUT]: 仅本机可访问、支持热更新的网页预览服务。
 * [POS]: 独立开发入口；显式开启临时预览，不提供 Electron IPC 或桌面持久化。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const port = Number(process.env.BROWSER_PREVIEW_PORT) || 5174

export default defineConfig({
  root: fileURLToPath(new URL('./src/renderer', import.meta.url)),
  resolve: { alias: { '@': fileURLToPath(new URL('./src/renderer/src', import.meta.url)) } },
  plugins: [react(), tailwindcss()],
  define: { 'import.meta.env.VITE_BROWSER_PREVIEW': JSON.stringify('true'), 'process.env.IS_PREACT': JSON.stringify('false') },
  server: { host: '127.0.0.1', port, strictPort: true },
})
