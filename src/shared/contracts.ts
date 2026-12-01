/**
 * [INPUT]: 依赖 zod 进行跨进程外来数据校验。
 * [OUTPUT]: 提供工作空间/浏览选择/素材库操作 schema、DesktopAPI 类型、channels 常量与 failure 构造器。
 * [POS]: main / preload / renderer 三进程的唯一边界契约。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { z } from 'zod'

export const paneIdSchema = z.enum(['left', 'right'])
export const moduleSchema = z.enum(['workbench', 'library', 'inbox', 'trash'])
export const viewSchema = z.enum(['boards', 'canvas', 'grid', 'list'])
export const purposeSchema = z.enum(['reference', 'usable'])
export const safeIdSchema = z.string().regex(/^(?:demo|asset|folder|tag|board|item)-[a-z0-9-]{1,80}$/)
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
  if ((v.module === 'inbox' || v.module === 'trash') && v.resourceId !== null) ctx.addIssue({ code: 'custom', message: '该视图没有子资源' })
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

export const importOptionsSchema = z.object({
  folderId: safeIdSchema.nullable().optional(),
  inbox: z.boolean().optional(),
}).strict()

export const updateAssetSchema = z.object({
  id: safeIdSchema,
  name: z.string().trim().min(1).max(200).optional(),
  purposes: z.array(purposeSchema).max(2).optional(),
  inbox: z.boolean().optional(),
}).strict()

export const batchAssetsSchema = z.object({
  ids: z.array(safeIdSchema).min(1).max(128),
  addTag: z.string().trim().min(1).max(60).optional(),
  removeTag: z.string().trim().min(1).max(60).optional(),
  setFolderId: safeIdSchema.optional(),
  addFolderId: safeIdSchema.optional(),
  addPurpose: purposeSchema.optional(),
  clearPurposes: z.boolean().optional(),
  inbox: z.boolean().optional(),
  trash: z.boolean().optional(),
  restore: z.boolean().optional(),
  purge: z.boolean().optional(),
}).strict()

export const folderNameSchema = z.string().trim().min(1).max(80)
export const renameFolderSchema = z.object({ id: safeIdSchema, name: folderNameSchema }).strict()

export type Purpose = z.infer<typeof purposeSchema>
export type PaneId = z.infer<typeof paneIdSchema>
export type ModuleId = z.infer<typeof moduleSchema>
export type ViewId = z.infer<typeof viewSchema>
export type PaneContext = z.infer<typeof contextSchema>
export type Workspace = z.infer<typeof workspaceSchema>
export type InteractionPreferences = z.infer<typeof interactionSchema>
export type Theme = Workspace['theme']
export type LibraryFolder = { id: string; name: string; createdAt: string; updatedAt: string }
export type LibraryAsset = {
  id: string
  name: string
  image: string
  thumbnail: string
  format: string
  byteSize: number
  width: number
  height: number
  purposes: Purpose[]
  tags: string[]
  folders: string[]
  inbox: boolean
  trashedAt: string | null
  source: string
  rights: 'unknown'
  createdAt: string
  updatedAt: string
}
export type LibrarySnapshot = {
  assets: LibraryAsset[]
  folders: LibraryFolder[]
  libraryPath: string
}
export type ImportSummary = { imported: LibraryAsset[]; skipped: number; library: LibrarySnapshot }
export type BackupSummary = { backupPath: string; assetCount: number; fileCount: number }
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>
export type BatchAssetsInput = z.infer<typeof batchAssetsSchema>
export type ImportOptions = z.infer<typeof importOptionsSchema>
export type ErrorCode = 'INVALID_ARGUMENT' | 'FORBIDDEN' | 'READ_FAILED' | 'WRITE_FAILED' | 'UNSUPPORTED_VERSION'
export type Result<T> = { ok: true; value: T } | { ok: false; error: { code: ErrorCode; message: string } }
export type Health = { platform: string; arch: string; electron: string; chromium: string; node: string; sandbox: boolean }
export type DesktopAPI = {
  health: () => Promise<Result<Health>>
  readWorkspace: () => Promise<Result<Workspace | null>>
  saveWorkspace: (workspace: Workspace) => Promise<Result<null>>
  readLibrary: () => Promise<Result<LibrarySnapshot>>
  importAssets: (options?: ImportOptions) => Promise<Result<ImportSummary | null>>
  updateAsset: (input: UpdateAssetInput) => Promise<Result<LibrarySnapshot>>
  batchAssets: (input: BatchAssetsInput) => Promise<Result<LibrarySnapshot>>
  createFolder: (name: string) => Promise<Result<LibrarySnapshot>>
  renameFolder: (input: { id: string; name: string }) => Promise<Result<LibrarySnapshot>>
  deleteFolder: (id: string) => Promise<Result<LibrarySnapshot>>
  backupLibrary: () => Promise<Result<BackupSummary | null>>
  restoreLibrary: () => Promise<Result<LibrarySnapshot | null>>
}
export const channels = Object.freeze({
  health: 'workbench:health',
  readWorkspace: 'workbench:read-workspace',
  saveWorkspace: 'workbench:save-workspace',
  readLibrary: 'workbench:read-library',
  importAssets: 'workbench:import-assets',
  updateAsset: 'workbench:update-asset',
  batchAssets: 'workbench:batch-assets',
  createFolder: 'workbench:create-folder',
  renameFolder: 'workbench:rename-folder',
  deleteFolder: 'workbench:delete-folder',
  backupLibrary: 'workbench:backup-library',
  restoreLibrary: 'workbench:restore-library',
})
export const failure = (code: ErrorCode, message: string): Result<never> => ({ ok: false, error: { code, message } })
