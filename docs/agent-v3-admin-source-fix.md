# Agent v3 后台来源标记修复

本修复基于 `origin/master` 的 `9fd5d7c`，在 sweeper 隔离工作区新建分支 `fix/agent-v3-admin-source`。开始时工作树干净；未修改其他工作区，也未包含 PR39 的其他建议。

## 根因和版本定位

- `87c7ba6a` 引入的后台 `_AI_SOURCE_SQL` / `_SPECIAL_SOURCE_SQL` 只识别 `agent2`。它们同时供 `/admin/tasks` 列表、来源筛选，以及 `/admin/overview` 业务拆分和 Agent 产出统计使用。
- PR38 的 `7a9069d` 引入 v3。`agent_v3/tools/generate.py:execute_single_image_job` 正确写入 `request_meta.source=agent3`；`outfit_change` 也经过这个执行器。v3 特殊品任务正确写入 `special_jobs.source=agent3`。后台消费者没有跟进，故这些任务显示为空来源并落入普通入口筛选。
- `_agent_usage` 仅查询 `agent2_turns`，遗漏 v3 会话、轮次、用户及失败/取消轮次，导致每轮出图口径也不完整。
- 额外追踪发现，共用 `/ai-image/retry` 在重新构造元数据时丢掉 `source` 和 Agent 会话/轮次/工具调用关联。这个问题也影响 v2，并不是 v3 生产者漏写来源。

只读生产验证（2026-12-07，SQLite URI `mode=ro` 加 `query_only=ON`）：最近 5 天的 `ai_image_jobs` 来源计数为未填写 156、`agent2` 159、`agent3` 23。抽样最多 4 条 v3 元数据，不读取 prompt、用户消息或图片；例如任务 `d14bac9c…` 为 `done / sub2api / gpt-image-2.6 / source=agent3 / recovery.phase=done`，旧 SQL 的来源返回 `""`。全部显式重试父子关联的只读汇总是 13 条“子来源空、父来源空”，未发现父来源为 Agent 的历史重试记录。

## 修复范围与兼容策略

- 用一个共用 SQL 来源判定生成生图/特殊品的读时投影：`agent2`、`agent3` 都投影为现有 API 口径 `source=agent`。存储中的真实版本保持原样，详情仍返回真实 `agent2` 或 `agent3`，没有伪装成 v2。
- 总览合并实际存在的 v2/v3 轮次表。会话按版本区分，使用人数跨版本去重。任务仍按原任务表的一条记录计一次，不从 artifact 或日志再加一次。
- 重试在持久化和即时执行两处都继承显式的 `source / session_id / turn_id / tool_call_id`；后台恢复继续从这份元数据执行。
- 具有真实 `source=agent3` 的现存记录立即通过读取兼容，不需要回填数据库。空、未知或无效来源保持原口径；不根据 prompt、模型或单独的 session/turn ID 猜测版本。完全缺来源的历史任务无法据此恢复标记。
- 未改计价、扣费、配额、provider 选择或路由。成功操作日志仍沿用原有 `ai_image + job_id`；后台标记来自任务元数据，不来自日志文本。v3 LLM 用量原本已记录 `source=agent3`、真实 provider/model，费用中心和配额查询也没有仅限 v2 的来源条件；用户上下文由 `usage_user_scope` 传递，因此无需修改这些路径。

## API 与页面证据

临时库通过实际 FastAPI HTTP 入口 `/admin/tasks`、`/admin/tasks/{type}/{id}`、`/admin/overview` 验证：

| 记录 | 原始来源 | 修复前列表来源 | 修复后列表来源 | 详情原始来源 |
| --- | --- | --- | --- | --- |
| v2-existing | agent2 | agent | agent | agent2 |
| v3-existing | agent3 | 空 | agent | agent3 |
| v3-new | agent3 | 空 | agent | agent3 |
| ordinary | 空 | 空 | 空 | 空 |

浏览器在 `127.0.0.1:18766` 的独立临时库页面加载仓库真实 `AdminPage.jsx`、`Icons.jsx`、`api.js`，调用实际后台列表/总览/详情 handler；没有启动生产 lifespan、恢复循环或服务探测。DOM 实测全部来源 4 行中 v2/v3 三行各一个 Agent badge，普通行零个；选择“Agent 模式”后 3 行、每行 1 个 badge；选择“普通入口”后仅 ordinary 一行、零个 badge。页面同时保留 APIMart、Tuzi、Sub2API 的实际渠道展示。

## 回归命令和结果

所有命令都在隔离工作区执行，复用生产 checkout 的 Python 可执行文件。临时 DB 和模拟 provider 不消耗生图费用。

```powershell
& D:/design-tool/.venv/Scripts/python.exe -m unittest backend.tests.test_admin_agent_source backend.tests.test_admin_console backend.tests.test_admin_cost_center backend.tests.test_usage_quota backend.tests.test_job_recovery -v
# Ran 103 tests; OK

& D:/design-tool/.venv/Scripts/python.exe -m unittest discover -s backend/tests -p 'test_agent_v3*.py' -v
# Ran 34 tests; OK

& D:/design-tool/.venv/Scripts/python.exe -m unittest discover -s backend/tests -p 'test_agent2*.py' -v
# Ran 270 tests; OK

git diff --check
# 通过
```

新增回归覆盖历史直接入库记录、新记录重复保存、v2/v3/普通/未知/损坏 JSON、特殊品来源保持、来源+provider 联合筛选、分页、取消状态统计、v3-only/v2-only/无轮次表、跨版本同名会话和同用户去重、测试账号排除、artifact 不重复计数。

真实 v3 generate_image 和 outfit_change 工具经过共用执行器及模拟 HTTP provider 后进入后台消费者。共用恢复测试覆盖 auto、Sub2API、APIMart、Tuzi、Adobe2API，多个模型、v2/v3/普通来源、已受理任务只轮询不重新 POST，以及立即重试和重试任务在执行前重启的来源保留。

v3 合集首轮暴露既有 contract 测试在 mock 生效时导入 image_ops，导致其保存了临时执行器引用。新增集成测试显式绑定真实执行器后，合集 34 项通过；未为此更改业务逻辑。

## 交付限制

- 没有依赖或 schema 变化，没有数据迁移；没有修改生产数据、生产文件、路由配置或服务进程。
- 未改 `frontend/src` 或 canvas，无需重建前端/canvas。页面验证使用现有组件，不增加前端硬编码标签。
- 未进行真实付费 provider 端到端测试；没有上线后验收。
- PR 交回协调方后，必须由独立 PR 评审 bot 审核最终 head SHA；若再修改必须重审。当前工作不合并、不发布，最终 SHA 以 PR head 为准。
