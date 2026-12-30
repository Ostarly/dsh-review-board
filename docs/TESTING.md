# 验证指南

在仓库根目录执行。`pnpm build` 会更新提交用的客户端，`pnpm verify` 只核对构建结果并运行以下检查。

| 命令 | 重点 |
| --- | --- |
| `pnpm lint` | 静态错误、未定义或未使用的名称、复杂度 |
| `pnpm format:check` | 源码、样式、脚本及测试格式 |
| `pnpm check:architecture` | 分层、领域入口、循环、体量及双语键和参数 |
| `pnpm test` | 坐标、配对、分组、复验、报告和协议 |
| `pnpm check:build` | 在内存中重建客户端，逐字节核对 `lib/client.js`，不覆盖文件 |
| `pnpm test:integration` | 快照事务、复检合并、模拟 Host、打包契约和 README 本地链接 |
| `pnpm test:e2e` | Chromium 加载实际 bundle，在模拟 DSH 中操作 |

E2E 默认输出到 `/tmp/dsh-ui-review-e2e`，可用 `E2E_ARTIFACT_DIR` 覆盖。测试按业务流程隔离浏览器上下文。多稿流程会暂缓一次 Worker 请求，在检测期间删除问题，再放行请求并核对问题数量，随后复测单稿、五稿批量和切页恢复。任何检测失败消息都应使对应成功用例失败。

## 对比重构前后

在两个版本分别执行 `E2E_ARTIFACT_DIR=$(mktemp -d) pnpm test:e2e`。使用相同的 Chromium、系统字体和窗口尺寸。对照窄栏、五种视图、定位、五稿平铺、主题、恢复和导出。报告逐项核对编号、两侧坐标、颜色、文案与状态，单独核实动态日期、光标或焦点差异。

## 宿主版本验收

1. 用 `npm view @deepseek-ai/dsh dist-tags.latest` 查询当前发行版，核对目标环境 `dsh --version` 和内置 `@deepseek-ai/dsh-app-boot` 的版本。当前基线为 `0.4.0-rc.2`。
2. `pnpm test:integration` 按宿主的 `includePrerelease` 规则检查 `engines.dsh`。升级基线时补充新版案例，保留旧版兼容与不支持版本的断言。
3. 在隔离目录设置独立的 `HOME` 和 `DSH_HOME`，用目标版本的 `dsh plugin --profile web add <插件绝对路径>` 验证安装。普通 CLI 无法管理 Electron 保留的 `desktop` 配置，桌面验收另用应用内插件管理器。用 `evaluatePluginCompatibility(manifest)` 确认无需版本豁免，验证右栏注册、网关模型列表、单次分析和访客拒绝。

## 实际环境验收

使用可共享的合成图，在桌面客户端打开右侧走查 Tab，检查全屏、切换会话、刷新恢复、导出。关闭模型连接后复测本地路径。只在明确授权时用可外发样本做真实模型测试，记录模型、输入和人工判定。模拟网关、实际桌面操作和真实模型效果分别报告，受控用例不能推算生产准确率。
