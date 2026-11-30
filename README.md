# DesignFlow

DesignFlow 是面向电商设计生产的本地 Web 工具：通过对话、Penpot 模板、本地产品图库和 AI 生图，生成商品海报、特殊品多画板结果和可继续编辑的无限画布素材。

正式入口：`http://localhost:8000/ui`。仓库：[bluecc0/xlj_designflow](https://github.com/bluecc0/xlj_designflow)

## 维护原则

1. 区分源码、构建产物和运行数据。源码需要提交，运行数据、密钥和本机日志不能提交。
2. 主 UI 和画布（`editor-canvas`）是独立构建目标，改哪一边就重建哪一边。
3. `8000` 是正式入口；`8003` 只用于隔离测试，不应作为正式用户入口。
4. 8000 和 8003 不得同时写同一个 SQLite 文件。`jobs.db` 不通过 Git 同步。
5. 构建成功不等于运行时安全。前端改动还要做 bundle 语法、`no-undef` 和浏览器关键路径检查。
6. 本文件记录维护约定，`KNOWLEDGE.md` 记录当前产品行为和用户操作。

## 架构和目录

| 目录/文件 | 维护职责 |
|---|---|
| `backend/` | FastAPI、业务流程、任务轮询和 SQLite |
| `backend/main.py` | 路由、认证、静态挂载、后台任务 |
| `backend/job_store.py` | 任务、会话、快照、账号、审计和备份 |
| `backend/compose.py` | 普通 Penpot 合成 |
| `backend/special_compose.py` | 普通特殊品合成 |
| `backend/special_compose_full.py` | 完整特殊品合成，支持场景图 |
| `backend/ai_image.py` | 生图适配器和智能路由 |
| `frontend/src/` | 主 UI JSX 源码 |
| `frontend/build.py` | JSX 编译和内容哈希 bundle 生成器 |
| `frontend/compiled/` | 当前生效的主 UI bundle |
| `editor-canvas/` | 当前主画布，挂载 `/editor-canvas/` |
| `ensure_ui_build.py` | 启动前检查并重建前端和画布 |
| `special_flows.json` | 特殊品字段流程配置 |
| `slot_schema.json` | 普通合成字段别名和列映射 |

## 启动与端口

正式服务：

```powershell
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload --reload-dir backend
```

Windows 推荐复制 `start.example.bat` 为本机的 `start.bat` 后启动。常用地址：`/ui`、`/docs`、`/health`、`/health/deep`，完整地址均以 `http://localhost:8000` 为前缀。

本机使用独立 Photoshop 扩图接口时，在 `.env` 设置 `PS_EXPAND_SERVER_SCRIPT` 为该接口 Python 启动脚本的绝对路径，`PS_EXPAND_SERVER_PORT` 默认为 `8035`。主后端启动后每 15 秒检查接口，端口未监听时自动启动，接口进程退出后重新拉起；已有监听时不重复启动。扩图接口保留自己的数据库、Worker 和日志，主后端热重载或退出不会终止它或重启 Photoshop。启动日志保存在接口目录的 `.local-ps-expand/managed-server.log`。留空则不启用，其他机器无需部署扩图服务。

8003 仅用于新画布或分支预览，使用 `start-preview-8003.ps1`。必须使用独立测试数据或只读数据，不能与 8000 共同写 `jobs.db`。正式迁移应合并源码到 `master`，在正式目录重建，停止旧服务后启动 8000，而不是长期维护两个正式项目。

## 构建规则

修改 `frontend/src/*.jsx` 后：

```powershell
.venv\Scripts\python.exe frontend\build.py
```

该命令按 `frontend/build.py` 的 `BABEL_FILES` 编译 `frontend/compiled/app-<hash>.js`，更新 `frontend/index.html` 并删除旧 bundle。新增 JSX 文件时必须加入 `BABEL_FILES`。`frontend/src/api.js` 是普通脚本，修改后刷新浏览器即可。

修改当前画布后：

```powershell
cd editor-canvas
npm install
npm run build
cd ..
```

启动前检查或强制重建：

```powershell
.venv\Scripts\python.exe ensure_ui_build.py
.venv\Scripts\python.exe ensure_ui_build.py --force
```

前端改动后还要运行 `node --check` 检查当前 bundle，使用 `no-undef` 扫描，并实际打开 `/ui` 覆盖登录、空状态、生成中、已完成、特殊品参数面板和右侧画布。Babel 构建不会发现组件状态分支中的自由变量错误。

## 环境配置

复制 `.env.example` 为 `.env`。`.env`、`login_users.json`、数据库、图库路径和 API key 均为本机配置，不提交。

| 变量 | 用途 |
|---|---|
| `PENPOT_BASE_URL` | Penpot 服务地址 |
| `PENPOT_EMAIL` / `PENPOT_PASSWORD` | Penpot RPC 登录 |
| `PRODUCT_LIBRARY_PATH` | 产品图库根目录，可为 UNC |
| `OUTPUT_PATH` | 结果图和任务文件目录 |
| `LOGIN_USERS_PATH` | 登录账号 JSON |
| `AI_IMAGE_PROVIDER` | 生图线路，通常为 `auto` |
| `AI_IMAGE_BASE_URL` / `AI_IMAGE_API_KEY` | APIMart 默认线路 |
| `CLIPROXY_BASE_URL` / `CLIPROXY_API_KEY` | 订阅线路 |
| `ADOBE2API_BASE_URL` / `ADOBE2API_API_KEY` | Adobe 兼容线路（暂停使用，智能路由不再选择） |
| `KIE_API_KEY` | Nano Banana Pro 备用线路、旧版 PSD 分层 |
| `UPSCALE_CLI_PATH` | 本地高清放大 CLI |
| `AGENT_SKILL_PATHS` | Skill 搜索路径，Windows 用 `;` |
| `PROXY_DOWNLOAD_*` | 花瓣下载中继配置 |

不要把真实 key 写进源码、示例 env、README 或日志。

## Loom AI Photoshop 插件

Loom AI 是 DesignFlow 配套的 Photoshop CEP 插件，仍是实际工作流的一部分。它主要用于在 Photoshop 内继续完成 AI 绘画和编辑、处理高分辨率素材、交接特殊品场景图，以及打开特殊品模板副本而不破坏 Penpot 母版。

插件不是本仓库的前端 bundle，也不随 `frontend/build.py` 或画布 `npm run build` 构建。安装和升级通过共享目录分发：

```text
\\192.168.150.52\素材库\工具\loom
```

### Windows 安装

1. 从共享目录复制最新版插件文件夹，例如 `loom-ai-1.0.10`。
2. 放到 `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions`。
3. 重启 Photoshop。
4. 在 Photoshop 菜单选择 **窗口 → 扩展（旧版）→ Loom AI**。

### macOS 安装

将插件文件夹复制到 `~/Library/Application Support/Adobe/CEP/extensions`，重启 Photoshop，再从 **窗口 → 扩展（旧版）→ Loom AI** 打开。Finder 使用“前往 → 前往文件夹”可以打开该路径。

### 已知问题

- 偶尔不能直接输入中文，可从其它应用复制，或关闭后重新打开插件。
- 重绘整图可能产生细微变化，需要保持不变的区域应使用蒙版锁定。
- 扩图可能发生不必要的缩放，提交前应在 prompt 中明确尺寸和构图要求。

## 数据与备份

正式数据默认是根目录 `jobs.db`。后端会幂等建表并做缺列迁移，保存任务、会话、画布快照、灵感、Agent 和审计日志。

不要用 Git 提交或回滚 `jobs.db`，不要让 8000 和 8003 同时打开同一个数据库，不要在服务运行时直接复制数据库，也不要用测试数据库覆盖正式数据库。

后端启动后每天创建一次 SQLite 一致性备份到 `backups/`，最多保留 3 份。恢复前先停服务并保留当前数据库副本。画布快照按用户和页面隔离并带 `revision`；发生 409 时应读取服务端最新快照，不得抬高 revision 后把空画布写回。新画布对旧数据是单向迁移，旧版不支持的涂鸦等内容可能丢失，迁移前必须备份。

## 主要业务边界

- 登录使用用户名 + 密码，账号来自 `login_users.json`；`admin` 可进入后台，测试账号应设置 `is_test=true`。
- `backend/compose.py` 负责普通 Penpot 合成；Penpot 写入和导出共用 `_compose_sem`，不要绕过串行锁。
- `backend/ai_image.py` 处理 GPT Image 2.6、Seedream 5.5、Nano Banana Pro、参考图、轮询、失败分类和线路切换。上游已接受但状态不明时不要立即重复提交。Nano Banana Pro 智能路由为 APIMart → Kie（`nano-banana-pro`，最多 8 张参考图，支持 1K / 2K / 4K），Kie 任务受理后重启只查询原任务。
- `backend/smart_distribute.py` 是规则解析器，不调用 LLM，也不依赖历史 `template_rules.json`。

## 模板与特殊品

`GET /templates` 从 Penpot 查找项目名和文件名包含“模板”的资源。文件中的 frame 会成为模板画板；特殊品文件识别为 `is_special` / `is_special_full`。

常见 slot：`slot/product_1/image_white`、`slot/product_1/name`、`slot/product_1/name_1`、`slot/product_1/time_4`、`slot/product_1/banner`、`slot/product_1/poster`、`slot/product_1/poster1`、`slot/variant_a/1`、`slot/variant_a/2`。

`poster1` 表示在 `场景图/Poster/` 查找 `{SKU}_1`，不是普通 `poster` 的别名。图片目录映射以 `backend/config.py` 的 `IMAGE_TYPE_FOLDERS` 为准。

特殊品输入格式：`SKU，产品名称，发售时间`。自动线路会调用 `/special-compose/detect?sku=...`，检查 `Banner`、`Poster`、`Poster1`：找到任意场景素材就提交 `/special-compose-full`，全部找不到就提交 `/special-compose`，检测失败则记录日志并按普通流程继续。日志必须保留检查步骤、找到的素材和最终线路，自动、普通、完整三个按钮必须互斥高亮。

## 画布维护

主 UI 通过 `frontend/src/Canvas.jsx` 加载 `/editor-canvas/index.html`。结果图、特殊品结果和上传素材可以放入画布继续排版。当前画布支持高清放大、转 SVG、转 PSD / 图层分离、图片上编辑和快速生图；每项能力依赖不同 CLI、provider 或 key。

### AI 换装

画布中选中单张产品图或模特图，右键「AI 换装」：

1. 打开即调用 `POST /ai-image/outfit-analyze`，用 `VLM_*` 配置的视觉模型识别图片类型（模特/人台/商品/平铺）和服饰清单；可点选要替换的部位，不选则按素材品类自动匹配。分析失败或跳过不影响换装。
2. 输入一个或多个 SKU，`GET /products/outfit-assets` 列出素材库各类型文件夹中的全部角度图，勾选或本地上传（含原图最多 9 张参考图）。
3. `POST /ai-image/outfit-change` 在服务端读库、压缩参考图、拼装内置换装 prompt（`backend/outfit_change.py`），按原图比例以参考图生图模式提交，复用 `/ai-image/{job_id}` 轮询。
4. 弹窗提交后即关闭，右上角任务托盘显示进度，结果自动放到原图右侧空位；任务同时记入 AI 生图历史。

角度图约定（只做路径拼接 + `exists()`，不遍历大目录）：`<类型文件夹>/<SKU>.png` 为主图，`<SKU>_2.png`、`<SKU>-2.png`、`<SKU> (2).png` 等为角度变体（`PRODUCT_ANGLE_PATTERNS`，连续 2 个缺号即停止），`<类型文件夹>/<SKU>/` 子文件夹内的图片全部列出。检索的类型由 `OUTFIT_ASSET_TYPES` 控制。

出现“画板已在其他页面更新，当前内容未被覆盖”时，关闭重复页面后刷新，不要强行提高 revision 覆盖服务端内容。

## 测试与发布

后端测试：

```powershell
.venv\Scripts\python.exe -m unittest discover -s backend -p "test_*.py"
```

按改动范围优先运行 `backend.tests.test_special_compose_detect`、`backend.tests.test_smart_routing` 和 `backend.tests.test_editor_snapshot_isolation`。提交前执行 `git status --short` 和 `git diff --check`。

允许提交源码、测试、文档和经验证的 `frontend/compiled/`、`editor-canvas/dist/`。禁止提交 `.env`、真实 key、`login_users.json`、`jobs.db`、`backups/`、`output/`、图库、模型、本机日志和 `frontend/whats-new.json`。

推荐同步流程：`git fetch origin master`，检查工作区和差异，修改并测试后 `git add`、`git commit`、`git push origin master`，最后比较 `git rev-parse HEAD` 与 `git rev-parse origin/master`。远程有提交时先 review 再 pull；有未提交改动时不要直接 pull 覆盖。

## 排障顺序

1. 确认访问的端口和服务实际加载的目录。
2. `/ui` 旧：检查 `frontend/index.html` 的 bundle 是否存在，重新执行 `frontend/build.py`。
3. 画布旧或白屏：确认加载的是 `/editor-canvas/`，再检查对应 `dist/`。
4. 页面空白：先看 Console 第一个异常，再做 `node --check` 和 `no-undef`。
5. 模板为空：检查 Penpot、账号、模板命名和 `/health/deep`。
6. 特殊品异常：看 Banner / Poster / Poster1 检测日志和对应 endpoint 的 `progress`。
7. 画布丢图或串图：检查用户隔离、snapshot revision、图片 URL 和 409 处理。
8. 放大或 PSD 失败：检查对应 CLI / provider key、任务轮询和后端日志。
9. 本地远程不一致：`git fetch` 后比较 `HEAD` 与 `origin/master`。

## 相关文档

| 文件 | 用途 |
|---|---|
| `KNOWLEDGE.md` | 对话模型使用的产品行为和用户操作说明 |
| `AGENTS.md` | 开发代理约束 |
| `.env.example` | 环境变量模板 |
| `special_flows.json` | 特殊品字段定义 |
| `slot_schema.json` | 普通合成列别名和字段规则 |
| `backend/tests/` | 后端回归测试 |
| `IDEAS.md` | 历史技术债，不作为当前行为依据 |

### Seedream 5.5

普通生图、Agent 和拆分 PSD 统一使用 APIMart `seedream-5-5`，不再区分 Flash / Pro。旧 5.0 模型名和个人默认设置会在新请求时映射到 5.5，历史任务仍保留原始模型标签。支持 1K / 1.5K / 2K，不支持 4K。接口契约见 [APIMart 文档](https://docs.apimart.ai/cn/api-reference/images/seedream-5-5/generation)。

GPT Image 2.6 智能路由依次尝试：符合能力条件的 Sub2API → APIMart `gpt-image-2.6-ext` → 普通 APIMart 2.6 → 原有 2.5 兜底。Ext 使用内部线路标识 `apimart-26-ext`，与 2.5 Ext 独立熔断；通过 `version` 保留 Flare / Sunburst，支持 1K / 2K / 4K 及 `quality`，每次上游请求 `n=1`。GIF 仅尝试 2.6 Ext 和普通 APIMart 2.6。已受理但状态不确定时继续查询原任务，不重复提交。接口契约见 [APIMart 2.6 Ext 文档](https://docs.apimart.ai/cn/api-reference/images/gpt-image-2.6-ext/generation)。

拆层设置：`LAYER_EXTRACT_MODEL=seedream-5-5`、`LAYER_EXTRACT_SIZE=auto`、`LAYER_EXTRACT_MAX_IMAGES=7`（2–100，包含底图）。数量由上游限制，本地保留所有返回层。`LAYER_EXTRACT_TEXT_RECOGNITION=true` 可请求可选 OCR 元数据，此时省略拆层提示词以免影响 OCR；当前 PSD 仍导出栅格层，不会自动恢复文字层。旧 Kie 拆层线路不支持此升级，新的拆层请求须使用 `LAYER_EXTRACT_PROVIDER=apimart`。
