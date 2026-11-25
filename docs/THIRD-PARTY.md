# 第三方与演示资源

## shadcn/ui

2026-11-18 按用户最新指令，从官方 base-nova 注册表取得以下源码作为起点，改用 Base UI 1.9.0。保留原语组合、render 与状态接口，删去未用 API；图标改为本地 Lucide；外观收敛到产品 token + components.css。Vercel / Geist 仅为视觉方向，未复制品牌或下载字体。此前 new-york-v4 / Radix 实现已被替换。

- button: https://ui.shadcn.com/r/styles/base-nova/button.json
  - 注册表 JSON SHA-256: 9ba7e870178813f0552b818a913a2792fb500c779e36395740b4973e3025d427
- badge: https://ui.shadcn.com/r/styles/base-nova/badge.json
  - 注册表 JSON SHA-256: ccc20021cdcbf0fb23c0d4d28f1da4adde8e51ba59f4b11dd2722ed97a5ee3a4
- dialog: https://ui.shadcn.com/r/styles/base-nova/dialog.json
  - 注册表 JSON SHA-256: 40fc321d25eb9590d07db54b00d9bc1a74274a549aa06d5915a34ba302ed8b94
- tooltip: https://ui.shadcn.com/r/styles/base-nova/tooltip.json
  - 注册表 JSON SHA-256: 2f55867faecee2d3616cfd8c6a80b538909a21e62fdfa2788b1ead56093e5395
- dropdown-menu: https://ui.shadcn.com/r/styles/base-nova/dropdown-menu.json
  - 注册表 JSON SHA-256: 335c59dba30145f434a9cc9ccb0438a3c5e2afe857fc11b029de1ecb415224d7
- tabs: https://ui.shadcn.com/r/styles/base-nova/tabs.json
  - 注册表 JSON SHA-256: b4552a0329dd9a6e2bfaf03405c133874df5a4930c7bb3dd84c9ab5c45b89402
- input: https://ui.shadcn.com/r/styles/base-nova/input.json
  - 注册表 JSON SHA-256: bbad1bba130ac9750a61844eeb8f043e8a710846e07689fa85398b80a46c2741
- textarea: https://ui.shadcn.com/r/styles/base-nova/textarea.json
  - 注册表 JSON SHA-256: 8f01f6bc4ee556263bae7644e8b527022fa77ff203f33a258bb47142ef7d9c81

### 官方许可文本

MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## 设计系统展示参考

2026-11-18 实际浏览 https://kumo-ui.com/ 与 https://kumo-ui.com/components/button/，参考分类侧栏、搜索、交互画廊、预览/代码、API 和章节导航的信息结构。未安装 Kumo 包，未复制其源码或品牌资产；外观继续由产品 Vercel 风格 token 与组件皮肤定义。

## 演示照片

从用户 v2.2 ZIP 中 index.html 的 __PHOTOS 字段按原字节解码；原型说明声明 Unsplash License。本阶段用于本地演示，未完成逐图来源和再分发核验；不得据此认定商业制品素材审计通过。发布前替换或补齐证据。字体使用系统栈。图标按实际安装包许可证核对。

完整安装包与传递依赖清单见 licenses.json；未集成白板引擎。


## 实际安装核对（2026-11-18）

`pnpm licenses list --json` 的完整清单在 licenses.json；从实际包根目录 LICENSE / LICENCE / NOTICE / COPYING 收集的原文在 THIRD-PARTY-NOTICES.txt。清单包括开发工具，不等于最终发行包依赖清单。许可证声明与文本不能替代将来的发行物审计。

- React / React DOM 19.3.1、@base-ui/react 1.9.0、Zod 4.6.7、Tailwind 4.3.5、Electron 45.3.4：包声明 MIT，已读取对应文本。
- lucide-react 1.75.0：ISC；其 LICENSE 另包含衍生自 Feather 的图标 MIT 声明，两段均须保留。不能统称所有依赖为 MIT。
- class-variance-authority 0.7.1：Apache-2.0，保留许可及适用声明。
- lightningcss / lightningcss-darwin-arm64 1.33.0：MPL-2.0，当前为构建工具，未修改；发行前按实际打包物检查 MPL 文件义务，不能把“开发依赖”当自动豁免。
- caniuse-lite：CC-BY-4.0 数据；graceful-fs：BlueOak-1.0.0；其余含 ISC / BSD-3-Clause / 0BSD / Apache-2.0，详见完整清单及文本。
- 尚未集成或选定生产白板引擎，不包含 tldraw 商用授权结论。
- 演示照片仅从用户原型的内嵌 JPEG 提取并本地运行，未向外发送；未逐张核实摄影者、许可与再分发链。产品内权利统一标未知。公开分发前应替换为权利已核验的素材，或补齐授权与署名。
- Electron 二进制内 Chromium 等第三方声明须随将来的发行包核验和保留；本阶段没有安装包、签名、公证或发布。

许可证文本缺口（实际安装包根目录检查）：@rolldown/binding-darwin-arm64、@tailwindcss/oxide-wasm32-wasi 未提供独立许可文件；包声明与完整清单见 licenses.json。最终 Electron/Chromium 附带声明仍须在发行 gate 核验，不将生成清单称作商用合规已验收。
