# Loom AI

一个基于 CEP 的 Photoshop 面板插件，用于在 Photoshop 中输入提示词，结合当前选区参考图或整张画布尺寸，调用 `yunwu.ai` 的 `gemini-3-pro-image-preview` 模型生成图片，并将结果回写到目标文档图层。

## 当前实现

- 极简中文面板 UI
- Prompt 输入与默认智能填充 Prompt
- Photoshop 文档与选区检测
- 有选区时导出选区 PNG 作为参考图
- 通过 `POST /v1/chat/completions` 调用模型
- 解析返回的图片 URL 或 base64 数据
- 将结果插回原始 Photoshop 文档的新图层
- 生成过程状态提示与可展开日志
- 开发用软连接脚本，避免重复拷贝插件

## 当前网关配置

- Base URL: `https://yunwu.ai/v1`
- Model: `gemini-3-pro-image-preview`
- Endpoint: `POST /v1/chat/completions`

请求方式已切换为同步聊天接口，不再使用旧的：

- `/v1/images/generations`
- `/v1/tasks/{task_id}`

## 参考图逻辑

有选区时：

- Photoshop 导出当前选区范围为临时 PNG
- 面板将其转成 `data:image/png;base64,...`
- 通过多模态 `messages` 发送给模型

无选区时：

- 不发送参考图
- 使用当前画布尺寸作为提示信息的一部分

## 回贴逻辑

- 生成结果会回到提交时记录的原始 Photoshop 文档
- 即使用户中途切换到别的画布，也不会贴错文档
- 返回图会按等比例缩放并居中对齐，避免强行拉伸变形

## 项目结构

```text
CSXS/manifest.xml
client/index.html
client/styles.css
client/app.js
host/main.jsx
assets/
scripts/install-dev.ps1
scripts/uninstall-dev.ps1
```

## 开发安装

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\install-dev.ps1
```

脚本会：

1. 打开常见 `CSXS` 版本的 `PlayerDebugMode`
2. 在 `%APPDATA%\Adobe\CEP\extensions\com.loom.ai.painter` 创建软连接
3. 将软连接指向当前项目目录

移除开发软连接：

```powershell
.\scripts\uninstall-dev.ps1
```

## 更新分发与团队安装

局域网共享目录：
- Windows：`\\192.168.152.52\素材库\工具\loom`
- macOS：`/Volumes/素材库/工具/loom`（访达按 `Cmd+K` 连接 `smb://192.168.152.52/素材库`）

### 1. 开发者发布新版本

> **现网配置注入说明**：仓库中的 `client/config.js` 仅保留开发占位值（`127.0.0.1:8000` 与空令牌），切勿将真实密钥提交到 Git。打包脚本默认会拦截占位配置，发布前请通过 `--release-config`（指向含 `expandServerUrl` / `expandAuthToken` 的本地 JSON，如 `%APPDATA%\loom-ai\expand.json`）、命令行参数或环境变量注入，脚本**仅写入临时暂存目录**，不会污染仓库文件。

```powershell
# 推荐：从本地现网配置文件注入并自动递增修订号发布
.\scripts\publish-update.bat --release-config "%APPDATA%\loom-ai\expand.json"

# 或显式传参注入，不递增版本号（如首次初始化发布）
.\scripts\publish-update.bat --no-bump --server-url "http://192.168.152.193:8035" --auth-token "<PS_EXPAND_CLIENT_TOKEN>"

# 指定版本号发布（也可通过环境变量 LOOM_EXPAND_SERVER_URL / LOOM_EXPAND_AUTH_TOKEN 注入）
.\scripts\publish-update.bat --set 2.2.0 --release-config "%APPDATA%\loom-ai\expand.json"
```

发布脚本会自动：
1. 同步更新 `CSXS/manifest.xml`、`client/index.html`、`client/config.js` 的版本号
2. 向临时暂存目录的 `client/config.js` 注入现网地址与令牌并校验（阻断误发开发占位包）
3. 打包 `loom-ai-<version>.zip` 并安全写入带 SHA-256 校验码的 `latest.json`（兼容 Windows SMB 覆盖）
4. 同步复制 Windows / macOS 一键安装脚本到共享目录

### 2. 团队成员首次安装（仅需 1 次）

- **Windows**：双击共享目录中的 `一键安装 Loom AI (Windows).bat`
- **macOS**：挂载共享盘后双击 `一键安装 Loom AI (macOS).command`

安装脚本会自动开启 `CSXS 11-16` 调试模式、安装到用户级 CEP 目录（免管理员权限，避免系统目录无法自更新），并清理系统目录里的旧版冲突副本。

### 3. 后续自动更新

- 面板打开时会自动读取 `latest.json`（预留 `updateManifestUrl` HTTP 更新源优先，默认使用局域网共享目录）。
- 检测到新版本后自动校验、解压并覆盖本地文件，提示 **「立即重载」**（普通更新无需重启 Photoshop）。
- 点击面板左上角的版本号（如 `v2.1.0`）可随时手动检查更新。

## 在 Photoshop 中打开

安装插件后，打开：

`窗口 > 扩展（旧版） > Loom AI`
