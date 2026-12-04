/**
 * [INPUT]: AssetStore、node:fs 临时目录与真实 PNG/JPEG 样本。
 * [OUTPUT]: 验证只复制托管、原件不动、SQLite 持久化、文件夹/标签/用途/待整理/回收、高版本保护及备份恢复校验。
 * [POS]: 阶段 2 存储层核心回归测试；不触碰个人素材库。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AssetStore, collectImagePaths } from '../src/main/asset-store'
import { ImportJobManager } from '../src/main/import-queue'
import type { ImportJobProgress } from '../src/shared/contracts'

// 2x3 valid minimal PNG buffer
const SAMPLE_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000020000000308020000005c72a866' +
  '0000001449444154789c63f8cfc0f09f8181810900050101ff000c003f030201' +
  '0000000049454e44ae426082',
  'hex',
)
// Minimal JPEG header with SOF0 (width=640, height=480)
const SAMPLE_JPG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffc000110801e0028003012200021101031101ffd9', 'hex')

const sha = (buf: Buffer) => createHash('sha256').update(buf).digest('hex')

let root: string
let sourceDir: string
let libraryDir: string
let backupParent: string
let store: AssetStore

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'workbench-asset-store-'))
  sourceDir = join(root, 'source')
  libraryDir = join(root, 'library')
  backupParent = join(root, 'backups')
  const { mkdir } = await import('node:fs/promises')
  await mkdir(sourceDir, { recursive: true })
  await mkdir(backupParent, { recursive: true })
  store = new AssetStore(libraryDir, {
    thumbnail: () => Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex'),
  })
  const init = await store.init()
  expect(init.ok).toBe(true)
})

afterEach(async () => {
  store?.close()
  await rm(root, { recursive: true, force: true })
})

describe('AssetStore SQLite + 受管复制托管', () => {
  it('导入真实图片时只复制托管，原路径文件保持不变，支持 hash 去重但不合并记录', async () => {
    const pngPath = join(sourceDir, 'facade.png')
    const jpgPath = join(sourceDir, 'poster.jpg')
    const txtPath = join(sourceDir, 'note.txt')
    const linkPath = join(sourceDir, 'link.png')
    await writeFile(pngPath, SAMPLE_PNG)
    await writeFile(jpgPath, SAMPLE_JPG)
    await writeFile(txtPath, 'not an image')
    await symlink(pngPath, linkPath)

    const beforeStat = await lstat(pngPath)
    const beforeHash = sha(await readFile(pngPath))

    const first = await store.importFiles([pngPath, jpgPath, txtPath, linkPath])
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.value.imported).toHaveLength(2)
    expect(first.value.skipped).toBe(2)

    const pngAsset = first.value.imported.find(a => a.name === 'facade')!
    const jpgAsset = first.value.imported.find(a => a.name === 'poster')!
    expect(pngAsset.width).toBe(2)
    expect(pngAsset.height).toBe(3)
    expect(pngAsset.format).toBe('PNG')
    expect(pngAsset.inbox).toBe(true)
    expect(pngAsset.purposes).toEqual([])
    expect(pngAsset.image).toMatch(/^workbench:\/\/media\/objects\/[0-9a-f]{2}\/[0-9a-f]{64}\.png$/)
    expect(pngAsset.thumbnail).toMatch(/^workbench:\/\/media\/thumbs\/[0-9a-f]{2}\/[0-9a-f]{64}\.jpg$/)
    expect(jpgAsset.width).toBe(640)
    expect(jpgAsset.height).toBe(480)

    // 原路径文件完好无损
    const afterStat = await lstat(pngPath)
    expect(afterStat.ino).toBe(beforeStat.ino)
    expect(sha(await readFile(pngPath))).toBe(beforeHash)

    // 重复导入同一文件：生成独立 Asset 记录，共享底层 blob
    const duplicate = await store.importFiles([pngPath])
    expect(duplicate.ok).toBe(true)
    if (!duplicate.ok) return
    expect(duplicate.value.imported).toHaveLength(1)
    expect(duplicate.value.imported[0]!.id).not.toBe(pngAsset.id)
    expect(duplicate.value.imported[0]!.image).toBe(pngAsset.image)
    expect(duplicate.value.library.assets).toHaveLength(3)
  })

  it('重命名、用途集合、文件夹、标签、待整理与回收站在关闭重开后完整保留', async () => {
    const pngPath = join(sourceDir, 'grid.png')
    const jpgPath = join(sourceDir, 'hero.jpg')
    await writeFile(pngPath, SAMPLE_PNG)
    await writeFile(jpgPath, SAMPLE_JPG)
    const imported = await store.importFiles([pngPath, jpgPath])
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    const [a1, a2] = imported.value.imported

    const createdFolder = store.createFolder('品牌参考')
    expect(createdFolder.ok).toBe(true)
    if (!createdFolder.ok) return
    const folderId = createdFolder.value.folders[0]!.id

    expect(store.updateAsset({ id: a1!.id, name: '新名称', purposes: ['reference', 'usable'], inbox: false }).ok).toBe(true)
    expect((await store.batchAssets({ ids: [a1!.id], addTag: '极简', setFolderId: folderId })).ok).toBe(true)
    expect((await store.batchAssets({ ids: [a2!.id], trash: true })).ok).toBe(true)

    // 关闭并重新打开同一个库目录
    store.close()
    store = new AssetStore(libraryDir)
    const reopened = await store.init()
    expect(reopened.ok).toBe(true)
    if (!reopened.ok) return

    expect(reopened.value.folders.map(f => f.name)).toEqual(['品牌参考'])
    const reloaded1 = reopened.value.assets.find(a => a.id === a1!.id)!
    const reloaded2 = reopened.value.assets.find(a => a.id === a2!.id)!
    expect(reloaded1.name).toBe('新名称')
    expect(reloaded1.purposes).toEqual(['reference', 'usable'])
    expect(reloaded1.inbox).toBe(false)
    expect(reloaded1.tags).toEqual(['极简'])
    expect(reloaded1.folders).toEqual([folderId])
    expect(reloaded1.trashedAt).toBeNull()
    expect(reloaded2.trashedAt).not.toBeNull()

    // 恢复与彻底删除
    expect((await store.batchAssets({ ids: [a2!.id], restore: true })).ok).toBe(true)
    expect(store.readSnapshot().assets.find(a => a.id === a2!.id)!.trashedAt).toBeNull()
    expect((await store.batchAssets({ ids: [a2!.id], purge: true })).ok).toBe(true)
    expect(store.readSnapshot().assets).toHaveLength(1)
  })

  it('高版本数据库被拒绝打开且不被覆盖', async () => {
    store.close()
    const db = new DatabaseSync(join(libraryDir, 'library.sqlite'))
    db.exec('PRAGMA user_version = 99;')
    db.close()

    store = new AssetStore(libraryDir)
    const reopened = await store.init()
    expect(reopened.ok).toBe(false)
    if (!reopened.ok) expect(reopened.error.code).toBe('UNSUPPORTED_VERSION')
  })

  it('一致时点备份与校验恢复可用，损坏备份不会覆盖现役库', async () => {
    const pngPath = join(sourceDir, 'keep.png')
    await writeFile(pngPath, SAMPLE_PNG)
    const imported = await store.importFiles([pngPath])
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    const assetId = imported.value.imported[0]!.id
    expect(store.createFolder('配色').ok).toBe(true)

    const backup = await store.createBackup(backupParent)
    expect(backup.ok).toBe(true)
    if (!backup.ok) return
    expect(backup.value.assetCount).toBe(1)
    expect(backup.value.fileCount).toBe(1)

    // 篡改备份中的数据库：恢复必须拒绝且保留现役库
    const tamperedDir = join(backupParent, 'tampered')
    const { cp } = await import('node:fs/promises')
    await cp(backup.value.backupPath, tamperedDir, { recursive: true })
    await writeFile(join(tamperedDir, 'library.sqlite'), 'corrupted-bytes')
    const badRestore = await store.restoreBackup(tamperedDir)
    expect(badRestore.ok).toBe(false)
    expect(store.readSnapshot().assets).toHaveLength(1)

    // 彻底删除现役库素材，然后从完好备份恢复
    expect((await store.batchAssets({ ids: [assetId], purge: true })).ok).toBe(true)
    expect(store.readSnapshot().assets).toHaveLength(0)

    const restored = await store.restoreBackup(backup.value.backupPath)
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    expect(restored.value.assets).toHaveLength(1)
    expect(restored.value.assets[0]!.id).toBe(assetId)
    expect(restored.value.folders.map(f => f.name)).toEqual(['配色'])

    // 恢复后缩略图目录初始为空，ensureMediaFile 应按需重建缩略图而非 404
    const thumbRel = restored.value.assets[0]!.thumbnail.replace('workbench://media/', '')
    expect(await store.resolveMediaFile(thumbRel)).toBeNull()
    const regenerated = await store.ensureMediaFile(thumbRel)
    expect(regenerated).not.toBeNull()
    expect(await store.resolveMediaFile(thumbRel)).toBe(regenerated)
  })

  it('阶段 3 生产画板支持 SQLite 持久化、引用计数、重命名/删除与备份恢复', async () => {
    const pngPath = join(sourceDir, 'ref.png')
    await writeFile(pngPath, SAMPLE_PNG)
    const imported = await store.importFiles([pngPath])
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    const assetId = imported.value.imported[0]!.id

    const created = store.createBoard({ name: '视觉探索板' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const boardId = created.value.board.id

    const saved = store.saveBoardScene({
      id: boardId,
      elements: [
        { id: 'item-1', type: 'image', fileId: assetId, customData: { assetId }, x: 10, y: 20, width: 200, height: 150, isDeleted: false },
        { id: 'item-2', type: 'text', text: '留白与节奏', x: 240, y: 30, width: 180, height: 40, isDeleted: false },
      ],
    })
    expect(saved.ok).toBe(true)
    expect(store.renameBoard({ id: boardId, name: '主页视觉板' }).ok).toBe(true)

    // 备份包含画板
    const backup = await store.createBackup(backupParent)
    expect(backup.ok).toBe(true)
    if (!backup.ok) return

    // 重开数据库后画板与场景完整保留
    store.close()
    store = new AssetStore(libraryDir)
    const reopened = await store.init()
    expect(reopened.ok).toBe(true)
    if (!reopened.ok) return
    expect(reopened.value.boards).toHaveLength(1)
    expect(reopened.value.boards[0]!.name).toBe('主页视觉板')
    expect(reopened.value.boards[0]!.elements).toHaveLength(2)

    // 删除画板不影响原素材
    expect(store.deleteBoard(boardId).ok).toBe(true)
    expect(store.readSnapshot().boards).toHaveLength(0)
    expect(store.readSnapshot().assets).toHaveLength(1)

    // 从备份恢复可还原画板
    const restored = await store.restoreBackup(backup.value.backupPath)
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    expect(restored.value.boards).toHaveLength(1)
    expect(restored.value.boards[0]!.name).toBe('主页视觉板')
    expect(restored.value.boards[0]!.elements).toHaveLength(2)
  })

  it('白板粘贴图片可通过 importImageData 同步托管入库并生成缩略图', async () => {
    const dataUrl = `data:image/png;base64,${SAMPLE_PNG.toString('base64')}`
    const result = await store.importImageData({ dataUrl, name: '剪贴板截图', source: '白板粘贴导入', inbox: true })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.asset.name).toBe('剪贴板截图')
    expect(result.value.asset.width).toBe(2)
    expect(result.value.asset.height).toBe(3)
    expect(result.value.asset.inbox).toBe(true)
    expect(result.value.asset.source).toBe('白板粘贴导入')
    expect(result.value.library.assets).toHaveLength(1)
  })

  it('collectImagePaths 递归收集受支持图片，忽略非图片与符号链接', async () => {
    const dropRoot = await mkdtemp(join(tmpdir(), 'workbench-drop-'))
    const subDir = join(dropRoot, 'nested')
    await mkdir(subDir)
    const pngPath = join(dropRoot, 'a.png')
    const jpgPath = join(subDir, 'b.jpg')
    const txtPath = join(subDir, 'note.txt')
    const linkPath = join(dropRoot, 'link.png')
    await writeFile(pngPath, SAMPLE_PNG)
    await writeFile(jpgPath, SAMPLE_JPG)
    await writeFile(txtPath, 'ignore me')
    await symlink(pngPath, linkPath)

    try {
      const collected = await collectImagePaths([dropRoot, linkPath])
      expect(collected.files.sort()).toEqual([pngPath, jpgPath].sort())
      expect(collected.skipped).toBe(3)
    } finally {
      await rm(dropRoot, { recursive: true, force: true })
    }
  })

  it('prepareNativeDrag 在 staging 目录生成安全可读文件名副本且不改动原件', async () => {
    const srcPath = join(sourceDir, 'arch.png')
    await writeFile(srcPath, SAMPLE_PNG)
    const imported = await store.importFiles([srcPath])
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    const asset = imported.value.imported[0]!
    expect(store.updateAsset({ id: asset.id, name: '建筑/立面:01?' }).ok).toBe(true)

    const stagingRoot = await mkdtemp(join(tmpdir(), 'workbench-drag-staging-'))
    try {
      const prepared = store.prepareNativeDrag([asset.id, asset.id], stagingRoot)
      expect(prepared).not.toBeNull()
      expect(prepared!.files).toHaveLength(1)
      expect(prepared!.files[0]).toMatch(/建筑_立面_01_\.png$/)
      expect(await readFile(prepared!.files[0]!)).toEqual(SAMPLE_PNG)
    } finally {
      await rm(stagingRoot, { recursive: true, force: true })
    }
  })

  it('importEagleLibrary 只读迁库：保留嵌套文件夹/标签、忽略缩略图与已删项并支持 SHA-256 去重', async () => {
    const eagleDir = await mkdtemp(join(tmpdir(), 'workbench-eagle-lib-'))
    try {
      await mkdir(join(eagleDir, 'images', 'item1.info'), { recursive: true })
      await mkdir(join(eagleDir, 'images', 'item2.info'), { recursive: true })
      await mkdir(join(eagleDir, 'images', 'deleted.info'), { recursive: true })

      await writeFile(join(eagleDir, 'metadata.json'), JSON.stringify({
        folders: [
          {
            id: 'ef-root',
            name: '视觉参考',
            children: [{ id: 'ef-sub', name: '极简建筑', children: [] }],
          },
        ],
      }))

      const img1Path = join(eagleDir, 'images', 'item1.info', '立面.png')
      await writeFile(img1Path, SAMPLE_PNG)
      await writeFile(join(eagleDir, 'images', 'item1.info', '立面_thumbnail.png'), SAMPLE_PNG)
      await writeFile(join(eagleDir, 'images', 'item1.info', 'metadata.json'), JSON.stringify({
        id: 'item1',
        name: '立面',
        ext: 'png',
        url: 'https://example.com/arch',
        tags: ['极简', '光影'],
        folders: ['ef-sub'],
        isDeleted: false,
      }))

      const img2Path = join(eagleDir, 'images', 'item2.info', '空间.jpg')
      await writeFile(img2Path, SAMPLE_JPG)
      await writeFile(join(eagleDir, 'images', 'item2.info', 'metadata.json'), JSON.stringify({
        id: 'item2',
        name: '空间',
        ext: 'jpg',
        tags: ['光影'],
        folders: ['ef-root'],
      }))

      await writeFile(join(eagleDir, 'images', 'deleted.info', '废片.png'), SAMPLE_PNG)
      await writeFile(join(eagleDir, 'images', 'deleted.info', 'metadata.json'), JSON.stringify({
        id: 'deleted',
        name: '废片',
        ext: 'png',
        isDeleted: true,
      }))

      const hashBefore = sha(await readFile(img1Path))
      const res1 = await store.importEagleLibrary(eagleDir)
      expect(res1.ok).toBe(true)
      if (!res1.ok) return
      expect(res1.value.imported).toBe(2)
      expect(res1.value.deduplicated).toBe(0)
      expect(res1.value.skipped).toBe(1)
      expect(res1.value.foldersCreated).toBe(2)
      expect(res1.value.library.folders.map(f => f.name)).toEqual(['视觉参考', '视觉参考 / 极简建筑'])
      const item1 = res1.value.library.assets.find(a => a.name === '立面')!
      expect(item1.tags).toEqual(['光影', '极简'])
      expect(item1.source).toBe('Eagle 迁库 · example.com')
      expect(item1.inbox).toBe(false)
      expect(sha(await readFile(img1Path))).toBe(hashBefore)

      // 二次迁库：同 SHA-256 应自动去重，不生成重复资产
      const res2 = await store.importEagleLibrary(eagleDir)
      expect(res2.ok).toBe(true)
      if (!res2.ok) return
      expect(res2.value.imported).toBe(0)
      expect(res2.value.deduplicated).toBe(2)
      expect(res2.value.foldersCreated).toBe(0)
      expect(res2.value.library.assets).toHaveLength(2)

      // 迁库进度回调与中途取消：已导入项保留，返回 cancelled: true
      const controller = new AbortController()
      const events: number[] = []
      const res3 = await store.importEagleLibrary(eagleDir, {
        signal: controller.signal,
        onProgress: update => {
          events.push(update.processed)
          if (update.processed >= 1) controller.abort()
        },
      })
      expect(res3.ok).toBe(true)
      if (!res3.ok) return
      expect(res3.value.cancelled).toBe(true)
      expect(events).toContain(1)
    } finally {
      await rm(eagleDir, { recursive: true, force: true })
    }
  })

  it('importFiles 上报进度并支持 AbortSignal 中途取消且保留已完成项', async () => {
    const p1 = join(sourceDir, 'one.png')
    const p2 = join(sourceDir, 'two.png')
    const p3 = join(sourceDir, 'three.png')
    await writeFile(p1, SAMPLE_PNG)
    await writeFile(p2, SAMPLE_PNG)
    await writeFile(p3, SAMPLE_PNG)

    const controller = new AbortController()
    const seen: number[] = []
    const res = await store.importFiles([p1, p2, p3], {}, {
      signal: controller.signal,
      onProgress: update => {
        seen.push(update.processed)
        if (update.processed === 1) controller.abort()
      },
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.cancelled).toBe(true)
    expect(res.value.imported).toHaveLength(1)
    expect(seen).toEqual([0, 1])
    expect(store.readSnapshot().assets).toHaveLength(1)
  })

  it('ImportJobManager 按 FIFO 串行调度并支持取消排队中任务', async () => {
    const events: ImportJobProgress[] = []
    const queue = new ImportJobManager(progress => events.push(progress))

    let releaseFirst!: () => void
    const firstGate = new Promise<void>(resolve => { releaseFirst = resolve })

    const p1 = queue.enqueue('import-files', '任务 1', async ({ report }) => {
      report({ phase: 'running', total: 2, processed: 1, currentItem: 'a.png' })
      await firstGate
      report({ phase: 'running', total: 2, processed: 2, currentItem: 'b.png' })
      return 'done-1'
    })

    const p2 = queue.enqueue('import-drop', '任务 2', async () => 'done-2', () => 'cancelled-2')
    const queuedEvent = events.find(e => e.label === '任务 2' && e.phase === 'queued')
    expect(queuedEvent).toBeDefined()

    expect(queue.cancel(queuedEvent!.jobId)).toBe(true)
    releaseFirst()

    expect(await p1).toBe('done-1')
    expect(await p2).toBe('cancelled-2')
    expect(events.some(e => e.jobId === queuedEvent!.jobId && e.phase === 'cancelled')).toBe(true)
    expect(events.some(e => e.label === '任务 1' && e.phase === 'completed')).toBe(true)
  })
})
