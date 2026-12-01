# 基础组件

所有基础控件均直接从 `@cloudflare/kumo` 引入；跨页面复用的轻量业务组合位于 `src/renderer/src/components/controls.tsx`（`IconButton`、`EmptyState`）与 `navigation.tsx`（`NavSection`、`NavigationItem`）。仅通过组件公开 API（props / slots / 语义类）定制，不依赖内部 DOM 或私有类名。

## Button

行动按钮统一使用 Kumo `Button`（图标按钮使用 `IconButton` 或 `shape="square"`）：
- `variant`：`primary`（主行动）/ `secondary`（次要与已选）/ `outline`（描边次行动）/ `ghost`（导航与工具）/ `destructive`（高风险删除）
- `size`：`xs` / `sm` / `base` / `lg`

## Input / InputGroup / InputArea

- 单行输入使用 `Input`（支持 `variant="error"` 与 `size`）。
- 带前缀图标或后缀清除/操作按钮的搜索框与复合输入，统一使用 `InputGroup`（`InputGroup.Addon` / `InputGroup.Input` / `InputGroup.Button`），不手工洗掉 `Input` 边框再套 `div`。
- 多行文本使用 `InputArea`。

## Switch / Badge / Table / LayerCard / Empty

- 布尔偏好开关使用 `Switch`。
- 状态、计数与阶段标签使用 `Badge`。
- 数据表格与素材列表使用 `Table`（`Table.Header` / `Table.Head` / `Table.Body` / `Table.Row` / `Table.Cell`）。
- 卡片容器使用 `LayerCard`，空状态使用 `Empty`（经 `EmptyState` 轻封装）。

## Tabs / DropdownMenu / Dialog / Tooltip

- 视图切换使用 Kumo `Tabs`（支持 `activateOnFocus` 与 `TabsItem.render` 拖放组合）。
- 下拉菜单使用 `DropdownMenu`（`DropdownMenu.Trigger` 用 `render` 组合 `Button`，不嵌套按钮）。
- 模态弹窗使用 `Dialog.Root` + `Dialog`；非模态可拖动浮窗使用 `@cloudflare/kumo/primitives` 的 `Dialog` 原语配合 Kumo 语义表面。
- 图标说明使用 `Tooltip` 与根级 `TooltipProvider`。
