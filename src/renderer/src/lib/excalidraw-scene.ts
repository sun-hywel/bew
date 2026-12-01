/**
 * [INPUT]: 依赖 shared/contracts 的 LibraryAsset / BoardSceneElement 与 shared/demo 的 BoardItem。
 * [OUTPUT]: 提供 createImageSceneElements 与 seedItemsToSceneElements 纯函数，构建合规 Excalidraw 元素。
 * [POS]: renderer 白板场景构建辅助；图片仅通过 fileId / customData.assetId 引用受管素材，不内嵌二进制数据。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { BoardSceneElement, LibraryAsset } from '../../../shared/contracts'
import type { BoardItem } from '../../../shared/demo'

function resolveKumoColor(variable: string): string {
  if (typeof window === 'undefined') return 'currentColor'
  const probe = document.createElement('span')
  probe.style.color = `var(${variable})`
  document.body.appendChild(probe)
  const resolved = getComputedStyle(probe).color
  probe.remove()
  return resolved || 'currentColor'
}

function baseElement(overrides: Record<string, unknown>): BoardSceneElement {
  return {
    id: `item-${crypto.randomUUID()}`,
    x: 40,
    y: 40,
    width: 240,
    height: 160,
    angle: 0,
    strokeColor: resolveKumoColor('--text-color-kumo-strong'),
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: null,
    roundness: null,
    seed: Math.floor(Math.random() * 2_000_000_000),
    version: 1,
    versionNonce: Math.floor(Math.random() * 2_000_000_000),
    isDeleted: false,
    boundElements: null,
    updated: Date.now(),
    link: null,
    locked: false,
    ...overrides,
  }
}

export function createImageSceneElements(assets: LibraryAsset[], startX = 40, startY = 40): BoardSceneElement[] {
  return assets.map((asset, index) => {
    const ratio = asset.width > 0 && asset.height > 0 ? asset.height / asset.width : 0.75
    const width = 260
    const height = Math.max(80, Math.round(width * ratio))
    return baseElement({
      type: 'image',
      x: Math.round(startX + (index % 3) * 290),
      y: Math.round(startY + Math.floor(index / 3) * 240),
      width,
      height,
      fileId: asset.id,
      status: 'saved',
      scale: [1, 1],
      crop: null,
      customData: { assetId: asset.id },
    })
  })
}

export function seedItemsToSceneElements(items: BoardItem[]): BoardSceneElement[] {
  return items.map(item => {
    if (item.type === 'image' && item.assetId) {
      return baseElement({
        id: item.id,
        type: 'image',
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        fileId: item.assetId,
        status: 'saved',
        scale: [1, 1],
        crop: null,
        customData: { assetId: item.assetId },
      })
    }
    return baseElement({
      id: item.id,
      type: 'text',
      x: item.x,
      y: item.y,
      width: item.width,
      height: item.height,
      text: item.text ?? '',
      originalText: item.text ?? '',
      fontSize: item.type === 'text' ? 20 : 16,
      fontFamily: 2,
      textAlign: 'left',
      verticalAlign: 'top',
      containerId: null,
      lineHeight: 1.35,
      autoResize: true,
    })
  })
}
