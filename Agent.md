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
│   ├── client/              # Tab、引导入口、顶部按钮及可选 RPC
│   ├── host/                # 模型目录、权限及单次调用
│   ├── core/                # 坐标、差异、元素、分组、复验和视觉协议
│   ├── services/            # 图片、Worker、分析、IndexedDB 和导出
│   ├── features/            # 项目、版本、校准、画布、问题、工作台和 AI 面板
│   ├── shared/              # 通用图标
│   ├── i18n/                # 中英文文案与参数
│   └── styles/              # 按顺序组合的宿主主题样式
└── tests/
    ├── unit/                # 纯逻辑
    ├── integration/         # 跨模块、打包和 Host 契约
    ├── fixtures/            # 合成样例
    └── e2e/                 # Playwright 场景
```

## 开发命令

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm run build        # 生成 lib/client.js，必须提交
pnpm test             # 纯函数单元测试
pnpm run test:e2e     # 浏览器端交互验证
pnpm verify           # 提交前全量校验，构建不一致时失败
```

## DSH 接入约束（当前基线 0.4.0-rc.2）

- 保留 `^0.3.0-rc.4`，从 `0.4.0-rc.1` 起不设版本上限。交付前核对 `@deepseek-ai/dsh` 的 `latest`、较新预览版和桌面内置 `dsh-app-boot`。按[宿主版本验收](docs/TESTING.md#宿主版本验收)分别验证清单、右侧栏走查与网关。只将实测过的版本列为已验证，接口发生变化时补适配和回归用例。

- 客户端只 `require` 共享基座模块（`react`、`react/jsx-runtime`）；禁止 require 任何 `@deepseek-ai/*` Client 包。
- 插件入口注册 Tab 类型：`ctx.sidebarRightTabs.register({ id, kind, title, guide })`，正文注册到 `sidebar.right.pane.tab` 的 keyed slot。
- `ctx.effect` 包裹所有注册与监听；`lib/client.js` 使用 `window.__ModuleLoader__.load({ id, factory })` 包裹。
- 样式只消费 `--dsw-*` 主题变量，不写死主背景/文字颜色；标注框、热图等业务色可使用固定色。
- 不要把凭证、token、API key 写进代码或 commit；开发和测试不得把用户截图上传到外部服务。产品中的单次 AI 调用遵循下方授权要求。
- 不在本目录直接改 `~/.dsh/profiles/*`；桌面版使用 DSH「插件 → 添加插件」，独立 CLI 用 `dsh plugin --profile web add <目录>` 验证 Web 配置。

## 编码与验证纪律

- 先改文档再改实现；改动保持最小、可追溯。
- 纯逻辑放 `src/core/` 或纯报告构造模块，可被 Node 单测直接 import。
- 任何 UI 或交互改动必须重跑 `pnpm run build` 与 E2E；构建产物与源码保持一致。
- 不提交 `node_modules/`、临时截图、调试日志。

- 依赖方向和接口见 [架构](docs/ARCHITECTURE.md)。禁止绕过领域入口、循环引用、组件直接读写 IndexedDB、Host 引入浏览器实现。
- 修改行为先用可复现样本写断言。增加文案同步维护中英文和参数。切换任务后丢弃旧请求并释放资源。
- 维护目标为普通文件与样式 300 行、组件 250 行、函数 80 行。超过 500 行必须说明原因并做拆分评审。不要压行或用通用状态包规避检查。
- 具体检查、评审与交付流程见 [CONTRIBUTING](CONTRIBUTING.md)。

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

- `src/core/review/` 负责测量分组、复验和筛选。容器整体偏移只计一次，保留内部独立偏移、变色和增删。折叠、展开、定位及导出的编号一致。
- `src/features/projects/` 按会话管理项目、页面、实现稿与版本，切换前保存当前稿。`src/services/analysis/` 共用单稿、批量分析。保留旧会话首稿，无需迁移数据库。
- `index.js` 与 `src/host/`、`src/core/vision/` 对接 DSH 视觉服务。默认仅本地。只有用户明确确认接收模型、两张预览和测量范围后才允许单次 AI 分析。禁止批量自动外发和由模型生成精确测量。无视觉模型、超时或拒绝时保留本地结果。
- 验证相同页面、关联位移、复杂文字、多稿切换和刷新、批量导出、复验、未授权零外发、模型异常。受控截图和真实交付稿分开报告。

## 历史范围（V1，仅指最初版本）

- 已实现：双图上传/粘贴/拖放、逻辑宽度校准、并排/叠加/滑动/热图、标尺、取色、手动框选、差异候选问题、确认/忽略/编辑、PNG/Markdown 导出、会话级 IndexedDB 自动保存。
- 未实现（下一阶段）：复用 DSH 视觉模型的 AI 语义走查（需宿主 RPC）、完整版本历史与逐条复验、飞书交付。

*最后更新: 2026-12-30*
