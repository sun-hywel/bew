/**
 * [INPUT]: 工作空间浏览选择偏好、共享默认值与 @cloudflare/kumo Button / Switch。
 * [OUTPUT]: InteractionSettings 的固定主体单击行为、悬停角标、修饰键与空白取消设置。
 * [POS]: 设置浮层的浏览交互区；偏好随桌面会话持久化，不作用于白板编辑。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button, Switch } from '@cloudflare/kumo'
import { defaultInteraction, type InteractionPreferences } from '../../../shared/contracts'
import { useWorkbench } from '../hooks/useWorkbench'

const toggles = [
  ['showSelectionCorner', '显示选择角标'],
  ['commandClick', '⌘ / Ctrl 单击加减选择'],
  ['shiftClick', 'Shift 单击连续选择'],
  ['clearOnBlank', '点击空白取消选择'],
] as const

export function InteractionSettings() {
  const w = useWorkbench()
  const preferences = w.workspace.interaction

  function update(patch: Partial<InteractionPreferences>) {
    w.setWorkspace(current => ({ ...current, interaction: { ...current.interaction, ...patch } }))
  }

  return (
    <section className="flex flex-col gap-3" aria-label="浏览与选择">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-kumo-strong">浏览与选择</h3>
        <Button size="xs" variant="ghost" onClick={() => update(defaultInteraction)}>恢复默认</Button>
      </div>
      <p className="text-xs leading-relaxed text-kumo-subtle">
        适用于素材库、待整理和画板的网格 / 列表。白板单击仍选择和拖动对象。
      </p>
      <fieldset className="flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1.5 text-xs font-medium text-kumo-default">单击图片</legend>
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="sm"
            variant={preferences.singleClick === 'preview' ? 'primary' : 'outline'}
            aria-pressed={preferences.singleClick === 'preview'}
            onClick={() => update({ singleClick: 'preview' })}
          >
            放大预览
          </Button>
          <Button
            size="sm"
            variant={preferences.singleClick === 'select' ? 'primary' : 'outline'}
            aria-pressed={preferences.singleClick === 'select'}
            onClick={() => update({ singleClick: 'select' })}
          >
            选择图片
          </Button>
        </div>
      </fieldset>
      <div className="flex flex-col gap-2 rounded-lg border border-kumo-line bg-kumo-recessed/50 p-3">
        {toggles.map(([key, label]) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <Switch
              size="sm"
              label={label}
              checked={preferences[key]}
              onClick={() => update({ [key]: !preferences[key] })}
            />
          </div>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-kumo-subtle">
        角标在悬停或键盘聚焦时出现，已选中的保留显示；触屏常显。点角标或使用修饰键多选，已有选中项不会改变图片的单击行为。
        {preferences.singleClick === 'select' && '双击图片可放大预览。'}
      </p>
    </section>
  )
}
