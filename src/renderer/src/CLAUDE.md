# renderer/src/
> L2 | 父级: ../CLAUDE.md

成员清单
- main.tsx：React 挂载与受控根错误边界。
- App.tsx：桌面加载/失败/临时浏览与显式开发网页预览装配；无桌面能力不报连接成功。
- env.d.ts：只声明 window.desktop 的最小业务 API。
- components/：业务工作区和基础组件，见 components/CLAUDE.md。
- hooks/：工作空间、演示命令与键盘路由，见 hooks/CLAUDE.md。
- lib/：className 合并与视图工具，见 lib/CLAUDE.md。
- styles/：语义 token、Base UI 控件皮肤、工作区及设计系统文档布局，见 styles/CLAUDE.md。

内容共享、会话独立；所有基础控件来自 components/ui。展示页与产品复用同一组件和 token，不制造第二套皮肤。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
