/**
 * [INPUT]: 工作空间浏览选择偏好、共享默认值与 Button。
 * [OUTPUT]: InteractionSettings 的固定主体单击行为、悬停角标、修饰键与空白取消设置。
 * [POS]: 设置浮层的浏览交互区；偏好随桌面会话持久化，不作用于白板编辑。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { defaultInteraction, type InteractionPreferences } from '../../../shared/contracts'
import { useWorkbench } from '../hooks/useWorkbench'
import { Button } from './ui/button'

const toggles = [
  ['showSelectionCorner', '显示选择角标'],
  ['commandClick', '⌘ / Ctrl 单击加减选择'],
  ['shiftClick', 'Shift 单击连续选择'],
  ['clearOnBlank', '点击空白取消选择'],
] as const

export function InteractionSettings() {
  const w = useWorkbench(), preferences = w.workspace.interaction
  function update(patch: Partial<InteractionPreferences>) {
    w.setWorkspace(current => ({ ...current, interaction: { ...current.interaction, ...patch } }))
  }
  return <section className="settings-section interaction-settings" aria-label="浏览与选择">
    <div className="interaction-heading"><h3>浏览与选择</h3><Button size="xs" variant="ghost" onClick={() => update(defaultInteraction)}>恢复默认</Button></div>
    <p>适用于素材库、待整理和画板的网格 / 列表。白板单击仍选择和拖动对象。</p>
    <fieldset className="interaction-choice"><legend>单击图片</legend><div>
      <Button size="sm" variant={preferences.singleClick === 'preview' ? 'secondary' : 'outline'} aria-pressed={preferences.singleClick === 'preview'} onClick={() => update({ singleClick: 'preview' })}>放大预览</Button>
      <Button size="sm" variant={preferences.singleClick === 'select' ? 'secondary' : 'outline'} aria-pressed={preferences.singleClick === 'select'} onClick={() => update({ singleClick: 'select' })}>选择图片</Button>
    </div></fieldset>
    {toggles.map(([key, label]) => <Button key={key} className="navigation-preference" size="sm" variant="outline" aria-pressed={preferences[key]} onClick={() => update({ [key]: !preferences[key] })}><span>{label}</span><span>{preferences[key] ? '已开启' : '已关闭'}</span></Button>)}
    <p>角标在悬停或键盘聚焦时出现，已选中的保留显示；触屏常显。点角标或使用修饰键多选，已有选中项不会改变图片的单击行为。{preferences.singleClick === 'select' && '双击图片可放大预览。'}</p>
  </section>
}
