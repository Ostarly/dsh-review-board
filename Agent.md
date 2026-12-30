# Agent.md — DSH UI Review

独立 DSH Client Plugin 项目：在 DSH 右侧面板中对比设计稿与开发截图，完成校准、叠加/滑动/热图、测量、问题确认与报告导出。零 Figma MCP 依赖。

## 目录结构

```
dsh-ui-review/
├── Agent.md                 # 本文件
├── README.md                # 使用说明与安装步骤
├── package.json             # DSH bundle / client manifest
├── cordis.patch.yml         # Host 行插入补丁
├── index.js                 # Host 视觉模型目录、权限和单次调用
├── lib/client.js            # 构建产物（已提交，DSH 实际加载）
├── locale/{zh,en}.json      # 插件管理器显示元数据
├── icon.svg                 # 插件图标（原创几何）
├── docs/                    # 技术方案
├── scripts/build.mjs        # esbuild 打包为 __ModuleLoader__ factory
├── src/
│   ├── client-entry.jsx     # 注册 Tab / 引导入口 / 顶部按钮
│   ├── panel.jsx            # 走查工作台 React 组件
│   ├── geometry.js          # 逻辑尺寸、校准、坐标映射（纯函数）
│   ├── diff.js              # 有效交集、像素热图、未解释差异
│   ├── elements.js          # 两侧独立提取轮廓、文字行配对与测量
│   ├── annotations.js       # 根据测量项生成中英文注释
│   ├── diff-worker.js       # Web Worker 入口
│   ├── report.js            # Markdown 报告与导出数据（纯函数）
│   ├── storage.js           # IndexedDB 自动保存
│   ├── image-utils.js       # 图片加载、像素采样等浏览器工具
│   ├── locales.js           # zh/en 文案
│   ├── icons.jsx            # 内联 SVG 图标
│   └── styles.css           # 仅使用 --dsw-alias-* 主题 token
└── tests/
    ├── unit.test.mjs        # Node 内置测试运行器
    └── e2e.mjs              # Playwright 浏览器走查全流程
```

## 开发命令

```bash
pnpm install
pnpm run build        # 生成 lib/client.js，必须提交
pnpm test             # 纯函数单元测试
pnpm run test:e2e     # 浏览器端交互验证（需本机 Playwright）
```

## DSH 接入约束（0.3.0-rc.4 已核对）

- 客户端只 `require` 共享基座模块（`react`、`react/jsx-runtime`）；禁止 require 任何 `@deepseek-ai/*` Client 包。
- 插件入口注册 Tab 类型：`ctx.sidebarRightTabs.register({ id, kind, title, guide })`，正文注册到 `sidebar.right.pane.tab` 的 keyed slot。
- `ctx.effect` 包裹所有注册与监听；`lib/client.js` 使用 `window.__ModuleLoader__.load({ id, factory })` 包裹。
- 样式只消费 `--dsw-*` 主题变量，不写死主背景/文字颜色；标注框、热图等业务色可使用固定色。
- 不要把凭证、token、API key 写进代码或 commit；开发和测试不得把用户截图上传到外部服务。产品中的单次 AI 调用遵循下方授权要求。
- 不在本目录直接改 `~/.dsh/profiles/*`；安装使用 DSH「插件 → 添加插件」或官方 `dsh plugin --profile desktop add <目录>`。

## 编码与验证纪律

- 先改文档再改实现；改动保持最小、可追溯。
- 纯逻辑放 `geometry.js` / `diff.js` / `report.js`，可被 Node 单测直接 import。
- 任何 UI 或交互改动必须重跑 `pnpm run build` 与 E2E；构建产物与源码保持一致。
- 不提交 `node_modules/`、临时截图、调试日志。

## Git 工作流（强制）

- `main` 不允许直接推送。后续所有改动必须走：新建分支 → commit → push 分支 → 创建 PR → 开启 auto-merge 合入。
- 分支命名：`feat/...`、`fix/...`、`docs/...`、`refactor/...`。
- PR 默认 squash merge；开启 auto-merge 后不绕过规则手动直推 `main`。
- auto-merge 失败、CI 不通过或存在冲突时，停留在 PR 上处理，不得改为直推 `main`。
- Commit 规范：`<type>(<scope>): <subject>`，type 取 `feat|fix|refactor|docs|test|chore`，subject ≤50 字符；提交前确认。

## 走查质量门槛

- 用已知位置、尺寸、颜色、增删的样本验证两侧独立包围盒和注释，不以检测数量代替正确性。
- 热图不等于问题框。仅报告可见边界/采样色，未匹配区域不推断 CSS；不比较画布补白。
- 验证真实字体、重复卡片、无变化、窄栏、导出与复检；不提交用户截图。

## 多稿与语义走查验收

- `src/review.js` 负责测量分组、复验和筛选。容器整体偏移只计一次，保留内部独立偏移、变色和增删。折叠、展开、定位及导出的编号一致。
- `src/board.jsx` 按会话管理项目、页面、实现稿与版本，切换前保存当前稿。`src/analysis.js` 共用单稿、批量分析。保留旧会话首稿，无需迁移数据库。
- `index.js` 与 `src/vision.js` 对接 DSH 视觉服务。默认仅本地。只有用户明确确认接收模型、两张预览和测量范围后才允许单次 AI 分析。禁止批量自动外发和由模型生成精确测量。无视觉模型、超时或拒绝时保留本地结果。
- 验证相同页面、关联位移、复杂文字、多稿切换和刷新、批量导出、复验、未授权零外发、模型异常。受控截图和真实交付稿分开报告。

## 历史范围（V1，仅指最初版本）

- 已实现：双图上传/粘贴/拖放、逻辑宽度校准、并排/叠加/滑动/热图、标尺、取色、手动框选、差异候选问题、确认/忽略/编辑、PNG/Markdown 导出、会话级 IndexedDB 自动保存。
- 未实现（下一阶段）：复用 DSH 视觉模型的 AI 语义走查（需宿主 RPC）、完整版本历史与逐条复验、飞书交付。

*最后更新: 2026-12-30*
