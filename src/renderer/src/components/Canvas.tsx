/**
 * [INPUT]: 依赖 @excalidraw/excalidraw、useWorkbench、lib/drag 与 lib/excalidraw-scene。
 * [OUTPUT]: 提供 Canvas 组件，封装 Excalidraw 生产白板、受管素材按需水合、SQLite 防抖保存、双栏同步与库拖入。
 * [POS]: 工作台白板视图唯一渲染器；场景只存 fileId/assetId 引用，不复制原件二进制，相机与选区按窗格独立。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Excalidraw } from '@excalidraw/excalidraw'
import type { BinaryFileData, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import type { BoardSceneElement, LibraryAsset, PaneId } from '../../../shared/contracts'
import { useWorkbench } from '../hooks/useWorkbench'
import { ASSET_DRAG, isExternalFileDrag, parseAssetDrag } from '../lib/drag'
import { seedItemsToSceneElements } from '../lib/excalidraw-scene'

function sceneSignature(elements: readonly Record<string, unknown>[]): string {
  const parts: string[] = []
  for (const el of elements) {
    if (!el || el.isDeleted === true) continue
    parts.push(`${String(el.id ?? '')}:${String(el.version ?? 0)}:${String(el.versionNonce ?? 0)}`)
  }
  return parts.join('|')
}

async function assetToBinaryFile(asset: LibraryAsset): Promise<BinaryFileData | null> {
  try {
    const response = await fetch(asset.image)
    if (!response.ok) return null
    const blob = await response.blob()
    const dataURL = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result ?? ''))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
    const mimeType = (blob.type || 'image/jpeg') as BinaryFileData['mimeType']
    return {
      id: asset.id as BinaryFileData['id'],
      dataURL: dataURL as BinaryFileData['dataURL'],
      mimeType,
      created: Date.now(),
      lastRetrieved: Date.now(),
    }
  } catch {
    return null
  }
}

export function Canvas({ pane }: { pane: PaneId }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const board = w.content.boards.find(b => b.id === c.resourceId)
  if (!board) return <div className="canvas" data-testid={`canvas-${pane}`} />
  return <ExcalidrawBoard key={`${pane}:${board.id}`} pane={pane} boardId={board.id} />
}

function ExcalidrawBoard({ pane, boardId }: { pane: PaneId; boardId: string }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const board = w.content.boards.find(b => b.id === boardId)
  const surface = useRef<HTMLDivElement>(null)
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null)
  const [dropOver, setDropOver] = useState(false)

  const initialElements = useMemo<BoardSceneElement[]>(() => {
    if (!board) return []
    return board.elements ?? seedItemsToSceneElements(board.items)
    // 仅在切换画板时读取初始快照，后续增量由 Excalidraw 与同步 effect 驱动
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId])

  const lastSavedSig = useRef(sceneSignature(initialElements))
  const pendingElements = useRef<BoardSceneElement[] | null>(null)
  const saveTimer = useRef<number | null>(null)
  const hydratedIds = useRef<Set<string>>(new Set())
  const importingFileIds = useRef<Set<string>>(new Set())
  const lastSelectionKey = useRef('')
  const saveBoardSceneRef = useRef(w.saveBoardScene)
  saveBoardSceneRef.current = w.saveBoardScene
  const importImageDataRef = useRef(w.importImageData)
  importImageDataRef.current = w.importImageData

  function flushPendingSave() {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current)
      saveTimer.current = null
    }
    const elements = pendingElements.current
    if (!elements) return
    pendingElements.current = null
    void saveBoardSceneRef.current(boardId, elements)
  }

  useEffect(() => () => flushPendingSave(), [boardId])

  // 将受管原件按需水合到 Excalidraw files 缓存（不写回 SQLite）
  const boardElements = board?.elements ?? initialElements
  useEffect(() => {
    if (!api) return
    const referencedAssetIds = new Set<string>()
    for (const el of boardElements) {
      if (el.isDeleted === true || el.type !== 'image') continue
      const custom = typeof el.customData === 'object' && el.customData !== null ? (el.customData as Record<string, unknown>) : null
      const assetId = typeof custom?.assetId === 'string' ? custom.assetId : typeof el.fileId === 'string' ? el.fileId : null
      if (assetId && !hydratedIds.current.has(assetId)) referencedAssetIds.add(assetId)
    }
    if (!referencedAssetIds.size) return
    let cancelled = false
    void Promise.all(
      [...referencedAssetIds].map(async id => {
        const asset = w.contentRef.current.assets.find(a => a.id === id)
        if (!asset) return null
        const file = await assetToBinaryFile(asset)
        if (file) hydratedIds.current.add(id)
        return file
      }),
    ).then(files => {
      if (cancelled) return
      const valid = files.filter((f): f is BinaryFileData => f !== null)
      if (valid.length) api.addFiles(valid)
    })
    return () => { cancelled = true }
  }, [api, boardElements, w.content.assets, w.contentRef])

  // 当同一画板在另一栏、插入弹窗或批量栏被外部修改时，同步场景到当前 Excalidraw 实例
  useEffect(() => {
    if (!api || !board?.elements) return
    const incomingSig = sceneSignature(board.elements)
    if (incomingSig === lastSavedSig.current) return
    lastSavedSig.current = incomingSig
    api.updateScene({ elements: board.elements as unknown as Parameters<ExcalidrawImperativeAPI['updateScene']>[0]['elements'] })
  }, [api, board?.elements])

  function handleChange(
    elements: readonly Record<string, unknown>[],
    appState: { selectedElementIds?: Record<string, boolean> },
    files: Record<string, BinaryFileData>,
  ) {
    const activeElements = elements.filter(el => el && el.isDeleted !== true)

    // 检测直接粘贴/拖入 Excalidraw 的新图片，自动同步入库并改绑为受管 asset.id
    const knownAssetIds = new Set(w.contentRef.current.assets.map(a => a.id))
    let hasUnboundImage = false
    for (const el of activeElements) {
      if (el.type !== 'image' || typeof el.fileId !== 'string') continue
      const rawFileId = el.fileId
      if (knownAssetIds.has(rawFileId)) continue
      hasUnboundImage = true
      if (importingFileIds.current.has(rawFileId)) continue
      const file = files?.[rawFileId]
      if (!file?.dataURL) continue
      importingFileIds.current.add(rawFileId)
      void importImageDataRef.current({
        dataUrl: file.dataURL,
        source: '白板粘贴导入',
        inbox: true,
      }).then(asset => {
        if (!asset || !api) {
          importingFileIds.current.delete(rawFileId)
          return
        }
        hydratedIds.current.add(asset.id)
        api.addFiles([{
          ...file,
          id: asset.id as BinaryFileData['id'],
        }])
        const latest = api.getSceneElements() as unknown as readonly Record<string, unknown>[]
        const patched = latest
          .filter(item => item && item.isDeleted !== true)
          .map(item => item.type === 'image' && item.fileId === rawFileId
            ? {
                ...item,
                fileId: asset.id,
                status: 'saved',
                customData: {
                  ...(typeof item.customData === 'object' && item.customData !== null ? (item.customData as Record<string, unknown>) : {}),
                  assetId: asset.id,
                },
              }
            : { ...item })
        lastSavedSig.current = sceneSignature(patched)
        api.updateScene({
          elements: patched as unknown as Parameters<ExcalidrawImperativeAPI['updateScene']>[0]['elements'],
        })
        void saveBoardSceneRef.current(boardId, patched)
      })
    }

    const sig = sceneSignature(activeElements)
    if (!hasUnboundImage && sig !== lastSavedSig.current) {
      lastSavedSig.current = sig
      pendingElements.current = activeElements.map(el => ({ ...el }))
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => flushPendingSave(), 250)
    }
    const selectedIds = Object.entries(appState.selectedElementIds ?? {})
      .filter(([, selected]) => Boolean(selected))
      .map(([id]) => id)
      .sort()
    const key = selectedIds.join(',')
    if (key !== lastSelectionKey.current) {
      lastSelectionKey.current = key
      w.patchPane(pane, { selected: selectedIds })
    }
  }

  function handleDrop(event: React.DragEvent) {
    let at: { x: number; y: number } | undefined
    if (api && surface.current) {
      const rect = surface.current.getBoundingClientRect()
      const state = api.getAppState()
      const zoom = state.zoom?.value || 1
      at = {
        x: (event.clientX - rect.left) / zoom - (state.scrollX || 0),
        y: (event.clientY - rect.top) / zoom - (state.scrollY || 0),
      }
    }
    if (w.persistentLibrary && isExternalFileDrag(event)) {
      event.preventDefault()
      setDropOver(false)
      const files = Array.from(event.dataTransfer.files)
      if (!files.length || !board) return
      void w.importDroppedFiles(files, { inbox: true }).then(imported => {
        if (imported.length) w.addToBoard(pane, board.id, imported.map(a => a.id), at)
      })
      return
    }
    if (!event.dataTransfer.types.includes(ASSET_DRAG)) return
    event.preventDefault()
    setDropOver(false)
    const ids = parseAssetDrag(event)
    if (!ids || !board) {
      w.setNotice('未识别的素材引用；未修改画板')
      return
    }
    w.addToBoard(pane, board.id, ids, at)
  }

  const transferHover = w.assetTransfer?.targetKey === `canvas:${pane}`
  const canvasBg = typeof window !== 'undefined'
    ? getComputedStyle(document.body).backgroundColor || undefined
    : undefined
  return (
    <div
      ref={surface}
      className={`excalidraw-host relative min-h-0 flex-1 overflow-hidden bg-kumo-canvas outline-none ${dropOver || transferHover ? 'ring-3 ring-inset ring-kumo-brand' : ''}`}
      data-testid={`canvas-${pane}`}
      data-asset-drop-key={`canvas:${pane}`}
      data-asset-drop-kind="canvas"
      data-asset-drop-pane={pane}
      data-asset-drop-board={boardId}
      data-asset-drop-label={board?.name ?? '画板'}
      aria-label="生产白板画布"
      onDragOver={event => {
        if (!event.dataTransfer.types.includes(ASSET_DRAG) && !(w.persistentLibrary && isExternalFileDrag(event))) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        setDropOver(true)
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropOver(false)
      }}
      onDrop={handleDrop}
    >
      <Excalidraw
        excalidrawAPI={instance => setApi(instance)}
        theme={w.workspace.theme}
        langCode="zh-CN"
        initialData={{
          elements: initialElements as unknown as NonNullable<Parameters<typeof Excalidraw>[0]['initialData']> extends infer D
            ? D extends { elements?: infer E } ? E : never
            : never,
          appState: {
            scrollX: c.camera.x,
            scrollY: c.camera.y,
            ...(canvasBg ? { viewBackgroundColor: canvasBg } : {}),
          },
        }}
        UIOptions={{
          canvasActions: {
            loadScene: false,
            saveToActiveFile: false,
            export: false,
            saveAsImage: false,
            toggleTheme: false,
          },
        }}
        onChange={(elements, appState, files) => handleChange(elements as unknown as readonly Record<string, unknown>[], appState, files)}
      />
    </div>
  )
}
