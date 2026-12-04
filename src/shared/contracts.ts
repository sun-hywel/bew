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
export const orientationFilterSchema = z.enum(['all', 'landscape', 'portrait', 'square'])
export const sizeFilterSchema = z.enum(['all', 'small', 'medium', 'large'])
export const timeRangeFilterSchema = z.enum(['all', 'today', '7d', '30d'])
export const sortBySchema = z.enum(['newest', 'oldest', 'name-asc', 'size-desc', 'pixels-desc'])
export const assetFiltersSchema = z.object({
  orientation: orientationFilterSchema.default('all'),
  size: sizeFilterSchema.default('all'),
  format: z.string().max(16).default('all'),
  timeRange: timeRangeFilterSchema.default('all'),
  untagged: z.boolean().default(false),
  unfiled: z.boolean().default(false),
  sortBy: sortBySchema.default('newest'),
}).strict()
export const defaultAssetFilters = assetFiltersSchema.parse({})
export const safeIdSchema = z.string().regex(/^(?:demo|asset|folder|tag|board|item)-[a-z0-9-]{1,80}$/)
export const contextSchema = z.object({
  module: moduleSchema,
  resourceId: safeIdSchema.nullable(),
  view: viewSchema,
  query: z.string().max(200),
  purpose: z.enum(['all', 'reference', 'usable', 'unclassified']),
  filters: assetFiltersSchema.default(() => ({ ...defaultAssetFilters })),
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

export const importImageDataSchema = z.object({
  dataUrl: z.string().min(32).max(40 * 1024 * 1024),
  name: z.string().trim().min(1).max(120).optional(),
  folderId: safeIdSchema.nullable().optional(),
  inbox: z.boolean().optional(),
  source: z.string().trim().min(1).max(120).optional(),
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
export const createBoardSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(400).optional(),
}).strict()
export const renameBoardSchema = z.object({
  id: safeIdSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().max(400).optional(),
}).strict()
export const saveBoardSceneSchema = z.object({
  id: safeIdSchema,
  elements: z.array(z.record(z.string(), z.unknown())).max(5000),
}).strict()
export const startAssetDragSchema = z.object({
  ids: z.array(safeIdSchema).min(1).max(32),
}).strict()
export const importFilePathsSchema = z.object({
  paths: z.array(z.string().min(1).max(4096)).min(1).max(5000),
  folderId: safeIdSchema.nullable().optional(),
  inbox: z.boolean().optional(),
}).strict()
export const cancelJobSchema = z.object({
  jobId: z.string().regex(/^job-[a-z0-9-]{1,80}$/),
}).strict()

export type Purpose = z.infer<typeof purposeSchema>
export type OrientationFilter = z.infer<typeof orientationFilterSchema>
export type SizeFilter = z.infer<typeof sizeFilterSchema>
export type TimeRangeFilter = z.infer<typeof timeRangeFilterSchema>
export type SortBy = z.infer<typeof sortBySchema>
export type AssetFilters = z.infer<typeof assetFiltersSchema>
export type PaneId = z.infer<typeof paneIdSchema>
export type ModuleId = z.infer<typeof moduleSchema>
export type ViewId = z.infer<typeof viewSchema>
export type PaneContext = z.infer<typeof contextSchema>
export type Workspace = z.infer<typeof workspaceSchema>
export type InteractionPreferences = z.infer<typeof interactionSchema>
export type Theme = Workspace['theme']
export type ImportJobKind = 'import-files' | 'import-drop' | 'import-clipboard' | 'eagle-migrate'
export type ImportJobPhase = 'queued' | 'scanning' | 'running' | 'completed' | 'cancelled' | 'failed'
export type ImportJobProgress = {
  jobId: string
  kind: ImportJobKind
  label: string
  phase: ImportJobPhase
  total: number
  processed: number
  imported: number
  deduplicated: number
  skipped: number
  currentItem: string
  error?: string
}
export type LibraryFolder = { id: string; name: string; createdAt: string; updatedAt: string }
export type BoardSceneElement = Record<string, unknown>
export type LibraryBoard = {
  id: string
  name: string
  description: string
  engine: 'excalidraw'
  elements: BoardSceneElement[]
  createdAt: string
  updatedAt: string
}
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
  boards: LibraryBoard[]
  libraryPath: string
}
export type ImportSummary = { imported: LibraryAsset[]; skipped: number; cancelled?: boolean; library: LibrarySnapshot }
export type EagleImportSummary = {
  imported: number
  deduplicated: number
  skipped: number
  foldersCreated: number
  tagsLinked: number
  cancelled?: boolean
  library: LibrarySnapshot
}
export type BackupSummary = { backupPath: string; assetCount: number; fileCount: number }
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>
export type BatchAssetsInput = z.infer<typeof batchAssetsSchema>
export type ImportOptions = z.infer<typeof importOptionsSchema>
export type ImportImageDataInput = z.infer<typeof importImageDataSchema>
export type CreateBoardInput = z.infer<typeof createBoardSchema>
export type RenameBoardInput = z.infer<typeof renameBoardSchema>
export type SaveBoardSceneInput = z.infer<typeof saveBoardSceneSchema>
export type StartAssetDragInput = z.infer<typeof startAssetDragSchema>
export type ImportFilePathsInput = z.infer<typeof importFilePathsSchema>
export type ErrorCode = 'INVALID_ARGUMENT' | 'FORBIDDEN' | 'READ_FAILED' | 'WRITE_FAILED' | 'UNSUPPORTED_VERSION'
export type Result<T> = { ok: true; value: T } | { ok: false; error: { code: ErrorCode; message: string } }
export type Health = { platform: string; arch: string; electron: string; chromium: string; node: string; sandbox: boolean }
export type DesktopAPI = {
  health: () => Promise<Result<Health>>
  readWorkspace: () => Promise<Result<Workspace | null>>
  saveWorkspace: (workspace: Workspace) => Promise<Result<null>>
  readLibrary: () => Promise<Result<LibrarySnapshot>>
  importAssets: (options?: ImportOptions) => Promise<Result<ImportSummary | null>>
  importDroppedFiles: (files: File[], options?: ImportOptions) => Promise<Result<ImportSummary | null>>
  importClipboard: (options?: ImportOptions) => Promise<Result<ImportSummary | null>>
  importImageData: (input: ImportImageDataInput) => Promise<Result<{ asset: LibraryAsset; library: LibrarySnapshot }>>
  importEagleLibrary: () => Promise<Result<EagleImportSummary | null>>
  cancelJob: (jobId: string) => Promise<Result<boolean>>
  onJobProgress: (listener: (progress: ImportJobProgress) => void) => () => void
  startAssetDrag: (ids: string[]) => void
  updateAsset: (input: UpdateAssetInput) => Promise<Result<LibrarySnapshot>>
  batchAssets: (input: BatchAssetsInput) => Promise<Result<LibrarySnapshot>>
  createFolder: (name: string) => Promise<Result<LibrarySnapshot>>
  renameFolder: (input: { id: string; name: string }) => Promise<Result<LibrarySnapshot>>
  deleteFolder: (id: string) => Promise<Result<LibrarySnapshot>>
  createBoard: (input?: CreateBoardInput) => Promise<Result<{ board: LibraryBoard; library: LibrarySnapshot }>>
  renameBoard: (input: RenameBoardInput) => Promise<Result<LibrarySnapshot>>
  deleteBoard: (id: string) => Promise<Result<LibrarySnapshot>>
  saveBoardScene: (input: SaveBoardSceneInput) => Promise<Result<LibrarySnapshot>>
  backupLibrary: () => Promise<Result<BackupSummary | null>>
  restoreLibrary: () => Promise<Result<LibrarySnapshot | null>>
}
export const channels = Object.freeze({
  health: 'workbench:health',
  readWorkspace: 'workbench:read-workspace',
  saveWorkspace: 'workbench:save-workspace',
  readLibrary: 'workbench:read-library',
  importAssets: 'workbench:import-assets',
  importFilePaths: 'workbench:import-file-paths',
  importClipboard: 'workbench:import-clipboard',
  importImageData: 'workbench:import-image-data',
  importEagleLibrary: 'workbench:import-eagle-library',
  cancelJob: 'workbench:cancel-job',
  jobProgress: 'workbench:job-progress',
  startAssetDrag: 'workbench:start-asset-drag',
  updateAsset: 'workbench:update-asset',
  batchAssets: 'workbench:batch-assets',
  createFolder: 'workbench:create-folder',
  renameFolder: 'workbench:rename-folder',
  deleteFolder: 'workbench:delete-folder',
  createBoard: 'workbench:create-board',
  renameBoard: 'workbench:rename-board',
  deleteBoard: 'workbench:delete-board',
  saveBoardScene: 'workbench:save-board-scene',
  backupLibrary: 'workbench:backup-library',
  restoreLibrary: 'workbench:restore-library',
})
export const failure = (code: ErrorCode, message: string): Result<never> => ({ ok: false, error: { code, message } })
