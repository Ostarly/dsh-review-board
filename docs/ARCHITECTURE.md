# 运行架构

`index.js` 提供 Host 入口。`src/client` 注册 DSH Tab、样式和可选 connection。两端通过 `uiReview/models` 与 `uiReview/inspect` 通信。缺少模型或连接时，图片对比仍能独立运行。

## 允许的依赖

- `host` 仅使用 Host API 与 `core/vision`。打包时保留 Host 可达源码。不得引用 React、浏览器服务或客户端配置。
- `client` 组装插件，`features` 编排业务。项目层选择版本，工作台绑定一个稿件。上传、指针、问题编辑与 AI 请求分别由功能模块管理。跨领域引用 `index.js` 或 `index.jsx` 的命名导出，内部文件只供同领域使用。
- `services` 封装分析调度、Worker、图片、存储和报告。`services/versions` 负责版本键、导入、批量检测和跨页导出，单稿与批量共用 `services/analysis` 和 `core/review`。上层传参数和回调，服务不反向引用组件。
- `core` 在 Node 可独立加载，负责几何、像素、元素、分组、复验和协议。`i18n` 提供纯数据和插值，`shared` 放通用视图，`styles` 按顺序组合 CSS 文本。禁止循环依赖。

## 一次走查

1. `Board` 读取会话目录，按版本挂载 `ReviewPanel`。恢复图片后再允许自动保存。切换前等待当前快照写入。
2. 工作台按逻辑宽度建立布局。`analyze` 栅格化后交给 runner，Worker 与主线程回退都调用 `computeDiff`。结果经 `groupIssues`、复检合并后才进入问题列表。
3. 画布和导出共用完整列表编号。显示过滤、焦点和子框只影响当前视图。手动编辑在新快照里保存。
4. 版本切换或卸载时释放位图、临时 URL、定时器、监听器与 Worker。过期请求不得写入新稿。平铺预览单独持有 URL，批量任务逐稿解码并在 finally 中释放。

## 构建边界

批量导出由 `services/versions` 逐稿读取已走查数据，`services/export` 负责格式和打包。只有导出服务中的 `archive.js` 可引入 `fflate`，构建时内联 ZIP 逻辑，不向宿主索取额外模块。

esbuild 先把 Worker 编成内联脚本，再生成浏览器 factory。运行时仅向宿主索取 React 与 JSX runtime。`pnpm verify` 在内存中重建并核对文件，检查 npm 包是否包含运行入口及其依赖。
