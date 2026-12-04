/**
 * [INPUT]: 依赖 useWorkbench、shared/contracts（AssetFilters/defaultAssetFilters）、shared/demo（countActiveAdvancedFilters）与 @cloudflare/kumo 控件。
 * [OUTPUT]: 提供 AssetFilterBar 高级筛选条组件：比例、尺寸、格式、时间、无标签/未归类快速筛选与排序。
 * [POS]: 挂载在 AssetView 顶部（.pane-content 内部），不增加窗格顶部工具栏高度。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { ArrowUpDown, Check, ChevronDown, RotateCcw } from 'lucide-react'
import { Button, DropdownMenu } from '@cloudflare/kumo'
import {
  defaultAssetFilters,
  type AssetFilters,
  type OrientationFilter,
  type PaneId,
  type SizeFilter,
  type SortBy,
  type TimeRangeFilter,
} from '../../../shared/contracts'
import { countActiveAdvancedFilters } from '../../../shared/demo'
import { useWorkbench } from '../hooks/useWorkbench'
import { cn } from '../lib/utils'

const ORIENTATION_LABELS: Record<OrientationFilter, string> = {
  all: '全部比例',
  landscape: '横图',
  portrait: '竖图',
  square: '方图',
}

const SIZE_LABELS: Record<SizeFilter, string> = {
  all: '全部尺寸',
  small: '小图 (<800px)',
  medium: '中图 (800–2K)',
  large: '大图 (≥2K)',
}

const TIME_LABELS: Record<TimeRangeFilter, string> = {
  all: '全部时间',
  today: '今天',
  '7d': '近 7 天',
  '30d': '近 30 天',
}

const SORT_LABELS: Record<SortBy, string> = {
  newest: '最新导入',
  oldest: '最早导入',
  'name-asc': '名称 A-Z',
  'size-desc': '体积最大',
  'pixels-desc': '分辨率最高',
}

export function AssetFilterBar({ pane }: { pane: PaneId }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const filters: AssetFilters = c.filters ?? defaultAssetFilters
  const activeCount = countActiveAdvancedFilters(filters)
  const hasChange = activeCount > 0 || filters.sortBy !== 'newest'
  const formats = ['all', ...w.libraryStats.availableFormats]

  function patchFilters(patch: Partial<AssetFilters>) {
    w.filter(pane, { filters: { ...filters, ...patch } })
  }

  return (
    <div
      className="flex flex-wrap items-center gap-1.5 border-b border-kumo-hairline bg-kumo-recessed/40 px-4 py-1.5 text-xs @[480px]:px-6"
      role="region"
      aria-label="高级筛选"
      data-testid={`asset-filter-bar-${pane}`}
    >
      <DropdownMenu>
        <DropdownMenu.Trigger
          render={
            <Button
              size="xs"
              variant={filters.orientation !== 'all' ? 'secondary' : 'outline'}
              className={cn('h-7 gap-1 px-2 text-xs', filters.orientation !== 'all' && 'text-kumo-info')}
              aria-label={`比例筛选：${ORIENTATION_LABELS[filters.orientation]}`}
            >
              <span>{filters.orientation === 'all' ? '比例' : ORIENTATION_LABELS[filters.orientation]}</span>
              <ChevronDown size={12} className="text-kumo-subtle" />
            </Button>
          }
        />
        <DropdownMenu.Content align="start">
          <DropdownMenu.Group>
            <DropdownMenu.Label>画面比例</DropdownMenu.Label>
            {(['all', 'landscape', 'portrait', 'square'] as const).map(value => (
              <DropdownMenu.Item key={value} onClick={() => patchFilters({ orientation: value })}>
                <span className="flex-1">{ORIENTATION_LABELS[value]}</span>
                {filters.orientation === value && <Check size={13} className="ml-2 text-kumo-info" />}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Group>
        </DropdownMenu.Content>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenu.Trigger
          render={
            <Button
              size="xs"
              variant={filters.size !== 'all' ? 'secondary' : 'outline'}
              className={cn('h-7 gap-1 px-2 text-xs', filters.size !== 'all' && 'text-kumo-info')}
              aria-label={`尺寸筛选：${SIZE_LABELS[filters.size]}`}
            >
              <span>{filters.size === 'all' ? '尺寸' : SIZE_LABELS[filters.size]}</span>
              <ChevronDown size={12} className="text-kumo-subtle" />
            </Button>
          }
        />
        <DropdownMenu.Content align="start">
          <DropdownMenu.Group>
            <DropdownMenu.Label>分辨率尺寸</DropdownMenu.Label>
            {(['all', 'small', 'medium', 'large'] as const).map(value => (
              <DropdownMenu.Item key={value} onClick={() => patchFilters({ size: value })}>
                <span className="flex-1">{SIZE_LABELS[value]}</span>
                {filters.size === value && <Check size={13} className="ml-2 text-kumo-info" />}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Group>
        </DropdownMenu.Content>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenu.Trigger
          render={
            <Button
              size="xs"
              variant={filters.format !== 'all' ? 'secondary' : 'outline'}
              className={cn('h-7 gap-1 px-2 text-xs', filters.format !== 'all' && 'text-kumo-info')}
              aria-label={`格式筛选：${filters.format === 'all' ? '全部格式' : filters.format}`}
            >
              <span>{filters.format === 'all' ? '格式' : filters.format}</span>
              <ChevronDown size={12} className="text-kumo-subtle" />
            </Button>
          }
        />
        <DropdownMenu.Content align="start">
          <DropdownMenu.Group>
            <DropdownMenu.Label>文件格式</DropdownMenu.Label>
            {formats.map(format => (
              <DropdownMenu.Item key={format} onClick={() => patchFilters({ format })}>
                <span className="flex-1">{format === 'all' ? '全部格式' : format}</span>
                {filters.format === format && <Check size={13} className="ml-2 text-kumo-info" />}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Group>
        </DropdownMenu.Content>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenu.Trigger
          render={
            <Button
              size="xs"
              variant={filters.timeRange !== 'all' ? 'secondary' : 'outline'}
              className={cn('h-7 gap-1 px-2 text-xs', filters.timeRange !== 'all' && 'text-kumo-info')}
              aria-label={`时间筛选：${TIME_LABELS[filters.timeRange]}`}
            >
              <span>{filters.timeRange === 'all' ? '时间' : TIME_LABELS[filters.timeRange]}</span>
              <ChevronDown size={12} className="text-kumo-subtle" />
            </Button>
          }
        />
        <DropdownMenu.Content align="start">
          <DropdownMenu.Group>
            <DropdownMenu.Label>导入时间</DropdownMenu.Label>
            {(['all', 'today', '7d', '30d'] as const).map(value => (
              <DropdownMenu.Item key={value} onClick={() => patchFilters({ timeRange: value })}>
                <span className="flex-1">{TIME_LABELS[value]}</span>
                {filters.timeRange === value && <Check size={13} className="ml-2 text-kumo-info" />}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Group>
        </DropdownMenu.Content>
      </DropdownMenu>

      <Button
        size="xs"
        variant={filters.untagged ? 'secondary' : 'outline'}
        className={cn('h-7 px-2 text-xs', filters.untagged && 'border-kumo-brand text-kumo-info')}
        aria-pressed={filters.untagged}
        onClick={() => patchFilters({ untagged: !filters.untagged })}
      >
        无标签
      </Button>

      <Button
        size="xs"
        variant={filters.unfiled ? 'secondary' : 'outline'}
        className={cn('h-7 px-2 text-xs', filters.unfiled && 'border-kumo-brand text-kumo-info')}
        aria-pressed={filters.unfiled}
        onClick={() => patchFilters({ unfiled: !filters.unfiled })}
      >
        未归类
      </Button>

      <div className="flex items-center gap-1.5">
        <DropdownMenu>
          <DropdownMenu.Trigger
            render={
              <Button
                size="xs"
                variant={filters.sortBy !== 'newest' ? 'secondary' : 'ghost'}
                className={cn('h-7 gap-1 px-2 text-xs', filters.sortBy !== 'newest' && 'text-kumo-info')}
                aria-label={`排序方式：${SORT_LABELS[filters.sortBy]}`}
              >
                <ArrowUpDown size={12} />
                <span>{SORT_LABELS[filters.sortBy]}</span>
              </Button>
            }
          />
          <DropdownMenu.Content align="end">
            <DropdownMenu.Group>
              <DropdownMenu.Label>排序方式</DropdownMenu.Label>
              {(['newest', 'oldest', 'name-asc', 'size-desc', 'pixels-desc'] as const).map(value => (
                <DropdownMenu.Item key={value} onClick={() => patchFilters({ sortBy: value })}>
                  <span className="flex-1">{SORT_LABELS[value]}</span>
                  {filters.sortBy === value && <Check size={13} className="ml-2 text-kumo-info" />}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Group>
          </DropdownMenu.Content>
        </DropdownMenu>

        {hasChange && (
          <Button
            size="xs"
            variant="ghost"
            className="h-7 gap-1 px-2 text-xs text-kumo-subtle hover:text-kumo-strong"
            onClick={() => w.filter(pane, { filters: { ...defaultAssetFilters } })}
          >
            <RotateCcw size={12} />
            <span>重置筛选</span>
          </Button>
        )}
      </div>
    </div>
  )
}
