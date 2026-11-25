# 基础规范

唯一来源：`src/renderer/src/styles/tokens.css`。基础皮肤在 `styles/components.css`，工作区和文档布局分别在 `workspace.css` / `design-system.css`。业务页不得写十六进制或 RGB 色值。

## 颜色选择

```text
是背景？
├─ 工作区 → --pane；白板 → --canvas
├─ 内容卡片 → --card
└─ 菜单/浮层 → --popover
是文字？
├─ 主体 → --foreground
├─ 描述 → --muted-foreground
└─ 次级信息 → --ink-secondary
是状态？
├─ 焦点/选择 → --ring / --selection / --selection-fill
├─ 成功 → --positive
└─ 异常 → --destructive，并提供可读原因
```

浅/深色使用同名 token。颜色页读取真实计算值，不维护第二份色值。状态不能只靠颜色区分。

## 字体与尺度

系统字体离线可用。正文 13px；辅助 12px；状态计数 11px；9/10px 仅限画布缩略或极小标记。文档标题 32px、页面标题 27px、章节 22px；实际 token 以源码和应用排版页为准。字重 400/500/600；悬停不改变字重，防止布局移动。

间距基准 4px，使用 space-1/2/3/4/5/6/8/10/12，分别为 4/8/12/16/20/24/32/40/48px。控件高度 xs/sm/default/lg 为 24/28/32/36px；紧凑桌面密度不能充当触屏验收。

圆角：小标签 4px、控件 6px、媒体 8px、浮层 12px。海拔使用 shadow-low / shadow-panel。颜色短过渡 120ms，常规运动 180ms；遵守 prefers-reduced-motion。

## 输入与可访问性

图标按钮有 aria-label。输入关联 label 或 aria-label；错误用 aria-invalid 与 aria-describedby。Tab 焦点必须可见；模态内循环并关闭回发起点，嵌套浮层优先消费 Escape。中文组合输入与原生撤销优先于全局快捷键。粗指针命中区至少 44px。

真实系统中文输入法、屏幕阅读器及粗指针设备尚待人工验证；合成 composition 不能代替原生 IME。
