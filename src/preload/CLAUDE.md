# preload/
> L2 | 父级: ../../CLAUDE.md

成员清单
- index.ts：contextBridge 的冻结业务 API；固定通道，不暴露 Electron 对象或通用 invoke。

仅导入类型及 Electron 沙箱允许的能力；构建为 CommonJS preload。参数最终由 main 校验。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
