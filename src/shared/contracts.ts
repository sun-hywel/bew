/**
 * [INPUT]: Zod 的外来数据校验。
 * [OUTPUT]: 工作空间/浏览选择偏好 schema 与默认值（读取时移除旧多选点击字段）、固定 IPC 操作、错误与 DesktopAPI 类型。
 * [POS]: main / preload / renderer 的唯一边界契约；不是生产素材 schema。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { z } from 'zod'

export const paneIdSchema = z.enum(['left', 'right'])
export const moduleSchema = z.enum(['workbench', 'library', 'inbox'])
export const viewSchema = z.enum(['boards', 'canvas', 'grid', 'list'])
export const safeIdSchema = z.string().regex(/^demo-[a-z0-9-]{1,80}$/)
export const contextSchema = z.object({
  module: moduleSchema,
  resourceId: safeIdSchema.nullable(),
  view: viewSchema,
  query: z.string().max(200),
  purpose: z.enum(['all', 'reference', 'usable', 'unclassified']),
  selected: z.array(safeIdSchema).max(128),
  scroll: z.object({ grid: z.number().min(0).max(1e7), list: z.number().min(0).max(1e7), boards: z.number().min(0).max(1e7) }).strict(),
  camera: z.object({ x: z.number().min(-1e6).max(1e6), y: z.number().min(-1e6).max(1e6), zoom: z.number().min(0.1).max(4) }).strict(),
}).strict().superRefine((v, ctx) => {
  const valid = v.module === 'workbench'
    ? v.resourceId === null ? v.view === 'boards' : v.view !== 'boards'
    : v.view === 'grid' || v.view === 'list'
  if (v.module === 'inbox' && v.resourceId !== null) ctx.addIssue({ code: 'custom', message: '待整理没有子资源' })
  if (!valid) ctx.addIssue({ code: 'custom', message: '模块与视图不兼容' })
})

const paneSchema = z.object({
  current: contextSchema,
  recent: z.record(z.string().max(120), contextSchema).refine(v => Object.keys(v).length <= 80),
}).strict()

export const interactionSchema = z.object({
  singleClick: z.enum(['preview', 'select']).default('preview'),
  selectionClick: z.enum(['toggle', 'preview']).optional(),
  showSelectionCorner: z.boolean().default(true),
  commandClick: z.boolean().default(true),
  shiftClick: z.boolean().default(true),
  clearOnBlank: z.boolean().default(true),
}).strict().transform(({ selectionClick: _selectionClick, ...preferences }) => preferences)
export const defaultInteraction = interactionSchema.parse({})

export const workspaceSchema = z.object({
  formatVersion: z.literal(1),
  theme: z.enum(['light', 'dark']),
  split: z.boolean(),
  ratio: z.number().min(0.25).max(0.75),
  activePane: paneIdSchema,
  interaction: interactionSchema.default(() => ({ ...defaultInteraction })),
  panes: z.object({ left: paneSchema, right: paneSchema }).strict(),
}).strict()

export type PaneId = z.infer<typeof paneIdSchema>
export type ModuleId = z.infer<typeof moduleSchema>
export type ViewId = z.infer<typeof viewSchema>
export type PaneContext = z.infer<typeof contextSchema>
export type Workspace = z.infer<typeof workspaceSchema>
export type InteractionPreferences = z.infer<typeof interactionSchema>
export type Theme = Workspace['theme']
export type ErrorCode = 'INVALID_ARGUMENT' | 'FORBIDDEN' | 'READ_FAILED' | 'WRITE_FAILED' | 'UNSUPPORTED_VERSION'
export type Result<T> = { ok: true; value: T } | { ok: false; error: { code: ErrorCode; message: string } }
export type Health = { platform: string; arch: string; electron: string; chromium: string; node: string; sandbox: boolean }
export type DesktopAPI = {
  health: () => Promise<Result<Health>>
  readWorkspace: () => Promise<Result<Workspace | null>>
  saveWorkspace: (workspace: Workspace) => Promise<Result<null>>
}
export const channels = Object.freeze({ health: 'workbench:health', readWorkspace: 'workbench:read-workspace', saveWorkspace: 'workbench:save-workspace' })
export const failure = (code: ErrorCode, message: string): Result<never> => ({ ok: false, error: { code, message } })
