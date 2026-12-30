# 会话、版本与证据

IndexedDB `presence-ui-review` 维持 v1。`tasks` 按 `sessionId` 存储，`images` 按 `key` 存储。下表中的数组用 `JSON.stringify` 编码。

| 记录 | 键 |
| --- | --- |
| 目录 | `['ui-review-board', sessionId]` |
| 首稿 | 原始 `sessionId` |
| 其他稿 | `['ui-review-version', sessionId, id]` |
| 图片 | 版本键加 `:design` 或 `:actual` |

目录记录的 `board` 保存 `active` 和 `projects → pages → versions`。没有目录的旧任务按首稿打开。新增实现稿与目录在同一事务提交。图片只持久化 Blob、名称、类型、宽高和标识信息，不写临时 URL 或位图。写入失败后不能把失败的图片视作已保存。

任务包含校准、视图、导出偏好、`issues`、`dismissed`、`designId` 与 `checked`。`useTask` 管理当前版本的状态。复检过程中仍可编辑或删除问题，计算返回时须用最新的 `issues` 和 `dismissed` 一起合并，并在同一次更新中标记 `checked`。

`useSession` 恢复后按顺序写入快照，仅在事务成功后更新图片基准。读取数据库失败时禁止用空白状态覆盖旧记录。单侧图片解码失败时仍可恢复另一侧。切换前等待 `flush`，写入失败时停留在当前稿。清空只作用于当前版本。

问题组通过 `details` 保存各项证据。`signature` 使用区域、变化类型和颜色，语言切换不改变测量身份。复检时保留匹配证据的确认和编辑，再过滤删除记录。忽略项允许恢复，默认导出只收已确认项。

复验只比较同底稿、同校准且已检测的相邻版本。按区域重叠和类别或标签一对一匹配，签名用于区分相同和变化。未再检出仍需人工复核。
