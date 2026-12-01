# 基础规范

唯一样式入口：`src/renderer/src/styles/app.css`（引入 `tailwindcss` 与 `@cloudflare/kumo/styles/tailwind`）。业务代码禁止写十六进制、RGB 或 Tailwind 裸色，全部引用 Kumo 语义工具类。

## 颜色选择（Kumo 语义 Token）

```text
是背景？
├─ 底层画布 / 白板 → bg-kumo-canvas
├─ 标题栏 / 侧边导航 → bg-kumo-elevated
├─ 主工作区 / 卡片 / 浮层 → bg-kumo-base
├─ 凹陷轨道 / 媒体占位 → bg-kumo-recessed
└─ 悬停 / 选中浅底 → bg-kumo-tint / bg-kumo-info-tint
是文字？
├─ 标题与强调 → text-kumo-strong
├─ 正文与主信息 → text-kumo-default
├─ 辅助说明 → text-kumo-subtle
└─ 占位与次弱信息 → text-kumo-inactive
是边框与状态？
├─ 常规分隔 / 细线 → border-kumo-line / border-kumo-hairline
├─ 品牌 / 选中 / 焦点 → kumo-brand / ring-kumo-focus
├─ 成功 / 警告 / 危险 → kumo-success / kumo-warning / kumo-danger
```

浅/深色通过 `html[data-mode="light" | "dark"]` 由 Kumo `light-dark()` 自动切换，不在业务层维护第二份色表。

## 字体与间距

- 字体沿用 macOS 系统字体与中文系统字体，离线可用；数量、缩放与尺寸使用 `tabular-nums`。
- 间距、圆角与响应式布局统一使用 Tailwind 4px 栅格与容器查询（`@container`）。
- 根容器 `#root` 设置 `isolation: isolate`，防止内部层叠上下文与 Base UI Portal 弹窗冲突。
- 遵循 `prefers-reduced-motion: reduce` 与粗指针（`pointer-coarse:`）常显规范。
