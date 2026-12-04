/**
 * [INPUT]: 依赖已构建的 out/main/index.js、out/preload/index.cjs、out/renderer/ 与 Electron.app，以及 macOS 系统工具（sips/iconutil/ditto/plutil/codesign/hdiutil）。
 * [OUTPUT]: 生成自包含 macOS arm64 应用包 dist/mac-arm64/素材工作台.app 与安装包 dist/素材工作台-<version>-arm64.dmg。
 * [POS]: 零第三方打包依赖的 macOS 原生打包脚本；保持 Contents/Resources/app/ 非 asar 解包形态以兼容 main 的 O_NOFOLLOW 安全资源服务。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { execFileSync } from 'node:child_process'
import { cp, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { deflateSync } from 'node:zlib'

const ROOT = process.cwd()
const PRODUCT_NAME = '素材工作台'
const BUNDLE_ID = 'com.assetworkbench.app'
const COPYRIGHT = 'Copyright © 2026 素材工作台'

function run(cmd, args) {
  execFileSync(cmd, args, { stdio: 'inherit' })
}

function crc32(buffer) {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const name = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([name, data])), 0)
  return Buffer.concat([len, name, data, crcBuf])
}

function encodePngRgba(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1)
    raw[rowStart] = 0
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function sdfRoundRect(px, py, cx, cy, halfW, halfH, radius) {
  const dx = Math.abs(px - cx) - (halfW - radius)
  const dy = Math.abs(py - cy) - (halfH - radius)
  const ox = Math.max(dx, 0)
  const oy = Math.max(dy, 0)
  return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - radius
}

function sdfDiamond(px, py, cx, cy, rx, ry, radius) {
  const nx = Math.abs(px - cx) / rx
  const ny = Math.abs(py - cy) / ry
  return (nx + ny - 1) * Math.min(rx, ry) * 0.7071 - radius
}

function blendPixel(rgba, idx, r, g, b, alpha) {
  if (alpha <= 0) return
  const a = Math.min(1, Math.max(0, alpha))
  const inv = 1 - a
  rgba[idx] = Math.round(rgba[idx] * inv + r * a)
  rgba[idx + 1] = Math.round(rgba[idx + 1] * inv + g * a)
  rgba[idx + 2] = Math.round(rgba[idx + 2] * inv + b * a)
  rgba[idx + 3] = Math.round(Math.min(255, rgba[idx + 3] + 255 * a * (1 - rgba[idx + 3] / 255)))
}

function generateAppIconPng(size = 1024) {
  const rgba = Buffer.alloc(size * size * 4)
  const c = size / 2
  const half = size * 0.402
  const corner = size * 0.175

  for (let y = 0; y < size; y++) {
    const t = y / size
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const dOuter = sdfRoundRect(x + 0.5, y + 0.5, c, c, half, half, corner)
      const bgAlpha = Math.min(1, Math.max(0, 0.5 - dOuter))
      if (bgAlpha <= 0) continue

      const baseR = Math.round(28 - t * 14)
      const baseG = Math.round(30 - t * 14)
      const baseB = Math.round(36 - t * 12)
      blendPixel(rgba, idx, baseR, baseG, baseB, bgAlpha)

      const dInnerRim = Math.abs(dOuter + 5) - 2.5
      const rimAlpha = Math.min(1, Math.max(0, 0.5 - dInnerRim)) * 0.22 * bgAlpha
      blendPixel(rgba, idx, 255, 255, 255, rimAlpha)

      // 底层暗蓝灰菱形图层
      const dBottom = sdfDiamond(x + 0.5, y + 0.5, c, c + size * 0.088, size * 0.235, size * 0.118, size * 0.012)
      const bottomAlpha = Math.min(1, Math.max(0, 0.5 - dBottom)) * bgAlpha
      blendPixel(rgba, idx, 82, 130, 215, bottomAlpha * 0.72)

      // 中层浅灰菱形图层
      const dMid = sdfDiamond(x + 0.5, y + 0.5, c, c + size * 0.008, size * 0.235, size * 0.118, size * 0.012)
      const midAlpha = Math.min(1, Math.max(0, 0.5 - dMid)) * bgAlpha
      blendPixel(rgba, idx, 186, 198, 218, midAlpha * 0.88)

      // 顶层高光纯白菱形图层
      const dTop = sdfDiamond(x + 0.5, y + 0.5, c, c - size * 0.074, size * 0.235, size * 0.118, size * 0.012)
      const topAlpha = Math.min(1, Math.max(0, 0.5 - dTop)) * bgAlpha
      blendPixel(rgba, idx, 250, 251, 253, topAlpha * 0.98)
    }
  }
  return encodePngRgba(size, size, rgba)
}

async function ensureMacIcon(buildDir) {
  const icnsPath = join(buildDir, 'icon.icns')
  if (existsSync(icnsPath)) return icnsPath

  await mkdir(buildDir, { recursive: true })
  const masterPng = join(buildDir, 'icon.png')
  await writeFile(masterPng, generateAppIconPng(1024))

  const iconsetDir = join(buildDir, 'icon.iconset')
  await rm(iconsetDir, { recursive: true, force: true })
  await mkdir(iconsetDir, { recursive: true })

  const sizes = [
    ['icon_16x16.png', 16],
    ['icon_16x16@2x.png', 32],
    ['icon_32x32.png', 32],
    ['icon_32x32@2x.png', 64],
    ['icon_128x128.png', 128],
    ['icon_128x128@2x.png', 256],
    ['icon_256x256.png', 256],
    ['icon_256x256@2x.png', 512],
    ['icon_512x512.png', 512],
    ['icon_512x512@2x.png', 1024],
  ]
  for (const [filename, px] of sizes) {
    run('sips', ['-z', String(px), String(px), masterPng, '--out', join(iconsetDir, filename)])
  }
  run('iconutil', ['-c', 'icns', iconsetDir, '-o', icnsPath])
  await rm(iconsetDir, { recursive: true, force: true })
  return icnsPath
}

async function copyRendererFiltered(src, dest) {
  await mkdir(dest, { recursive: true })
  for (const entry of await readdir(src, { withFileTypes: true })) {
    if (entry.isSymbolicLink() || entry.name === '.DS_Store') continue
    const from = join(src, entry.name)
    const to = join(dest, entry.name)
    if (entry.isDirectory()) {
      await copyRendererFiltered(from, to)
    } else if (entry.isFile() && !entry.name.endsWith('.md')) {
      await cp(from, to)
    }
  }
}

async function formatMb(filePath) {
  const info = await stat(filePath)
  return `${(info.size / (1024 * 1024)).toFixed(1)} MB`
}

async function main() {
  if (process.platform !== 'darwin') {
    throw new Error('package:mac 仅支持在 macOS 上运行')
  }

  const pkg = JSON.parse(await readFile(resolve(ROOT, 'package.json'), 'utf8'))
  const electronApp = resolve(ROOT, 'node_modules/electron/dist/Electron.app')
  const outMain = resolve(ROOT, 'out/main/index.js')
  const outPreload = resolve(ROOT, 'out/preload/index.cjs')
  const outRenderer = resolve(ROOT, 'out/renderer')

  for (const required of [electronApp, outMain, outPreload, join(outRenderer, 'index.html')]) {
    if (!existsSync(required)) {
      throw new Error(`缺少构建产物或 Electron 二进制：${required}，请先执行 pnpm build`)
    }
  }

  const buildDir = resolve(ROOT, 'build')
  const icnsPath = await ensureMacIcon(buildDir)

  const distDir = resolve(ROOT, 'dist')
  const macDir = join(distDir, 'mac-arm64')
  const appBundle = join(macDir, `${PRODUCT_NAME}.app`)
  const dmgStage = join(distDir, '.dmg-stage')
  const dmgPath = join(distDir, `${PRODUCT_NAME}-${pkg.version}-arm64.dmg`)

  await rm(macDir, { recursive: true, force: true })
  await rm(dmgStage, { recursive: true, force: true })
  await rm(dmgPath, { force: true })
  await mkdir(macDir, { recursive: true })

  // 使用 ditto 保留 Electron.app 内所有 Framework 符号链接与权限
  run('ditto', [electronApp, appBundle])

  const resourcesDir = join(appBundle, 'Contents/Resources')
  await rm(join(resourcesDir, 'default_app.asar'), { force: true })
  await rm(join(resourcesDir, 'electron.icns'), { force: true })
  await cp(icnsPath, join(resourcesDir, 'icon.icns'))

  // 保持 app 目录非 asar 形态，确保 main/index.ts 中基于 O_NOFOLLOW + realpath 的本地资源服务正常运行
  const appPayloadDir = join(resourcesDir, 'app')
  await mkdir(join(appPayloadDir, 'out/main'), { recursive: true })
  await mkdir(join(appPayloadDir, 'out/preload'), { recursive: true })
  await writeFile(
    join(appPayloadDir, 'package.json'),
    JSON.stringify(
      {
        name: pkg.name,
        productName: PRODUCT_NAME,
        version: pkg.version,
        type: 'module',
        main: 'out/main/index.js',
      },
      null,
      2,
    ),
  )
  await cp(outMain, join(appPayloadDir, 'out/main/index.js'))
  await cp(outPreload, join(appPayloadDir, 'out/preload/index.cjs'))
  await copyRendererFiltered(outRenderer, join(appPayloadDir, 'out/renderer'))

  const plistPath = join(appBundle, 'Contents/Info.plist')
  const plistUpdates = [
    ['CFBundleDisplayName', '-string', PRODUCT_NAME],
    ['CFBundleName', '-string', PRODUCT_NAME],
    ['CFBundleIdentifier', '-string', BUNDLE_ID],
    ['CFBundleShortVersionString', '-string', pkg.version],
    ['CFBundleVersion', '-string', pkg.version],
    ['CFBundleIconFile', '-string', 'icon.icns'],
    ['LSApplicationCategoryType', '-string', 'public.app-category.productivity'],
    ['LSMinimumSystemVersion', '-string', '13.0'],
    ['NSHumanReadableCopyright', '-string', COPYRIGHT],
  ]
  for (const [key, typeFlag, value] of plistUpdates) {
    run('plutil', ['-replace', key, typeFlag, value, plistPath])
  }
  run('plutil', ['-lint', plistPath])

  const signIdentity = process.env.MAC_SIGN_IDENTITY || '-'
  run('codesign', ['--force', '--deep', '--sign', signIdentity, appBundle])
  run('codesign', ['--verify', '--deep', '--strict', appBundle])

  // 打包标准拖拽安装 DMG
  await mkdir(dmgStage, { recursive: true })
  run('ditto', [appBundle, join(dmgStage, `${PRODUCT_NAME}.app`)])
  await symlink('/Applications', join(dmgStage, 'Applications'))
  run('hdiutil', [
    'create',
    '-volname',
    PRODUCT_NAME,
    '-srcfolder',
    dmgStage,
    '-ov',
    '-format',
    'UDZO',
    dmgPath,
  ])
  await rm(dmgStage, { recursive: true, force: true })

  console.log(`\n打包完成：`)
  console.log(`- 应用包: ${appBundle}`)
  console.log(`- 安装镜像: ${dmgPath} (${await formatMb(dmgPath)})`)
}

void main()
