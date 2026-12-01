/**
 * [INPUT]: node:url；已枚举的应用资源与固定开发 origin。
 * [OUTPUT]: 文档来源校验、受控资源键与 CSP。
 * [POS]: main 的纯安全策略，供窗口、协议与单元测试共同使用。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export function isTrustedDocument(raw: string, developmentOrigin?: string): boolean {
  try {
    const url = new URL(raw)
    if (url.username || url.password || url.port && url.protocol === 'workbench:') return false
    if (url.search) return false
    if (url.protocol === 'workbench:' && url.hostname === 'app') return url.pathname === '/index.html'
    return Boolean(developmentOrigin && url.origin === developmentOrigin && ['/', '/index.html'].includes(url.pathname))
  } catch { return false }
}

export function resourceKey(raw: string, allowed: ReadonlySet<string>): string | null {
  try {
    if (/%(?:2e|2f|5c)/i.test(raw) || /\\/.test(raw) || raw.split('/').some(p => p === '..' || p === '.')) return null
    const u = new URL(raw)
    if (u.protocol !== 'workbench:' || u.hostname !== 'app' || u.port || u.username || u.password || u.search) return null
    const key = decodeURIComponent(u.pathname).replace(/^\//, '')
    if (!/^[a-zA-Z0-9_./-]+$/.test(key) || key.split('/').some(p => p === '.' || p === '..' || !p)) return null
    return allowed.has(key) ? key : null
  } catch { return null }
}

export function mediaKey(raw: string): string | null {
  try {
    if (/%(?:2e|2f|5c)/i.test(raw) || /\\/.test(raw) || raw.split('/').some(p => p === '..' || p === '.')) return null
    const u = new URL(raw)
    if (u.protocol !== 'workbench:' || u.hostname !== 'media' || u.port || u.username || u.password || u.search) return null
    const key = decodeURIComponent(u.pathname).replace(/^\//, '')
    return /^(?:objects|thumbs)\/[0-9a-f]{2}\/[0-9a-f]{64}\.(?:jpg|jpeg|png|webp|gif|avif|bmp|svg)$/.test(key) ? key : null
  } catch { return null }
}

export function contentSecurityPolicy(developmentOrigin?: string): string {
  const devWs = developmentOrigin ? ` ws://${new URL(developmentOrigin).host}` : ''
  return [
    "default-src 'none'",
    developmentOrigin ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' workbench: data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' workbench: data: blob:${devWs}`,
    "worker-src 'self' blob:",
    "object-src 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
  ].join('; ')
}
