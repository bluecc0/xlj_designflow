# Agent v3 共用参考图与执行回执修复验收

## 状态和范围

2026-12-07 在隔离工作区 sweeper 实施。工作树最初干净，从最新 `origin/master` 的 `4c49e3615ab6feb914da9cf61914087faea36398` 新建 `fix/agent-v3-reference-receipts`；没有向已合并的 PR #38 功能分支提交。

本阶段仅提交修复和测试，未合并、未发布、未重启生产，未重放历史业务任务。生产仅用 Git、SQLite `mode=ro` 和 `/health` 只读核实；没有安装依赖。生产当前 HEAD 与上述基线一致，健康检查正常；核实时活动 image jobs 和 running Agent v3 turns 都为 0。这是当时快照，不替代正式发布前检查。

## 独立复现与影响

- 生产历史会话的上传事件记录了 5 张用户图片。4 个完成的 Sub2API / GPT Image 2.6 任务，在 jobs 表里 `reference_count` 均为 1；其持久化参考图 ID 与 `generate.compiled` 中的 4 张动作图一一对应，没有用户上传的 5 张图。原 `tool.finished` 只有 index、label、id、url、model，没有实际参考图字段。
- 在修改实现前运行新增最小测试 `test_five_shared_plus_one_pose_are_six_ordered_references`，预期 6 个有序 ID，实际仅得到单张动作图，测试失败。修改后同一断言通过。复现只使用临时生成的色块图片、临时 DB 和临时输出。
- 根因是 compiler 的 `item_refs = item_references or shared_references` 将单张参考图当成覆盖，而工具说明将顶层定义为“整批共用”。影响所有 Agent v3 模型中同时填写共用与单图 references 的批量或单张请求；模型、商品、背景等共同约束可全部消失。不是所有生图都会丢图；仅共用或仅单图的调用此前正常。
- 回执缺少编译后输入事实，让后续模型只能猜测；成功生成代表供应商返回了图片，不能据此证明采用了用户全部素材。本次同时修复图像输入与可核实回执，不能保证生成模型的视觉一致性。

## 最终行为

1. 顺序为共用 references 在前、单图 references 在后，再用原 `_merge_references` 按 ID 去重。保留首次出现的角色，合并备注与 `isolate_pose` 标记，保持原去重规则。返修原图、角色卡仍按既有规则加入，并在全部合并去重后检查模型参考图上限。
2. 顶层图明确对每张生效。不需要某张使用共用图时，将该图放到需要它的各单图列表中；没有新增猜测式开关。
3. 每张成功/失败/待完成回执增加 `reference_image_ids`、`reference_count`、`isolated_reference_image_ids`，来自持久化执行 job 的编译后输入。IDs 按输入槽位排列；count 是实际图像槽位数。ID 指源资产，隔离字段说明哪些源图以动作隔离衍生版本发送，不能解读为原始字节。
4. 元数据和公开产物事件保留同样事实，最近工作区事实会重新注入模型，便于重启、恢复和历史压缩后的自查。没有返回磁盘路径、图片数据或凭据。
5. `null` 字段表示来源不可知；单个 `null` ID 槽位表示无稳定资产 ID 的输入，例如 SKU 库图片。数量不会因这些图没有 ID 而少报。旧记录来源不完整时不会伪造空列表。失败/待完成回执描述执行输入，不声称供应商已受理。
6. 幂等重复提交从原 job 读取来源，不用本轮重新编译入参冒充原任务；尚未落 job 的 claim 明确返回未知。排队恢复读取原缓存，已受理任务只轮询，完成补回事件使用原 job 事实。普通聊天的 `/ai-image/retry` 是独立入口，当前 Agent v3 工具没有调用它，本次没有改变它的路由或历史任务。
7. `outfit_change` 共用执行器并保留回执字段，无 ID 库输入按槽位标为 null。既有非生成图操作保持原返回格式兼容。
8. 发现并修复 pose cache 的额外失真：隔离失败缓存原字节后，下次读取生成不同 bytes 对象，原先以对象身份比较误标为已隔离；改为内容比较，失败和无变化均不误报。
9. KIE 实际只支持 8 张，但旧适配器会把 9 张默默截成 8 张。现改为上传/付费提交前拒绝超限，所有支持 9 张的其他线路仍保留完整输入。若 9 张 Nano Banana Pro 请求回退到 KIE，该线路会失败，不会用缺图成功冒充完整交付。这是有意的行为变化。

## 脱敏模拟回执

下面只是被拦截的测试执行示例，不是现网交付：

