/**
 * [INPUT]: 已构建 Electron、Playwright 与临时 profile。
 * [OUTPUT]: 真桌面 IPC/沙箱/安全、工作空间持久化与故障保护、Base UI 键盘/菜单、设计系统、Arc 分屏拖放、单行工具栏与侧栏收起回归。
 * [POS]: macOS 原生 Electron 桌面骨架集成测试（素材库闭环见 library.desktop.ts）。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { test, expect, _electron, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

let app: ElectronApplication, page: Page, profile: string
async function launch() {
  app = await _electron.launch({ args: [resolve('out/main/index.js')], env: { ...process.env, WORKBENCH_TEST_PROFILE: profile } })
  page = await app.firstWindow()
  await expect(page.getByTestId('pane-left')).toBeVisible()
}
test.beforeEach(async () => { profile = await mkdtemp(join(tmpdir(), 'workbench-desktop-')); await launch() })
test.afterEach(async () => { await app?.close(); await rm(profile, { recursive: true, force: true }) })

async function revealSearch(pane: import('@playwright/test').Locator) {
  const field = pane.getByRole('textbox', { name: '搜索当前集合', exact: true })
  if (!await field.isVisible()) {
    await pane.getByRole('button', { name: '搜索当前集合', exact: true }).click()
    await expect(field).toBeVisible()
  }
  return field
}
async function mergePanes() {
  await page.locator('.pane.is-focused').getByRole('button', { name: '窗格更多操作', exact: true }).click()
  await page.getByRole('menuitem', { name: '合并窗格', exact: true }).click()
}
async function saved() { await expect(page.getByText('工作空间已保存', { exact: true })).toBeVisible() }

test('真实 IPC、操作系统沙箱、非法载荷和来源/路径拒绝', async () => {
  const health = await page.evaluate(async () => ({
    result: await window.desktop!.health(),
    require: typeof (window as unknown as { require?: unknown }).require,
    process: typeof (window as unknown as { process?: unknown }).process,
    keys: Object.keys(window.desktop!),
  }))
  expect(health.result.ok).toBe(true)
  if (health.result.ok) {
    expect(health.result.value.platform).toBe('darwin')
    expect(health.result.value.arch).toBe('arm64')
    expect(health.result.value.sandbox).toBe(true)
  }
  expect(health.require).toBe('undefined')
  expect(health.process).toBe('undefined')
  expect(health.keys.sort()).toEqual([
    'backupLibrary', 'batchAssets', 'cancelJob', 'createBoard', 'createFolder',
    'deleteBoard', 'deleteFolder', 'health', 'importAssets',
    'importClipboard', 'importDroppedFiles', 'importEagleLibrary',
    'importImageData', 'onJobProgress', 'readLibrary', 'readWorkspace', 'renameBoard',
    'renameFolder', 'restoreLibrary', 'saveBoardScene', 'saveWorkspace',
    'startAssetDrag', 'updateAsset',
  ])
  const invalid = await page.evaluate(async () => window.desktop!.saveWorkspace({ path: '/etc/passwd' } as never))
  expect(invalid.ok).toBe(false)
  if (!invalid.ok) expect(invalid.error.code).toBe('INVALID_ARGUMENT')
  const forbidden = await app.evaluate(async ({ ipcMain, BrowserWindow }) => {
    const trusted = BrowserWindow.getAllWindows()[0]!.webContents
    const invoke = (ipcMain as unknown as { _invokeHandlers: Map<string, (event: unknown) => Promise<unknown>> })._invokeHandlers.get('workbench:health')!
    const alien = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
    try { return [await invoke({ sender: alien.webContents, senderFrame: alien.webContents.mainFrame }), await invoke({ sender: trusted, senderFrame: null })] }
    finally { alien.destroy() }
  })
  expect(forbidden).toEqual([expect.objectContaining({ ok: false, error: expect.objectContaining({ code: 'FORBIDDEN' }) }), expect.objectContaining({ ok: false })])
  const policies = await page.evaluate(async () => {
    const statuses = await Promise.all(['workbench://app/missing.jpg', 'workbench://app/%2e%2e/secret', 'workbench://media/../secret.jpg'].map(async url => {
      try { return (await fetch(url)).status } catch { return 0 }
    }))
    const old = location.href; window.open('https://example.com'); return { statuses, old, url: location.href }
  })
  expect(policies.statuses.every(s => s === 403 || s === 0)).toBe(true)
  expect(policies.old).toBe(policies.url)
  expect(await app.windows()).toHaveLength(1)
})

test('主题与工作空间设置重启恢复；写失败明确提示且重试可恢复', async () => {
  await page.getByTestId('nav-library').click()
  const lightColor = await page.getByTestId('nav-library').evaluate(node => getComputedStyle(node).color)
  await page.getByRole('textbox', { name: '搜索当前集合' }).fill('建筑')
  await page.getByRole('button', { name: '切换深色', exact: true }).click()
  await saved()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
  await expect.poll(() => page.getByTestId('nav-library').evaluate(node => getComputedStyle(node).color)).not.toBe(lightColor)
  await app.close(); await launch()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('textbox', { name: '搜索当前集合' })).toHaveValue('建筑')
  await saved()
  await rm(join(profile, 'workspace-v1.json'))
  await mkdir(join(profile, 'workspace-v1.json'))
  await page.getByRole('button', { name: '切换浅色', exact: true }).click()
  await expect(page.getByText('工作空间保存失败', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('已阻止写入')
  await rm(join(profile, 'workspace-v1.json'), { recursive: true })
  await page.getByRole('button', { name: '重试保存', exact: true }).click()
  await saved()
  expect(JSON.parse(await readFile(join(profile, 'workspace-v1.json'), 'utf8')).theme).toBe('light')
})

test('损坏设置启动失败且原文保留；临时浏览不覆盖', async () => {
  await app.close()
  await writeFile(join(profile, 'workspace-v1.json'), '{broken')
  app = await _electron.launch({ args: [resolve('out/main/index.js')], env: { ...process.env, WORKBENCH_TEST_PROFILE: profile } })
  page = await app.firstWindow()
  await expect(page.getByRole('heading', { name: '暂时无法打开工作空间' })).toBeVisible()
  await page.getByRole('button', { name: '临时浏览，不写入设置' }).click()
  await expect(page.getByTestId('pane-left')).toBeVisible()
  await page.getByRole('button', { name: '切换深色', exact: true }).click()
  expect(await readFile(join(profile, 'workspace-v1.json'), 'utf8')).toBe('{broken')
})

test('设计系统目录、搜索、代码/API、双主题与窄窗阅读', async () => {
  await page.getByRole('button', { name: '设计系统', exact: true }).click()
  const browser = page.getByTestId('design-system-browser')
  await expect(browser.getByRole('heading', { name: '组件总览', exact: true })).toBeVisible()
  await expect(browser.getByRole('button', { name: /^查看 .+ 文档$/ })).toHaveCount(14)
  const search = browser.getByRole('textbox', { name: '搜索设计系统' })
  await search.fill('按钮')
  await expect(browser.getByRole('button', { name: '查看 Button 文档', exact: true })).toBeVisible()
  await expect(browser.getByRole('button', { name: /^查看 .+ 文档$/ })).toHaveCount(1)
  await search.fill('没有这样的组件')
  await expect(browser.getByText('没有匹配的组件', { exact: true })).toBeVisible()
  await browser.getByRole('button', { name: '清除设计系统搜索', exact: true }).click()
  await browser.getByRole('button', { name: '查看 Button 文档', exact: true }).click()
  await expect(browser.getByRole('heading', { name: 'Button', exact: true })).toBeVisible()
  await expect(browser.getByRole('table')).toContainText('disabled')
  await browser.getByRole('tab', { name: '代码', exact: true }).click()
  await expect(browser.locator('.ds-frame-code')).toContainText('variant="outline"')
  const navigation = browser.getByRole('complementary', { name: '设计系统目录' })
  await navigation.getByRole('button', { name: 'Colors 颜色', exact: true }).click()
  await expect(navigation.getByRole('button', { name: 'Colors 颜色', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(browser.locator('[data-mode="dark"] .ds-color-token').first()).toContainText('bg-kumo-canvas')
  await expect(browser.locator('[data-mode="dark"] .ds-color-token').first()).toContainText('--color-kumo-canvas')
  await navigation.getByRole('button', { name: '组件总览 8', exact: true }).click()
  await browser.getByRole('button', { name: '设计系统切换深色', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(780, 650))
  await expect.poll(() => browser.getByTestId('design-system-content').evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Base UI 菜单键盘、页签漫游、提示与弹窗焦点返回', async () => {
  await page.getByTestId('nav-library').click()
  const grid = page.getByRole('tab', { name: '网格', exact: true })
  await grid.focus(); await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: '列表', exact: true })).toHaveAttribute('aria-selected', 'true')
  const filter = page.getByRole('button', { name: '全部用途', exact: true })
  await filter.focus(); await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('menuitem', { name: '全部用途', exact: true })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: '参考', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '参考', exact: true })).toBeFocused()
  const more = page.getByRole('button', { name: '窗格更多操作', exact: true })
  await more.focus(); await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: '从 Eagle 迁库…', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: '打包 / 签名公证：阶段 5', exact: true })).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('menuitem', { name: '在另一栏打开', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('pane-right')).toBeVisible()
  await mergePanes()
  const design = page.getByRole('button', { name: '设计系统', exact: true })
  await design.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(design).toBeFocused()
})

test('设计系统嵌套对话框优先返回与代码复制失败回退', async () => {
  await page.getByRole('button', { name: '设计系统', exact: true }).click()
  const browser = page.getByTestId('design-system-browser')
  const trigger = browser.getByRole('button', { name: '打开对话框', exact: true })
  await trigger.click()
  const nested = page.getByRole('dialog', { name: '演示对话框', exact: true })
  await expect(nested).toBeVisible()
  await expect(nested.getByRole('textbox')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(nested).toHaveCount(0)
  await expect(browser).toBeVisible()
  await expect(trigger).toBeFocused()
  await browser.getByRole('button', { name: '查看 Button 文档', exact: true }).click()
  await browser.getByRole('tab', { name: '代码', exact: true }).click()
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied') } } }))
  await browser.getByRole('button', { name: '复制代码', exact: true }).click()
  await expect(browser.getByRole('status')).toContainText('复制受限，已选中代码')
  expect(await page.evaluate(() => getSelection()?.toString())).toContain('variant="outline"')
})

async function dragNavigationTo(source: import('@playwright/test').Locator, fraction: number) {
  await source.hover()
  const from = (await source.boundingBox())!, area = (await page.locator('.workspace').boundingBox())!
  await page.mouse.move(from.x + 40, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + 62, from.y + from.height / 2, { steps: 5 })
  await page.mouse.move(area.x + area.width * fraction, area.y + area.height / 2, { steps: 20 })
  await page.mouse.move(area.x + area.width * fraction + 1, area.y + area.height / 2)
}

test('Arc 式真实鼠标拖放：左右预览、取消、中心松手和目标侧替换', async () => {
  await page.getByTestId('nav-library').click()
  const left = page.getByTestId('pane-left')
  await left.getByRole('textbox', { name: '搜索当前集合' }).fill('林间')
  await dragNavigationTo(page.getByTestId('nav-inbox'), .93)
  const preview = page.getByTestId('split-drop-preview')
  await expect(preview).toHaveAttribute('data-side', 'right')
  await expect(preview).toContainText('待整理')
  await expect(page.getByTestId('pane-right')).toHaveCount(0)
  await page.keyboard.press('Escape'); await page.mouse.up()
  await expect(preview).toHaveCount(0)
  await expect(await revealSearch(left)).toHaveValue('林间')
  await dragNavigationTo(page.getByTestId('nav-inbox'), .5)
  await expect(preview).toHaveAttribute('data-side', 'none')
  await page.mouse.up(); await expect(page.getByTestId('pane-right')).toHaveCount(0)
  await dragNavigationTo(page.getByTestId('nav-inbox'), .93)
  await page.mouse.up()
  const right = page.getByTestId('pane-right')
  await expect(right.getByRole('heading', { name: '待整理', exact: true })).toBeVisible()
  await expect(await revealSearch(left)).toHaveValue('林间')
  await dragNavigationTo(page.getByTestId('nav-trash'), .07)
  await expect(preview).toHaveAttribute('data-side', 'left')
  await expect(preview).toContainText('替换左侧视图')
  await page.mouse.up()
  await expect(left.getByRole('heading', { name: '回收站', exact: true }).first()).toBeVisible()
  await expect(right.getByRole('heading', { name: '待整理', exact: true })).toBeVisible()
  await expect(page.locator('.pane')).toHaveCount(2)
})

test('窄窗拖放明确提示空间不足，取消不改变当前会话', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(833, 747))
  await expect.poll(() => page.locator('.workspace').evaluate(node => node.clientWidth)).toBeLessThan(648)
  await dragNavigationTo(page.getByTestId('nav-inbox'), .93)
  const preview = page.getByTestId('split-drop-preview')
  await expect(preview).toContainText('加宽窗口即可分屏')
  await expect(preview).toContainText('需要 648px')
  await page.keyboard.press('Escape'); await page.mouse.up()
  await expect(preview).toHaveCount(0)
  await expect(page.getByTestId('pane-right')).toHaveCount(0)
})

test('单行工具栏、窄窗搜索与双栏控件不重叠', async () => {
  await page.getByTestId('nav-library').click()
  const left = page.getByTestId('pane-left')
  const top = (await left.getByTestId('pane-toolbar-left').boundingBox())!
  expect(top.y).toBeGreaterThanOrEqual(40); expect(top.height).toBe(48)
  expect((await left.locator('.pane-content').boundingBox())!.y).toBeCloseTo(top.y + top.height, 0)
  await page.getByRole('button', { name: '打开双栏', exact: true }).click()
  const right = page.getByTestId('pane-right')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(1024, 768))
  for (const pane of [left, right]) {
    const toolbar = pane.locator('.pane-toolbar')
    const rectangles = await toolbar.evaluate(node => [...node.children].map(child => { const rect = child.getBoundingClientRect(); return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } }))
    for (let i = 1; i < rectangles.length; i++) expect(rectangles[i]!.left).toBeGreaterThanOrEqual(rectangles[i - 1]!.right - 1)
    expect(await toolbar.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1)
    await expect(pane.getByRole('button', { name: '搜索当前集合', exact: true })).toBeVisible()
  }
  await (await revealSearch(right)).fill('林间')
  await page.keyboard.press('Escape')
  await expect(right.getByRole('button', { name: '搜索当前集合', exact: true })).toBeFocused()
  await expect(right.getByRole('textbox', { name: '搜索当前集合', exact: true })).toBeHidden()
  await mergePanes()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(780, 650))
  const activePane = page.getByTestId('pane-right')
  await (await revealSearch(activePane)).fill('')
  const field = activePane.getByRole('textbox', { name: '搜索当前集合' })
  await field.dispatchEvent('compositionstart', { data: '中' })
  await field.fill('中文')
  await field.dispatchEvent('keydown', { key: 'Escape', isComposing: true })
  await expect(field).toBeVisible()
  await field.dispatchEvent('compositionend', { data: '中文' })
  await page.keyboard.press('Escape'); await expect(field).toBeHidden()
})

test('侧边导航完全收起/展开与双栏开关分离', async () => {
  const sidebar = page.getByRole('complementary', { name: '主导航' })
  await expect(sidebar).toBeVisible()
  await page.getByRole('button', { name: '收起侧边导航', exact: true }).click()
  await expect(sidebar).toHaveCount(0)
  await expect(page.getByRole('button', { name: '展开侧边导航', exact: true })).toBeVisible()
  const workspace = await page.locator('.workspace').boundingBox()
  expect(workspace?.x).toBeLessThanOrEqual(12)
  expect(workspace?.width).toBeGreaterThan(1000)
  await page.getByRole('button', { name: '打开双栏', exact: true }).click()
  await expect(page.getByTestId('pane-right')).toBeVisible()
  await page.getByRole('button', { name: '展开侧边导航', exact: true }).click()
  await expect(sidebar).toBeVisible()
  await expect(page.getByTestId('pane-right')).toBeVisible()
})
