/**
 * [INPUT]: SessionStore、隔离临时目录与真实文件系统故障。
 * [OUTPUT]: 设置轮转、损坏保护、写失败/符号链接拒绝与串行顺序验证。
 * [POS]: 仅测试设置持久层；不接触个人 profile 或素材。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { afterEach, expect, it } from 'vitest'
import { mkdtemp, readFile, writeFile, rm, symlink, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SessionStore } from '../src/main/session-store'
import { initialWorkspace } from '../src/shared/workspace'
const directories: string[] = []
async function fixture() { const path = await mkdtemp(join(tmpdir(), 'workbench-unit-')); directories.push(path); return { path, store: new SessionStore(path) } }
afterEach(async () => { await Promise.all(directories.splice(0).map(path => rm(path, { recursive: true, force: true }))) })
it('成功读取后保存；并发请求串行完成且可重新读取', async () => {
  const { path, store } = await fixture(), a = initialWorkspace(), b = { ...a, theme: 'dark' as const }
  expect((await store.save(a)).ok).toBe(false); expect(await store.read()).toEqual({ ok: true, value: null })
  expect((await Promise.all([store.save(a), store.save(b)])).every(r => r.ok)).toBe(true)
  await store.flush(); expect(await new SessionStore(path).read()).toEqual({ ok: true, value: b })
})
it.each(['{broken', JSON.stringify({ ...initialWorkspace(), formatVersion: 10 }), 'x'.repeat(65537)])('损坏或高版本内容不被写入覆盖', async text => {
  const { store } = await fixture(); await writeFile(store.file, text)
  expect((await store.read()).ok).toBe(false); expect((await store.save(initialWorkspace())).ok).toBe(false)
  expect(await readFile(store.file, 'utf8')).toBe(text)
})
it('符号链接拒绝读取和覆盖，外部目标不受影响', async () => {
  const { path, store } = await fixture(), target = join(path, 'external.json')
  await writeFile(target, 'original'); await symlink(target, store.file)
  expect((await store.read()).ok).toBe(false); expect((await store.save(initialWorkspace())).ok).toBe(false)
  expect(await readFile(target, 'utf8')).toBe('original')
})
it('读后路径变成目录时明确失败；恢复文件路径后写队列仍可使用', async () => {
  const { store } = await fixture(); await store.read(); await mkdir(store.file)
  expect((await store.save(initialWorkspace())).ok).toBe(false)
  await rm(store.file, { recursive: true }); expect((await store.save(initialWorkspace())).ok).toBe(true)
})

it('曾经成功读取后再次遇到损坏，也必须重新锁定写入', async () => {
  const { store } = await fixture(); await store.read(); await store.save(initialWorkspace())
  await writeFile(store.file, '{changed'); expect((await store.read()).ok).toBe(false)
  expect((await store.save(initialWorkspace())).ok).toBe(false); expect(await readFile(store.file, 'utf8')).toBe('{changed')
})
