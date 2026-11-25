# 阶段 1 安全边界

Electron main 持有受控桌面能力；preload 只暴露 health / readWorkspace / saveWorkspace。renderer 不访问 fs、SQL、shell 或通用 invoke。所有外来参数按共享 schema 校验；调用必须来自当前窗口主 frame 和可信应用来源。

生产资源从受控 workbench 协议加载，仅允许构建目录中已枚举的普通文件；拒绝越界、符号链接、未知 host 和未知资源。阶段 1 的图片为固定演示资源，不支持任意本地素材路径。

窗口启用 contextIsolation、sandbox、webSecurity，关闭 nodeIntegration；拒绝新窗口、远程导航、webview、下载和权限请求。生产 CSP 禁止远程连接及内联脚本；开发仅额外允许明确的本机开发服务。渲染层传业务状态，不传文件路径。

工作空间 JSON 仅保存主题、导航、分栏与会话。主进程使用固定路径、受限格式、单写队列和临时文件替换；失败不显示已保存。损坏/高版本文件不覆盖。它不是素材数据库、备份或阶段 2 提交协议。

无登录、云服务、遥测、AI 请求、外链自动打开、Eagle 访问、签名或公证上传。

网页预览为独立 Vite 开发入口，仅监听 127.0.0.1:5174 并支持热更新；显式开发开关且 DEV=true 才允许无 DesktopAPI 进入。health=null、不提供假 IPC、禁用设置保存、不用浏览器存储；设置区明确未连接桌面能力。Electron 的 CSP、来源白名单、preload 和生产行为保持原样；网页结果不作为原生能力或发行安全验收。