```json
{
  "index": 0,
  "label": "Lookbook 01",
  "id": "img_simulated_output",
  "url": "/ai-images/simulated.png",
  "model": "gpt-image-2.6",
  "reference_image_ids": ["img_model", "img_product_a", "img_product_b", "img_product_c", "img_product_d", "img_pose_a"],
  "reference_count": 6,
  "isolated_reference_image_ids": ["img_pose_a"]
}
```

## 实际验证

解释器：`D:/design-tool/.venv/Scripts/python.exe`，事先核实 pydantic_ai、Pillow、FastAPI 可导入。下列测试全部通过；生产解释器只用来运行隔离测试，没有在生产安装包。

```powershell
& D:/design-tool/.venv/Scripts/python.exe -m unittest backend.tests.test_agent_v3_reference_delivery backend.tests.test_agent_v3_contracts backend.tests.test_agent_v3_runtime_and_routes backend.tests.test_job_recovery backend.tests.test_kie_nano_banana_pro backend.tests.test_price_check -v
# 146 tests, 18.265s, OK

& D:/design-tool/.venv/Scripts/python.exe -m unittest discover -s backend/tests -p 'test_agent2*.py' -v
# 270 tests, 22.517s, OK

git diff --check
# passed
```

新增 10 个参考图交付测试覆盖：5+1=6、有序去重、重叠角色/备注/隔离、仅共用、仅单图、空列表、不同动作不串图、角色卡/返修补图后的上限、返修版本不变、隔离成功/失败/无变化及缓存、真实工具到实际 Sub2API multipart HTTP 提交、持久化缓存、trace/工具回执一致、排队缓存恢复、已受理轮询、幂等回执、失败/超时/未知来源、模型下一轮及 OpenAI 消息适配器读到精确 ID/张数。HTTP 全部 MockTransport 拦截，供应商下载也 mock；没有付费请求。另有 KIE 9 张超限不上传、不提交的回归。

测试日志在执行机器的 `%TEMP%/agent-v3-reference-regression.log`、`%TEMP%/agent-v3-reference-agent2.log`。没有改 frontend 或 canvas，故未重建。依赖、配置和数据库 schema 均未变；没有迁移或历史数据补写。

## 待执行的安全发布和回滚方案

以下只是方案，由协调方审核 PR、安排发布，本 worker 本阶段不执行。

1. 审核最终 head、检查状态和评论，合并到 master 后记录目标 SHA。先在隔离环境再次确认目标提交可导入，保持已验证代码版本。禁止把原 PR #38 已合并功能分支当成发布源。
2. 发布窗口重新检查生产 `/health`、Git HEAD/status、真实本地 diff，以及 DB 中运行中的 v2/v3 turns、image jobs、compose/special compose 等业务队列和进程内活动任务。任一仍在执行则延期；没有业务空档就不通过热 reload 强行更新。保留用户未提交修改，真实改动冲突时停止并报告。
3. 在 `D:/design-tool-backups/pre-agent-v3-reference-<YYYYMMDD-HHMMSS>/` 保存 HEAD、status、含二进制的本地 patch、SQLite 在线 `Connection.backup()` 的 jobs.db、当前 `frontend/index.html`、`frontend/compiled/`、`editor-canvas/dist/`。不要普通复制 WAL 活库。检查所有必需文件、大小以及备份 DB 的 `PRAGMA quick_check`。
4. 确认目标只包含已审核提交后，在空档对生产执行 `git pull --ff-only origin master`。如遇真实本地改动冲突则停止；不得 reset 清理。仅在确认纯 CRLF 噪声且逐文件匹配备份后才能处理该噪声。本 PR 不需安装依赖或重建资产；backend 变化会触发现有 uvicorn reload，不额外重启。
5. 验证健康端点、无启动/import 错误、`/ui` 和其引用的现有 bundle 均返回 200。先用隔离 DB/输出和 mock provider 在发布提交跑参考图测试；现网确需真实验证时使用专用测试身份及获批的小量测试，不操作历史 admin 任务或其额度。验证一次 5 张共同图 + 每张各 1 动作图，核对实际提交、job count、compiled trace、回执和后续模型自查均为各自的 6 张；验证姿态隔离字段及恢复补回。通过后才标为“已发布且现网验证通过”。
6. 任何健康、输入或回执回归立即停止新验证并回滚：确认业务空档且没有新增未备份本地改动后，恢复备份 HEAD 对应代码和原 built assets，验证健康/UI/日志。若有新真实本地改动，先保全 diff 并由发布负责人处理，不能用 reset 覆盖。本 PR 无 schema/data migration，保留当前 jobs.db 及业务新结果；只有确认迁移损坏才停服务用在线备份恢复 DB，并处理 WAL/SHM。本次无需 DB 恢复。

已完成的是可审核代码和隔离回归；待完成的是 PR 审核/合并、正式发布及现网专用身份复测。历史缺图结果不会被本补丁重写，也不自动付费重生成。
