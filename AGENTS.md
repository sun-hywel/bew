# 素材工作台 (asset-workbench) - Mac 优先的本地素材与思考空间

Electron 45.3.4 + React 19.3.1 + TypeScript 7.0.2 + Vite 8.3.8 + Tailwind CSS 4.3.5 + Kumo UI (@cloudflare/kumo 2.19.1) + Zod 4.6.7 + SQLite (node:sqlite) + pnpm 11.12.0

<directory>
src/main/ - 主进程安全窗口、受控协议、工作空间设置与 SQLite 本地素材库持久化 (0 subdirectories)
src/preload/ - 沙箱预加载唯一桥接层，在 window.desktop 冻结暴露受限业务方法 (0 subdirectories)
src/shared/ - 三进程共享 Zod 契约、会话状态纯函数、内存演示数据与隔离撤销历史 (0 subdirectories)
src/renderer/ - 基于 Kumo UI + Tailwind v4 的桌面工作区 UI、设计系统与浏览器预览入口 (2 subdirectories: public/, src/)
tests/ - 安全策略、会话存储、素材库存储单测及 Electron / Chrome 端到端测试 (0 subdirectories)
scripts/ - macOS 原生 `.app` 与 `.dmg` 打包脚本 (0 subdirectories)
docs/ - 架构决策、安全基线、阶段验收与设计系统文档 (2 subdirectories: design-system/, evidence/)
</directory>

<config>
package.json - 固定依赖版本、构建、测试与打包脚本（typecheck / test / test:web / test:desktop / build / package:mac）
electron.vite.config.ts - main / preload / renderer 三进程构建与本机开发服务配置
vite.browser.config.ts - 127.0.0.1:5174 独立网页预览配置（仅内存运行，无桌面 IPC）
tsconfig.json - 严格类型检查配置，覆盖源码、配置与测试
vitest.config.ts - 单元测试运行配置
playwright.config.ts - 真实 Electron 桌面集成测试配置
playwright.browser.config.ts - 本机 Chrome 后台渲染交互测试配置
pnpm-workspace.yaml - 本地包管理安全配置与版本例外
</config>
