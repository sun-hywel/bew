# 基础组件

源目录：`src/renderer/src/components/ui/`。只有下列 8 个基础组件已接入；组合辅助组件 IconButton / PurposeMenu / EmptyState 来自 `components/controls.tsx`。详细代码、反例与 API 在应用内对应详情页。

## Button

动作使用 Button，紧凑工具用 IconButton，状态说明用 Badge。variant 仅有 default（默认）/outline/secondary/ghost/destructive/link；size 仅有 default（默认）/xs/sm/lg/icon/icon-xs/icon-sm/icon-lg。

```text
主要行动 → default
破坏性行动 → destructive
次级行动 → outline
已选或辅助行动 → secondary
导航/工具 → ghost
链接式行动 → link
```

一个视图的主要行动保持唯一，防止层级竞争。正确：`<Button variant="outline">加入画板</Button>`；错误：`variant="primary"`，该变体不存在。

## Input / Textarea

名称和搜索使用 Input，多段说明和便签使用 Textarea；选项行动用菜单。沿用原生 value/onChange/disabled，不加外观 variant。正确：`<Input aria-label="搜索当前集合" />`；错误：只写 placeholder 代替标签。Textarea 保留多行编辑和原生撤销，业务层处理草稿提交/取消。

## Badge

用途/权利文字用 Badge，筛选动作使用 Button。variant 仅有 default（默认）/secondary/destructive/outline/ghost/link。

```text
用途 → secondary
轻量元信息 → outline
异常 → destructive
其他层级 → default；ghost/link 仅已有明确需求时使用
```

正确：`<Badge variant="outline">未知权利</Badge>`；错误：未核实许可就写“已可商用”。“可用”是用途，不是版权许可。

## Tabs

同资源的网格/列表/白板切换使用 Tabs；全局模块使用导航。TabsList 的 variant 仅有 default（默认）/line；activateOnFocus 默认 true。方向键漫游并激活。正确：Trigger 与 Content 使用对应 value；错误：并列 Button 假造页签，遗漏键盘语义。

## Dropdown Menu

次级动作与小型用途筛选使用菜单，填写信息使用 Dialog。Content 默认 align=start；没有视觉 variant，Item 可指定 destructive。Trigger 用 render 组合 Button；错误：Trigger 内再嵌套 Button，形成嵌套按钮。禁用项可被读出但不能执行，Escape 关闭并返回发起点。

## Dialog

专注任务用模态 Dialog，搜索/插入浮窗用非模态，短行动使用菜单。modal 默认 true；没有视觉 variant。必须有 Root、Title、Description；正确用法见应用详情，错误：直接渲染无 Root/标题的 DialogContent。overlayClassName 仅用于嵌套遮罩层级，不创建第二套皮肤。

## Tooltip

补充说明用 Tooltip，必要信息放可见文本，操作项用菜单。没有视觉 variant；Provider 默认 delay=350ms，Content 默认 side=top、sideOffset=8。IconButton 自动组合 Tooltip 且保留 aria-label。错误：在提示里放按钮或输入；交互内容应使用菜单/对话框。
