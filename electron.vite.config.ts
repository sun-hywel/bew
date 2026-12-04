/**
 * [INPUT]: electron-vite、React 与 Tailwind 构建插件。
 * [OUTPUT]: main / preload / renderer 构建及本机开发服务配置。
 * [POS]: 工程入口；安全默认值与主进程策略共同约束资源来源。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: { build: { externalizeDeps: { exclude: ['zod'] } } },
  preload: { build: { externalizeDeps: true, rolldownOptions: { output: { format: 'cjs', entryFileNames: 'index.cjs' } } } },
  renderer: {
    base: './',
    resolve: { alias: { '@': fileURLToPath(new URL('./src/renderer/src', import.meta.url)) } },
    plugins: [react(), tailwindcss()],
    define: { 'process.env.IS_PREACT': JSON.stringify('false') },
    server: { host: '127.0.0.1', port: 5173, strictPort: true, hmr: true },
  },
})
