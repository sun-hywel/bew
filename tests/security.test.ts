/**
 * [INPUT]: main 纯安全策略。
 * [OUTPUT]: 来源、路径和 CSP 拒绝证据。
 * [POS]: 不依赖 UI 的安全边界回归。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { expect, it } from 'vitest'
import { isTrustedDocument, mediaKey, resourceKey, contentSecurityPolicy } from '../src/main/security'
it('只信任应用主文档与固定开发来源', () => {
  expect(isTrustedDocument('workbench://app/index.html')).toBe(true)
  for (const url of ['file:///etc/passwd', 'https://app/index.html', 'workbench://other/index.html', 'workbench://app/demo/x.jpg', 'workbench://user@app/index.html', 'workbench://app/index.html?path=secret']) expect(isTrustedDocument(url)).toBe(false)
  expect(isTrustedDocument('http://127.0.0.1:5173/', 'http://127.0.0.1:5173')).toBe(true)
  expect(isTrustedDocument('http://localhost:5173/', 'http://127.0.0.1:5173')).toBe(false)
})
it('只提供已枚举资源；拒绝遍历、编码分隔、凭据与未知协议', () => {
  const allowed = new Set(['index.html', 'demo/arch.jpg'])
  expect(resourceKey('workbench://app/demo/arch.jpg', allowed)).toBe('demo/arch.jpg')
  for (const path of ['workbench://app/../index.html', 'workbench://app/%2e%2e/index.html', 'workbench://app/demo%2farch.jpg', 'workbench://app/%5cindex.html', 'workbench://user@app/index.html', 'workbench://app:8/index.html', 'workbench://app/missing.jpg', 'file:///index.html']) expect(resourceKey(path, allowed), path).toBeNull()
})
it('生产不允许外部连接、内联脚本或 frame；仅允许受控同源与本地媒体协议', () => {
  const csp = contentSecurityPolicy()
  expect(csp).toContain("connect-src 'self' workbench: data: blob:")
  expect(csp).not.toContain('https:')
  expect(csp).toContain("script-src 'self'")
  expect(csp).toContain("frame-src 'none'"); expect(csp).not.toContain('unsafe-eval')
  expect(contentSecurityPolicy('http://127.0.0.1:5173')).toContain("connect-src 'self'")
  expect(csp).toContain("img-src 'self' workbench: data: blob:")
})
it('mediaKey 只允许受管 objects/thumbs 的 SHA-256 图片键', () => {
  const hash = 'a'.repeat(64)
  expect(mediaKey(`workbench://media/objects/aa/${hash}.png`)).toBe(`objects/aa/${hash}.png`)
  expect(mediaKey(`workbench://media/thumbs/aa/${hash}.jpg`)).toBe(`thumbs/aa/${hash}.jpg`)
  for (const bad of [
    `workbench://media/../objects/aa/${hash}.png`,
    `workbench://media/objects/aa/${hash}.exe`,
    `workbench://media/objects/aa/short.png`,
    `workbench://app/objects/aa/${hash}.png`,
    `workbench://media/objects/aa/${hash}.png?x=1`,
    `file:///objects/aa/${hash}.png`,
  ]) expect(mediaKey(bad), bad).toBeNull()
})
