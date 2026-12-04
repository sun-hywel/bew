/**
 * [INPUT]: 依赖 shared/contracts、shared/commands、shared/demo、shared/workspace 与 lib/context-display。
 * [OUTPUT]: 提供 useLibraryActions Hook，统一桌面 SQLite 持久化与网页内存演示双轨的素材/文件夹/灾备操作。
 * [POS]: useWorkbench 的素材库操作子模块；所有素材增删改、文件夹管理、批量整理与备份恢复收口于此。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import type {
  BatchAssetsInput,
  BoardSceneElement,
  ImportImageDataInput,
  ImportOptions,
  LibraryAsset,
  LibrarySnapshot,
  PaneContext,
  PaneId,
  UpdateAssetInput,
  Workspace,
} from '../../../shared/contracts'
import type { ContentAction } from '../../../shared/commands'
import { fromLibraryBoards, projectBoardItems, visibleAssets, type DemoContent } from '../../../shared/demo'
import { navigate } from '../../../shared/workspace'
import { PURPOSE_LABELS } from '../lib/context-display'

type UseLibraryActionsDeps = {
  persistentLibrary: boolean
  contentRef: MutableRefObject<DemoContent>
  workspaceRef: MutableRefObject<Workspace>
  dispatch: Dispatch<ContentAction>
  setWorkspace: Dispatch<SetStateAction<Workspace>>
  setLibraryPath: Dispatch<SetStateAction<string | null>>
  setNotice: Dispatch<SetStateAction<string>>
  patchPane: (pane: PaneId, patch: Partial<PaneContext>) => void
  commit: (domain: string, content: DemoContent) => void
  addToBoard: (pane: PaneId, boardId: string, ids: string[], at?: { x: number; y: number }) => void
}

export function useLibraryActions(deps: UseLibraryActionsDeps) {
  const {
    persistentLibrary, contentRef, workspaceRef, dispatch, setWorkspace,
    setLibraryPath, setNotice, patchPane, commit, addToBoard,
  } = deps

  function syncLibrary(snapshot: LibrarySnapshot, recordHistory = false) {
    setLibraryPath(snapshot.libraryPath)
    const boards = fromLibraryBoards(snapshot.boards)
    const nextContent = { ...contentRef.current, assets: snapshot.assets, folders: snapshot.folders, boards }
    contentRef.current = nextContent
    dispatch({ type: 'sync-library', assets: snapshot.assets, folders: snapshot.folders, boards, recordHistory })
  }

  async function persistBatch(input: BatchAssetsInput, successMessage: string) {
    if (!persistentLibrary) return false
    const result = await window.desktop!.batchAssets(input)
    if (!result.ok) { setNotice(result.error.message); return true }
    syncLibrary(result.value)
    setNotice(successMessage)
    return true
  }

  function selectedVisibleIds(pane: PaneId): string[] {
    const c = workspaceRef.current.panes[pane].current
    const visible = new Set(visibleAssets(contentRef.current, c).map(a => a.id))
    return c.selected.filter(id => visible.has(id))
  }

  /* ========================================================================== *
   *  导入、单项更新与文件夹管理
   * ========================================================================== */

  async function importAssets(options?: ImportOptions) {
    if (!persistentLibrary) { setNotice('网页预览不支持本机导入，请在桌面应用中导入图片'); return }
    const result = await window.desktop!.importAssets(options)
    if (!result.ok) { setNotice(result.error.message); return }
    if (!result.value) return
    syncLibrary(result.value.library)
    const { imported, skipped, cancelled } = result.value
    if (cancelled) {
      setNotice(imported.length ? `已取消导入（已保留 ${imported.length} 张图片）` : '已取消导入')
      return
    }
    setNotice(imported.length
      ? `已导入 ${imported.length} 张图片到受管素材库${skipped ? `（跳过 ${skipped} 项）` : ''}；原路径文件未改动`
      : `未导入任何图片${skipped ? `（跳过 ${skipped} 项不支持或不可读文件）` : ''}`)
  }

  async function importDroppedFiles(files: File[], options?: ImportOptions): Promise<LibraryAsset[]> {
    if (!persistentLibrary) { setNotice('网页预览不支持本机拖入导入，请在桌面应用中操作'); return [] }
    const result = await window.desktop!.importDroppedFiles(files, options)
    if (!result.ok) { setNotice(result.error.message); return [] }
    if (!result.value) return []
    syncLibrary(result.value.library)
    const { imported, skipped, cancelled } = result.value
    if (cancelled) {
      setNotice(imported.length ? `已取消拖入导入（已保留 ${imported.length} 张图片）` : '已取消拖入导入')
      return imported
    }
    setNotice(imported.length
      ? `已拖入导入 ${imported.length} 张图片到受管素材库${skipped ? `（跳过 ${skipped} 项）` : ''}；原文件未改动`
      : `未导入任何图片${skipped ? `（跳过 ${skipped} 项不支持或不可读文件）` : ''}`)
    return imported
  }

  async function importClipboard(options?: ImportOptions): Promise<LibraryAsset[]> {
    if (!persistentLibrary) { setNotice('网页预览不支持读取系统剪贴板文件路径'); return [] }
    const result = await window.desktop!.importClipboard(options)
    if (!result.ok) { setNotice(result.error.message); return [] }
    if (!result.value) return []
    syncLibrary(result.value.library)
    const { imported, skipped, cancelled } = result.value
    if (cancelled) {
      setNotice(imported.length ? `已取消剪贴板导入（已保留 ${imported.length} 张图片）` : '已取消剪贴板导入')
      return imported
    }
    if (imported.length) {
      setNotice(`已从剪贴板导入 ${imported.length} 张图片到受管素材库${skipped ? `（跳过 ${skipped} 项）` : ''}`)
    } else if (skipped) {
      setNotice(`剪贴板中无可导入的图片（跳过 ${skipped} 项）`)
    }
    return imported
  }

  async function importEagleLibrary(): Promise<boolean> {
    if (!persistentLibrary) { setNotice('网页预览不支持 Eagle 迁库，请在桌面应用中操作'); return false }
    const result = await window.desktop!.importEagleLibrary()
    if (!result.ok) { setNotice(result.error.message); return false }
    if (!result.value) return false
    syncLibrary(result.value.library)
    const { imported, deduplicated, foldersCreated, skipped, cancelled } = result.value
    if (cancelled) {
      setNotice(`已取消 Eagle 迁库（已保留导入 ${imported} 项、去重 ${deduplicated} 项）`)
      return true
    }
    setNotice(`Eagle 迁库完成：导入 ${imported} 项、去重 ${deduplicated} 项、新建 ${foldersCreated} 个文件夹${skipped ? `、跳过 ${skipped} 项` : ''}；原目录未改动`)
    return true
  }

  function startNativeDrag(ids: string[]) {
    if (!persistentLibrary) { setNotice('原生外拖到设计软件仅支持桌面应用'); return }
    const unique = [...new Set(ids)].filter(id => contentRef.current.assets.some(a => a.id === id && !a.trashedAt))
    if (!unique.length) return
    window.desktop!.startAssetDrag(unique)
  }

  async function importImageData(input: ImportImageDataInput): Promise<LibraryAsset | null> {
    if (persistentLibrary) {
      const result = await window.desktop!.importImageData(input)
      if (!result.ok) { setNotice(result.error.message); return null }
      syncLibrary(result.value.library)
      setNotice(`已同步白板图片「${result.value.asset.name}」到素材库`)
      return result.value.asset
    }
    const now = new Date().toISOString()
    const asset: LibraryAsset = {
      id: `asset-${crypto.randomUUID()}`,
      name: input.name?.trim() || `白板图片 ${now.slice(11, 19).replace(/:/g, '')}`,
      image: input.dataUrl,
      thumbnail: input.dataUrl,
      format: 'IMAGE',
      byteSize: Math.round(input.dataUrl.length * 0.75),
      width: 0,
      height: 0,
      purposes: [],
      tags: [],
      folders: input.folderId ? [input.folderId] : [],
      inbox: input.inbox ?? true,
      trashedAt: null,
      source: input.source?.trim() || '白板粘贴导入',
      rights: 'unknown',
      createdAt: now,
      updatedAt: now,
    }
    const nextAssets = [asset, ...contentRef.current.assets]
    const nextContent = { ...contentRef.current, assets: nextAssets }
    contentRef.current = nextContent
    dispatch({ type: 'sync-library', assets: nextAssets, folders: nextContent.folders, boards: nextContent.boards })
    setNotice(`已同步白板图片「${asset.name}」到素材库`)
    return asset
  }

  async function updateAsset(input: UpdateAssetInput) {
    if (persistentLibrary) {
      const result = await window.desktop!.updateAsset(input)
      if (!result.ok) { setNotice(result.error.message); return }
      syncLibrary(result.value)
      return
    }
    const content = contentRef.current
    commit('library', {
      ...content,
      assets: content.assets.map(a => a.id !== input.id ? a : {
        ...a,
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.purposes !== undefined ? { purposes: [...new Set(input.purposes)] } : {}),
        ...(input.inbox !== undefined ? { inbox: input.inbox } : {}),
      }),
    })
  }

  async function createFolder(name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    if (persistentLibrary) {
      const result = await window.desktop!.createFolder(trimmed)
      if (!result.ok) { setNotice(result.error.message); return }
      syncLibrary(result.value)
      setNotice(`已新建文件夹「${trimmed}」`)
      return
    }
    const now = new Date().toISOString()
    const nextFolder = { id: `folder-${crypto.randomUUID()}`, name: trimmed, createdAt: now, updatedAt: now }
    const nextContent = { ...contentRef.current, folders: [...contentRef.current.folders, nextFolder] }
    contentRef.current = nextContent
    dispatch({ type: 'sync-library', assets: nextContent.assets, folders: nextContent.folders })
    setNotice(`已新建文件夹「${trimmed}」`)
  }

  async function renameFolder(id: string, name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    if (persistentLibrary) {
      const result = await window.desktop!.renameFolder({ id, name: trimmed })
      if (!result.ok) { setNotice(result.error.message); return }
      syncLibrary(result.value)
      setNotice(`已重命名为「${trimmed}」`)
      return
    }
    const now = new Date().toISOString()
    const nextContent = {
      ...contentRef.current,
      folders: contentRef.current.folders.map(folder => folder.id === id ? { ...folder, name: trimmed, updatedAt: now } : folder),
    }
    contentRef.current = nextContent
    dispatch({ type: 'sync-library', assets: nextContent.assets, folders: nextContent.folders })
    setNotice(`已重命名为「${trimmed}」`)
  }

  async function deleteFolder(id: string) {
    if (persistentLibrary) {
      const result = await window.desktop!.deleteFolder(id)
      if (!result.ok) { setNotice(result.error.message); return }
      syncLibrary(result.value)
    } else {
      const nextContent = {
        ...contentRef.current,
        folders: contentRef.current.folders.filter(folder => folder.id !== id),
        assets: contentRef.current.assets.map(asset => ({ ...asset, folders: asset.folders.filter(folderId => folderId !== id) })),
      }
      contentRef.current = nextContent
      dispatch({ type: 'sync-library', assets: nextContent.assets, folders: nextContent.folders })
    }
    setWorkspace(w => {
      let next = w
      for (const pane of ['left', 'right'] as const) {
        if (next.panes[pane].current.module === 'library' && next.panes[pane].current.resourceId === id) {
          next = navigate(next, pane, 'library', null)
        }
      }
      return next
    })
    setNotice('已删除文件夹；素材仍保留在全部素材中')
  }

  /* ========================================================================== *
   *  生产画板管理（SQLite 持久化 / 网页内存）
   * ========================================================================== */

  async function createBoard(name?: string) {
    if (persistentLibrary) {
      const result = await window.desktop!.createBoard(name ? { name } : {})
      if (!result.ok) { setNotice(result.error.message); return }
      syncLibrary(result.value.library)
      setWorkspace(w => navigate(w, w.activePane, 'workbench', result.value!.board.id))
      setNotice(`已新建画板「${result.value.board.name}」`)
      return
    }
    const id = `board-${crypto.randomUUID()}`
    const boardName = name?.trim() || `未命名画板 ${contentRef.current.boards.length + 1}`
    dispatch({ type: 'add-board', board: { id, name: boardName, description: '', items: [], elements: [] } })
    setWorkspace(w => navigate(w, w.activePane, 'workbench', id))
    setNotice(`已新建画板「${boardName}」（网页预览刷新后重置）`)
  }

  async function renameBoard(id: string, name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    if (persistentLibrary) {
      const result = await window.desktop!.renameBoard({ id, name: trimmed })
      if (!result.ok) { setNotice(result.error.message); return }
      syncLibrary(result.value)
      setNotice(`已将画板重命名为「${trimmed}」`)
      return
    }
    const nextBoards = contentRef.current.boards.map(b => b.id === id ? { ...b, name: trimmed } : b)
    const nextContent = { ...contentRef.current, boards: nextBoards }
    contentRef.current = nextContent
    dispatch({ type: 'sync-library', assets: nextContent.assets, folders: nextContent.folders, boards: nextBoards })
    setNotice(`已将画板重命名为「${trimmed}」`)
  }

  async function deleteBoard(id: string) {
    if (persistentLibrary) {
      const result = await window.desktop!.deleteBoard(id)
      if (!result.ok) { setNotice(result.error.message); return }
      syncLibrary(result.value)
    } else {
      const nextBoards = contentRef.current.boards.filter(b => b.id !== id)
      const nextContent = { ...contentRef.current, boards: nextBoards }
      contentRef.current = nextContent
      dispatch({ type: 'sync-library', assets: nextContent.assets, folders: nextContent.folders, boards: nextBoards })
    }
    setWorkspace(w => {
      let next = w
      for (const pane of ['left', 'right'] as const) {
        if (next.panes[pane].current.module === 'workbench' && next.panes[pane].current.resourceId === id) {
          next = navigate(next, pane, 'workbench', null)
        }
      }
      return next
    })
    setNotice('已删除画板；原素材仍保留在素材库中')
  }

  async function saveBoardScene(id: string, elements: BoardSceneElement[]) {
    const clean = elements.filter(el => el && el.isDeleted !== true)
    const nextBoards = contentRef.current.boards.map(b => b.id !== id ? b : {
      ...b,
      elements: clean,
      items: projectBoardItems(clean),
    })
    const nextContent = { ...contentRef.current, boards: nextBoards }
    contentRef.current = nextContent
    dispatch({ type: 'sync-library', assets: nextContent.assets, folders: nextContent.folders, boards: nextBoards })
    if (persistentLibrary) {
      const result = await window.desktop!.saveBoardScene({ id, elements: clean })
      if (!result.ok) setNotice(result.error.message)
    }
  }

  /* ========================================================================== *
   *  备份与恢复
   * ========================================================================== */

  async function backupLibrary() {
    if (!persistentLibrary) { setNotice('网页预览不支持备份，请在桌面应用中操作'); return }
    const result = await window.desktop!.backupLibrary()
    if (!result.ok) { setNotice(result.error.message); return }
    if (!result.value) return
    setNotice(`备份完成：${result.value.assetCount} 条素材记录、${result.value.fileCount} 个托管文件`)
  }

  async function restoreLibrary() {
    if (!persistentLibrary) { setNotice('网页预览不支持恢复，请在桌面应用中操作'); return }
    const result = await window.desktop!.restoreLibrary()
    if (!result.ok) { setNotice(result.error.message); return }
    if (!result.value) return
    syncLibrary(result.value)
    setWorkspace(w => {
      let next = w
      const validFolders = new Set(result.value!.folders.map(f => f.id))
      for (const pane of ['left', 'right'] as const) {
        const current = next.panes[pane].current
        if (current.module === 'library' && current.resourceId && !validFolders.has(current.resourceId)) {
          next = navigate(next, pane, 'library', null)
        }
      }
      return next
    })
    setNotice(`已校验并恢复素材库：${result.value.assets.length} 条记录`)
  }

  /* ========================================================================== *
   *  批量整理、回收站、待整理与拖放归类
   * ========================================================================== */

  function organizeSelected(pane: PaneId, change: { tag: string } | { folderId: string }) {
    const c = workspaceRef.current.panes[pane].current
    if (c.view === 'canvas' || c.view === 'boards') return
    const content = contentRef.current
    const ids = selectedVisibleIds(pane)
    if (!ids.length || ('folderId' in change && !content.folders.some(folder => folder.id === change.folderId))) return
    if ('tag' in change && !change.tag.trim()) return
    const message = `已${'tag' in change ? '添加标签' : '移到文件夹'} · ${ids.length} 项`
    if (persistentLibrary) {
      void persistBatch('tag' in change ? { ids, addTag: change.tag.trim() } : { ids, setFolderId: change.folderId }, message)
      return
    }
    const idSet = new Set(ids)
    const assets = content.assets.map(asset => !idSet.has(asset.id) ? asset : 'tag' in change
      ? { ...asset, tags: [...new Set([...asset.tags, change.tag.trim().normalize('NFC')])] }
      : { ...asset, folders: [change.folderId] })
    commit('library', { ...content, assets })
    setNotice(message)
  }

  function trashSelected(pane: PaneId) {
    const ids = selectedVisibleIds(pane)
    if (!ids.length) return
    patchPane(pane, { selected: [] })
    const message = `已移入回收站 · ${ids.length} 项`
    if (persistentLibrary) { void persistBatch({ ids, trash: true }, message); return }
    const now = new Date().toISOString(), idSet = new Set(ids)
    commit('library', { ...contentRef.current, assets: contentRef.current.assets.map(a => idSet.has(a.id) ? { ...a, trashedAt: now } : a) })
    setNotice(message)
  }

  function restoreSelected(pane: PaneId) {
    const ids = selectedVisibleIds(pane)
    if (!ids.length) return
    patchPane(pane, { selected: [] })
    const message = `已从回收站恢复 · ${ids.length} 项`
    if (persistentLibrary) { void persistBatch({ ids, restore: true }, message); return }
    const idSet = new Set(ids)
    commit('library', { ...contentRef.current, assets: contentRef.current.assets.map(a => idSet.has(a.id) ? { ...a, trashedAt: null } : a) })
    setNotice(message)
  }

  function purgeSelected(pane: PaneId) {
    const ids = selectedVisibleIds(pane)
    if (!ids.length) return
    patchPane(pane, { selected: [] })
    const message = `已彻底删除 · ${ids.length} 项（原路径文件未受影响）`
    if (persistentLibrary) { void persistBatch({ ids, purge: true }, message); return }
    const idSet = new Set(ids)
    commit('library', { ...contentRef.current, assets: contentRef.current.assets.filter(a => !idSet.has(a.id)) })
    setNotice(message)
  }

  function completeInbox(pane: PaneId) {
    const c = workspaceRef.current.panes[pane].current
    const ids = selectedVisibleIds(pane)
    if (!ids.length) return
    if (c.module === 'inbox') patchPane(pane, { selected: [] })
    const message = persistentLibrary ? `${ids.length} 项已移出待整理，库记录仍保留` : `演示：${ids.length} 项已移出待整理，库记录仍保留`
    if (persistentLibrary) { void persistBatch({ ids, inbox: false }, message); return }
    const idSet = new Set(ids)
    commit('library', { ...contentRef.current, assets: contentRef.current.assets.map(a => idSet.has(a.id) ? { ...a, inbox: false } : a) })
    setNotice(message)
  }

  function dropAssetsToContext(ids: string[], target: PaneContext, options?: { pane?: PaneId; at?: { x: number; y: number } }) {
    const content = contentRef.current
    const validIds = [...new Set(ids)].filter(id => content.assets.some(asset => asset.id === id))
    if (!validIds.length) return
    const idSet = new Set(validIds)
    if (target.module === 'workbench') {
      if (!target.resourceId) return
      addToBoard(options?.pane ?? workspaceRef.current.activePane, target.resourceId, validIds, options?.at)
      return
    }
    if (target.module === 'trash') {
      const message = `已移入回收站 · ${validIds.length} 项`
      if (persistentLibrary) { void persistBatch({ ids: validIds, trash: true }, message); return }
      const now = new Date().toISOString()
      commit('library', { ...content, assets: content.assets.map(asset => idSet.has(asset.id) ? { ...asset, trashedAt: now } : asset) })
      setNotice(message)
      return
    }
    if (target.module === 'inbox') {
      const message = `已加入「待整理」 · ${validIds.length} 项`
      if (persistentLibrary) { void persistBatch({ ids: validIds, inbox: true, restore: true }, message); return }
      commit('library', { ...content, assets: content.assets.map(asset => idSet.has(asset.id) ? { ...asset, inbox: true, trashedAt: null } : asset) })
      setNotice(message)
      return
    }
    if (target.resourceId) {
      const folder = content.folders.find(f => f.id === target.resourceId)
      if (!folder) return
      const message = `已添加到「${folder.name}」 · ${validIds.length} 项`
      if (persistentLibrary) { void persistBatch({ ids: validIds, addFolderId: folder.id }, message); return }
      const assets = content.assets.map(asset => idSet.has(asset.id) ? { ...asset, folders: [...new Set([...asset.folders, folder.id])] } : asset)
      commit('library', { ...content, assets })
      setNotice(message)
      return
    }
    if (target.query.startsWith('#')) {
      const tag = target.query.slice(1).trim().normalize('NFC')
      if (!tag) return
      const message = `已添加标签「${tag}」 · ${validIds.length} 项`
      if (persistentLibrary) { void persistBatch({ ids: validIds, addTag: tag }, message); return }
      const assets = content.assets.map(asset => idSet.has(asset.id) ? { ...asset, tags: [...new Set([...asset.tags, tag])] } : asset)
      commit('library', { ...content, assets })
      setNotice(message)
      return
    }
    if (target.purpose !== 'all') {
      const purpose = target.purpose
      const message = `已添加到「${PURPOSE_LABELS[purpose]}」 · ${validIds.length} 项`
      if (persistentLibrary) {
        void persistBatch(purpose === 'unclassified' ? { ids: validIds, clearPurposes: true } : { ids: validIds, addPurpose: purpose }, message)
        return
      }
      const assets = content.assets.map(asset => {
        if (!idSet.has(asset.id)) return asset
        const purposes = purpose === 'unclassified' ? [] : [...new Set([...asset.purposes, purpose])]
        return { ...asset, purposes }
      })
      commit('library', { ...content, assets })
      setNotice(message)
    }
  }

  return {
    importAssets, importDroppedFiles, importClipboard, importImageData, importEagleLibrary, startNativeDrag,
    updateAsset, createFolder, renameFolder, deleteFolder,
    createBoard, renameBoard, deleteBoard, saveBoardScene,
    backupLibrary, restoreLibrary, organizeSelected, trashSelected,
    restoreSelected, purgeSelected, completeInbox, dropAssetsToContext,
  }
}
