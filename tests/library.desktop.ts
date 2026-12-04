/**
 * [INPUT]: 已构建 Electron、真实临时图片样本与独立 WORKBENCH_TEST_PROFILE。
 * [OUTPUT]: 端到端验证阶段 2：本机导入、原件不改、网格/列表/大图预览、搜索/标签/用途/文件夹/待整理/回收站、重启持久化及备份恢复。
 * [POS]: 阶段 2 真桌面验收测试；不触碰个人素材库或原件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createHash } from 'node:crypto'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'

let app: ElectronApplication
let page: Page
let profile: string
let sampleDir: string
let backupDir: string

async function launch() {
  app = await _electron.launch({
    args: [resolve('out/main/index.js')],
    env: { ...process.env, WORKBENCH_TEST_PROFILE: profile },
  })
  page = await app.firstWindow()
  await expect(page.getByTestId('pane-left')).toBeVisible()
}

test.beforeEach(async () => {
  profile = await mkdtemp(join(tmpdir(), 'workbench-stage2-profile-'))
  sampleDir = await mkdtemp(join(tmpdir(), 'workbench-stage2-samples-'))
  backupDir = await mkdtemp(join(tmpdir(), 'workbench-stage2-backups-'))
  await cp(resolve('src/renderer/public/demo/arch.jpg'), join(sampleDir, 'arch-sample.jpg'))
  await cp(resolve('src/renderer/public/demo/forest.jpg'), join(sampleDir, 'forest-sample.jpg'))
  await launch()
})

test.afterEach(async () => {
  await app?.close()
  await rm(profile, { recursive: true, force: true })
  await rm(sampleDir, { recursive: true, force: true })
  await rm(backupDir, { recursive: true, force: true })
})

test('阶段 2 闭环：真实导入、原件不动、浏览/多选/预览、整理与重启持久化', async () => {
  const archPath = join(sampleDir, 'arch-sample.jpg')
  const forestPath = join(sampleDir, 'forest-sample.jpg')
  const archHashBefore = createHash('sha256').update(await readFile(archPath)).digest('hex')

  // 1. 切到全部素材并导入 2 张真实图片
  await page.getByTestId('nav-library').click()
  await expect(page.getByText('这里还没有图片')).toBeVisible()

  await app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: files })) as typeof dialog.showOpenDialog
  }, [archPath, forestPath])

  await page.getByRole('button', { name: '导入图片', exact: true }).first().click()
  const pane = page.getByTestId('pane-left')
  await expect(pane.locator('.asset-tile')).toHaveCount(2)

  // 原路径文件不被移动或改写
  expect(createHash('sha256').update(await readFile(archPath)).digest('hex')).toBe(archHashBefore)

  // 缩略图真实加载成功
  await expect.poll(() => pane.locator('.asset-image img').evaluateAll(nodes =>
    nodes.every(n => (n as HTMLImageElement).complete && (n as HTMLImageElement).naturalWidth > 0),
  )).toBe(true)

  // 2. 单击图片本体放大预览并左右切换
  await pane.getByRole('button', { name: '预览 arch-sample', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'arch-sample', exact: true })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog', { name: 'forest-sample', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // 3. 新建文件夹、详情重命名/用途、角标多选加标签/移文件夹/完成待整理、移入回收站
  await page.getByRole('button', { name: '新建文件夹', exact: true }).click()
  await page.getByRole('textbox', { name: '文件夹名称' }).fill('建筑参考')
  await page.getByRole('button', { name: '创建文件夹', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const nav = page.getByRole('complementary', { name: '主导航' })
  await expect(nav.getByRole('button', { name: '建筑参考 0', exact: true })).toBeVisible()

  // 重命名文件夹并新建再删除临时文件夹
  await nav.getByRole('button', { name: '文件夹操作 建筑参考', exact: true }).click({ force: true })
  await page.getByRole('menuitem', { name: '重命名文件夹', exact: true }).click()
  await page.getByRole('textbox', { name: '文件夹名称' }).fill('空间建筑')
  await page.getByRole('button', { name: '保存名称', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(nav.getByRole('button', { name: '空间建筑 0', exact: true })).toBeVisible()

  await page.getByRole('button', { name: '新建文件夹', exact: true }).click()
  await page.getByRole('textbox', { name: '文件夹名称' }).fill('待删目录')
  await page.getByRole('button', { name: '创建文件夹', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(nav.getByRole('button', { name: '待删目录 0', exact: true })).toBeVisible()
  await nav.getByRole('button', { name: '文件夹操作 待删目录', exact: true }).click({ force: true })
  await page.getByRole('menuitem', { name: '删除文件夹', exact: true }).click()
  await expect(nav.getByRole('button', { name: '待删目录 0', exact: true })).toHaveCount(0)

  const detailsBtn = pane.getByRole('button', { name: '查看 arch-sample 的详情', exact: true })
  await detailsBtn.focus()
  await detailsBtn.press('Enter')
  const inspector = page.getByRole('complementary', { name: '属性检查器' })
  await inspector.getByRole('textbox', { name: '素材名称' }).fill('建筑立面参考')
  await inspector.getByRole('textbox', { name: '素材名称' }).press('Enter')
  await inspector.getByRole('button', { name: '参考', exact: true }).click()
  await inspector.getByRole('button', { name: '关闭属性', exact: true }).click()

  const checkArch = pane.getByRole('button', { name: '选择 建筑立面参考', exact: true })
  await checkArch.focus()
  await checkArch.press('Space')
  await pane.getByRole('button', { name: '批量标签', exact: true }).click()
  await page.getByRole('textbox', { name: '标签名称' }).fill('极简')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await pane.getByRole('button', { name: '移到文件夹', exact: true }).click()
  await page.getByRole('menuitem', { name: '空间建筑', exact: true }).click()
  await expect(nav.getByRole('button', { name: '空间建筑 1', exact: true })).toBeVisible()

  // 待整理是标记，不是第二套库：完成整理后待整理减少，全部保留
  await page.getByTestId('nav-inbox').click()
  await expect(pane.locator('.asset-tile')).toHaveCount(2)
  const checkInbox = pane.getByRole('button', { name: '选择 建筑立面参考', exact: true })
  await checkInbox.focus()
  await checkInbox.press('Space')
  await pane.getByRole('button', { name: '完成整理', exact: true }).click()
  await expect(pane.locator('.asset-tile')).toHaveCount(1)

  // 将另一张移入回收站
  const checkForest = pane.getByRole('button', { name: '选择 forest-sample', exact: true })
  await checkForest.focus()
  await checkForest.press('Space')
  await pane.getByRole('button', { name: '移到回收站', exact: true }).click()
  await expect(nav.getByTestId('nav-trash')).toContainText('1')

  // 4. 关闭并重启应用，验证 SQLite + 托管目录数据全部保留
  await app.close()
  await launch()
  const nav2 = page.getByRole('complementary', { name: '主导航' })
  const pane2 = page.getByTestId('pane-left')
  await nav2.getByTestId('nav-library').click()
  await expect(pane2.locator('.asset-tile')).toHaveCount(1)
  await expect(pane2.getByRole('button', { name: '预览 建筑立面参考', exact: true })).toBeVisible()
  await expect(nav2.getByRole('button', { name: '空间建筑 1', exact: true })).toBeVisible()
  await expect(nav2.getByRole('button', { name: '极简 1', exact: true })).toBeVisible()
  await expect(nav2.getByRole('button', { name: '参考素材 1', exact: true })).toBeVisible()
  await expect(nav2.getByTestId('nav-trash')).toContainText('1')

  // 重启后图片依旧可读
  await expect.poll(() => pane2.locator('.asset-image img').evaluateAll(nodes =>
    nodes.every(n => (n as HTMLImageElement).complete && (n as HTMLImageElement).naturalWidth > 0),
  )).toBe(true)

  // 5. 备份 → 彻底删除回收站 → 从备份恢复
  await nav2.getByRole('button', { name: '工作空间设置', exact: true }).click()
  await app.evaluate(({ dialog }, target) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [target] })) as typeof dialog.showOpenDialog
  }, backupDir)
  await page.getByRole('button', { name: '创建备份', exact: true }).click()
  await expect(page.getByText(/备份完成：2 条素材记录/)).toBeVisible()
  await page.keyboard.press('Escape')

  await nav2.getByTestId('nav-trash').click()
  await expect(pane2.locator('.asset-tile')).toHaveCount(1)
  const checkTrash = pane2.getByRole('button', { name: '选择 forest-sample', exact: true })
  await checkTrash.focus()
  await checkTrash.press('Space')
  await pane2.getByRole('button', { name: '彻底删除', exact: true }).click()
  await expect(pane2.getByText('回收站为空')).toBeVisible()

  const { readdir } = await import('node:fs/promises')
  const [createdBackup] = await readdir(backupDir)
  const restoreSource = join(backupDir, createdBackup!)
  await nav2.getByRole('button', { name: '工作空间设置', exact: true }).click()
  await app.evaluate(({ dialog }, target) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [target] })) as typeof dialog.showOpenDialog
  }, restoreSource)
  await page.getByRole('button', { name: '从备份恢复', exact: true }).click()
  await expect(page.getByText(/已校验并恢复素材库：2 条记录/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(nav2.getByTestId('nav-trash')).toContainText('1')
  // 恢复后缩略图应按需重建并真实加载成功
  await nav2.getByTestId('nav-trash').click()
  await expect(pane2.locator('.asset-tile')).toHaveCount(1)
  await expect.poll(() => pane2.locator('.asset-image img').evaluateAll(nodes =>
    nodes.every(n => (n as HTMLImageElement).complete && (n as HTMLImageElement).naturalWidth > 0),
  )).toBe(true)

  // 6. 阶段 3 闭环：新建 Excalidraw 生产画板、插入真实素材引用、重命名并重启保留
  await page.getByRole('button', { name: '新建画板', exact: true }).click()
  await expect(pane2.getByTestId('canvas-left').locator('.excalidraw')).toBeVisible()
  await nav2.getByRole('button', { name: '画板操作 未命名画板 1', exact: true }).click({ force: true })
  await page.getByRole('menuitem', { name: '重命名画板', exact: true }).click()
  await page.getByRole('textbox', { name: '画板名称' }).fill('主页参考板')
  await page.getByRole('button', { name: '保存名称', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(nav2.getByRole('button', { name: '主页参考板', exact: true })).toBeVisible()

  await pane2.getByRole('button', { name: '插入', exact: true }).click()
  const insertDialog = page.getByRole('dialog')
  await insertDialog.getByRole('button', { name: '插入选择 建筑立面参考', exact: true }).click()
  await insertDialog.getByRole('button', { name: '加入画板', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(pane2.getByText('1 项引用')).toBeVisible()

  await app.close()
  await launch()
  const nav3 = page.getByRole('complementary', { name: '主导航' })
  const pane3 = page.getByTestId('pane-left')
  await expect(nav3.getByRole('button', { name: '主页参考板', exact: true })).toBeVisible()
  await nav3.getByRole('button', { name: '主页参考板', exact: true }).click()
  await expect(pane3.getByTestId('canvas-left').locator('.excalidraw')).toBeVisible()
  await expect(pane3.getByText('1 项引用')).toBeVisible()
})

test('阶段 4 闭环：Eagle 无损迁库、系统剪贴板粘贴入库与原生外拖出口', async () => {
  const { mkdir } = await import('node:fs/promises')
  const eagleDir = join(sampleDir, 'demo.library')
  await mkdir(join(eagleDir, 'images', 'e1.info'), { recursive: true })
  await mkdir(join(eagleDir, 'images', 'e2.info'), { recursive: true })
  await writeFile(join(eagleDir, 'metadata.json'), JSON.stringify({
    folders: [{ id: 'ef1', name: 'Eagle 参考', children: [] }],
  }))
  const archPath = join(eagleDir, 'images', 'e1.info', '建筑立面.jpg')
  await cp(resolve('src/renderer/public/demo/arch.jpg'), archPath)
  await writeFile(join(eagleDir, 'images', 'e1.info', '建筑立面_thumbnail.jpg'), await readFile(archPath))
  await writeFile(join(eagleDir, 'images', 'e1.info', 'metadata.json'), JSON.stringify({
    id: 'e1', name: '建筑立面', ext: 'jpg', tags: ['建筑'], folders: ['ef1'],
  }))
  await cp(resolve('src/renderer/public/demo/forest.jpg'), join(eagleDir, 'images', 'e2.info', '林间光影.jpg'))
  await writeFile(join(eagleDir, 'images', 'e2.info', 'metadata.json'), JSON.stringify({
    id: 'e2', name: '林间光影', ext: 'jpg', tags: ['自然'], folders: [], isDeleted: false,
  }))
  const eagleHashBefore = createHash('sha256').update(await readFile(archPath)).digest('hex')

  await page.getByTestId('nav-library').click()
  await app.evaluate(({ dialog }, target) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [target] })) as typeof dialog.showOpenDialog
  }, eagleDir)
  await page.getByRole('button', { name: '窗格更多操作', exact: true }).click()
  await page.getByRole('menuitem', { name: '从 Eagle 迁库…', exact: true }).click()
  await expect(page.getByText(/Eagle 迁库完成：导入 2 项/)).toBeVisible()
  expect(createHash('sha256').update(await readFile(archPath)).digest('hex')).toBe(eagleHashBefore)

  const pane = page.getByTestId('pane-left')
  const nav = page.getByRole('complementary', { name: '主导航' })
  await expect(pane.locator('.asset-tile')).toHaveCount(2)
  await expect(nav.getByRole('button', { name: 'Eagle 参考 1', exact: true })).toBeVisible()
  await expect(nav.getByRole('button', { name: '建筑 1', exact: true })).toBeVisible()

  // 验证选中后出现「拖出到设计软件」入口
  const checkBtn = pane.getByRole('button', { name: '选择 建筑立面', exact: true })
  await checkBtn.focus()
  await checkBtn.press('Space')
  await expect(pane.getByRole('button', { name: '拖出到设计软件', exact: true })).toBeVisible()
  await pane.getByRole('button', { name: '取消选择', exact: true }).click()

  // 写入真实图片到系统剪贴板并验证粘贴入库（使用未导入过的新图避免 SHA-256 去重）
  const sampleBase64 = (await readFile(resolve('src/renderer/public/demo/canyon.jpg'))).toString('base64')
  await app.evaluate(async ({ clipboard, ClipboardItem }, base64) => {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
    await clipboard.write([new ClipboardItem({ 'image/jpeg': new Blob([bytes], { type: 'image/jpeg' }) })])
  }, sampleBase64)
  await pane.click()
  await page.evaluate(() => {
    const dt = new DataTransfer()
    document.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }))
  })
  await expect(page.getByText(/已从剪贴板导入 1 张图片/)).toBeVisible()
  await expect(pane.locator('.asset-tile')).toHaveCount(3)
})

test('阶段 5A 闭环：高级筛选栏与虚拟化网格/列表视图交互', async () => {
  const archPath = join(sampleDir, 'arch-sample.jpg')
  const forestPath = join(sampleDir, 'forest-sample.jpg')

  await page.getByTestId('nav-library').click()
  await app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: files })) as typeof dialog.showOpenDialog
  }, [archPath, forestPath])

  await page.getByRole('button', { name: '导入图片', exact: true }).first().click()
  const pane = page.getByTestId('pane-left')
  await expect(pane.locator('.asset-tile')).toHaveCount(2)

  // 给第一张图加标签，验证「无标签」过滤与「重置筛选」
  const checkArch = pane.getByRole('button', { name: '选择 arch-sample', exact: true })
  await checkArch.focus()
  await checkArch.press('Space')
  await pane.getByRole('button', { name: '批量标签', exact: true }).click()
  await page.getByRole('textbox', { name: '标签名称' }).fill('测试标签')
  await page.keyboard.press('Enter')
  await pane.getByRole('button', { name: '取消选择', exact: true }).click()

  await pane.getByRole('button', { name: '高级筛选', exact: true }).click()
  const filterBar = pane.getByTestId('asset-filter-bar-left')
  await expect(filterBar).toBeVisible()

  await filterBar.getByRole('button', { name: '比例筛选：全部比例', exact: true }).click()
  await page.getByRole('menuitem', { name: '横图', exact: true }).click()
  await expect(pane.locator('.asset-tile')).toHaveCount(2)

  await filterBar.getByRole('button', { name: '无标签', exact: true }).click()
  await expect(pane.locator('.asset-tile')).toHaveCount(1)
  await expect(pane.getByRole('button', { name: '预览 forest-sample', exact: true })).toBeVisible()

  await filterBar.getByRole('button', { name: '重置筛选', exact: true }).click()
  await expect(pane.locator('.asset-tile')).toHaveCount(2)

  // 切换到虚拟化列表视图并验证选择交互
  await pane.getByRole('tab', { name: '列表', exact: true }).click()
  await expect(pane.locator('[data-asset-item]')).toHaveCount(2)
  const checkList = pane.getByRole('button', { name: '选择 forest-sample', exact: true })
  await checkList.focus()
  await checkList.press('Space')
  await expect(pane.getByRole('toolbar', { name: '批量整理' })).toContainText('已选 1 项')
})
