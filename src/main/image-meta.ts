/**
 * [INPUT]: 图片扩展名与二进制缓冲。
 * [OUTPUT]: 受支持图片格式表、MIME/展示格式映射与纯 Node 尺寸头解析。
 * [POS]: main 素材导入的轻量元信息解析；无第三方原生依赖。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */

export type ImageFormatInfo = { ext: string; mime: string; format: string; raster: boolean }

const FORMATS: Record<string, ImageFormatInfo> = {
  jpg: { ext: 'jpg', mime: 'image/jpeg', format: 'JPEG', raster: true },
  jpeg: { ext: 'jpg', mime: 'image/jpeg', format: 'JPEG', raster: true },
  png: { ext: 'png', mime: 'image/png', format: 'PNG', raster: true },
  webp: { ext: 'webp', mime: 'image/webp', format: 'WebP', raster: true },
  gif: { ext: 'gif', mime: 'image/gif', format: 'GIF', raster: true },
  bmp: { ext: 'bmp', mime: 'image/bmp', format: 'BMP', raster: true },
  avif: { ext: 'avif', mime: 'image/avif', format: 'AVIF', raster: true },
  svg: { ext: 'svg', mime: 'image/svg+xml', format: 'SVG', raster: false },
}

export const SUPPORTED_IMAGE_EXTENSIONS = Object.keys(FORMATS)

export function formatForExtension(rawExt: string): ImageFormatInfo | null {
  const key = rawExt.replace(/^\./, '').toLowerCase()
  return FORMATS[key] ?? null
}

export function parseImageDimensions(buffer: Buffer, ext: string): { width: number; height: number } | null {
  if (ext === 'png' && buffer.length >= 24 && buffer.toString('ascii', 1, 4) === 'PNG') {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
  }
  if (ext === 'gif' && buffer.length >= 10 && buffer.toString('ascii', 0, 3) === 'GIF') {
    return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) }
  }
  if (ext === 'bmp' && buffer.length >= 26 && buffer.toString('ascii', 0, 2) === 'BM') {
    return { width: Math.abs(buffer.readInt32LE(18)), height: Math.abs(buffer.readInt32LE(22)) }
  }
  if (ext === 'jpg' && buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2
    while (offset + 8 < buffer.length) {
      if (buffer[offset] !== 0xff) { offset++; continue }
      const marker = buffer[offset + 1]!
      if (marker === 0xd9 || marker === 0xda) break
      const length = buffer.readUInt16BE(offset + 2)
      if (length < 2) break
      if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
        if (offset + 8 < buffer.length) {
          return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) }
        }
      }
      offset += 2 + length
    }
  }
  if (ext === 'webp' && buffer.length >= 30 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buffer.toString('ascii', 12, 16)
    if (chunk === 'VP8X' && buffer.length >= 30) {
      const width = 1 + buffer.readUIntLE(24, 3)
      const height = 1 + buffer.readUIntLE(27, 3)
      return { width, height }
    }
    if (chunk === 'VP8 ' && buffer.length >= 30) {
      return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff }
    }
    if (chunk === 'VP8L' && buffer.length >= 25) {
      const bits = buffer.readUInt32LE(21)
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
    }
  }
  if (ext === 'svg') {
    const head = buffer.subarray(0, 4096).toString('utf8')
    const viewBox = /viewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i.exec(head)
    if (viewBox) {
      const w = Math.round(Number(viewBox[1])), h = Math.round(Number(viewBox[2]))
      if (w > 0 && h > 0) return { width: w, height: h }
    }
    const wMatch = /\bwidth\s*=\s*["']([\d.]+)/i.exec(head)
    const hMatch = /\bheight\s*=\s*["']([\d.]+)/i.exec(head)
    if (wMatch && hMatch) {
      const w = Math.round(Number(wMatch[1])), h = Math.round(Number(hMatch[1]))
      if (w > 0 && h > 0) return { width: w, height: h }
    }
  }
  return null
}
