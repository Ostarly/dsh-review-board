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

## 走查交付验收

- 以阻塞的模拟网关检查真实耗时、取消、超时、空结果、异常和重新授权，核对检查期间没有重复发送。
- 核对画布与清单双向定位、框选两侧主色及差异占比、编辑撤销和保存、切换视图不重算。验证单稿 JSON、跨页面逐稿 ZIP 的文件数、编号、待确认与忽略过滤。

## 对比重构前后

在两个版本分别执行 `E2E_ARTIFACT_DIR=$(mktemp -d) pnpm test:e2e`。使用相同的 Chromium、系统字体和窗口尺寸。对照窄栏、五种视图、定位、五稿平铺、主题、恢复和导出。报告逐项核对编号、两侧坐标、颜色、文案与状态，单独核实动态日期、光标或焦点差异。

## 宿主版本验收

1. 用 `npm view @deepseek-ai/dsh dist-tags --json` 核对 `latest`、`next`、`alpha` 和桌面内置 `@deepseek-ai/dsh-app-boot` 版本。当前基线为 `0.4.0-rc.2`。分别验证 `latest` 与比它新的预览版，相同版本只跑一次。
2. `pnpm test:integration` 按宿主的 `includePrerelease` 规则检查 `engines.dsh`。保留原 0.3 范围及 0.4 早期预览版的边界，断言从 `0.4.0-rc.1` 起完整区间均可通过版本检查。模拟版本号只用于校验清单。
3. 在隔离目录设置独立的 `HOME` 和 `DSH_HOME`，用目标版本的 `dsh plugin --profile web add <插件绝对路径>` 验证安装。普通 CLI 无法管理 Electron 保留的 `desktop` 配置，桌面验收另用应用内插件管理器。用 `evaluatePluginCompatibility(manifest)` 确认无需版本豁免，验证右栏注册、网关模型列表、单次分析和访客拒绝。

### 用指定版本运行 Web 走查

使用满足目标 DSH 版本要求的 Node，在仓库根目录运行以下命令。把 `latest` 换成 `alpha`、`next` 或明确的版本号即可复测其他版本。

```bash
runtime=$(mktemp -d)
npm install --prefix "$runtime" @deepseek-ai/dsh@latest
pnpm test:dsh "$runtime"
```

`test:dsh` 使用该目录安装的 DSH 及独立的临时 Web 配置，检查宿主清单判定、插件安装和右侧栏双图走查。只绑定本机回环地址，使用合成图，不调用外部模型。预期识别 4 组共 6 项差异，其中按钮从 335×48 px 变为 335×40 px。该命令需要 Chromium，独立于离线的 `pnpm verify`。脚本还运行真实 DSH 网关与模拟模型，检查所有者可调用、访客无法调用及单次发送。桌面操作与真实模型质量需单独验收。

## 实际环境验收

使用可共享的合成图，在桌面客户端打开右侧走查 Tab，检查全屏、切换会话、刷新恢复、导出。关闭模型连接后复测本地路径。只在明确授权时用可外发样本做真实模型测试，记录模型、输入和人工判定。模拟网关、实际桌面操作和真实模型效果分别报告，受控用例不能推算生产准确率。
