# renderer/
> L2 | 父级: ../../CLAUDE.md

成员清单
- index.html：本地页面入口，不含内联执行脚本。
- src/：设计系统、工作区组件、hooks 与界面样式，见 src/CLAUDE.md。
- public/demo/：从用户 v2.2 原型读取的固定演示照片；非真实库，商用分发另核权利。

renderer 仅用 window.desktop 固定 API；无 Node / fs / 数据库能力。一切界面颜色与基础组件必须来自设计系统；素材自身颜色不属于界面 token。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
