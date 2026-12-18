#!/bin/bash
set -euo pipefail

BUNDLE_ID="com.loom.ai.painter"
DEFAULT_SHARE_DIR="/Volumes/素材库/工具/loom"
USER_CEP_ROOT="${HOME}/Library/Application Support/Adobe/CEP/extensions"
TARGET_DIR="${USER_CEP_ROOT}/${BUNDLE_ID}"
LEGACY_SYS_DIR="/Library/Application Support/Adobe/CEP/extensions/${BUNDLE_ID}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "=========================================="
echo "       Loom AI 一键安装程序 (macOS)       "
echo "=========================================="
echo ""

pause_exit() {
  local code="${1:-0}"
  echo ""
  read -r -p "按回车键关闭窗口..." _ || true
  exit "$code"
}

json_field() {
  local file_path="$1"
  local field_name="$2"
  if command -v python3 >/dev/null 2>&1; then
    python3 - "$file_path" "$field_name" <<'PY' 2>/dev/null || true
import json, sys
with open(sys.argv[1], "r", encoding="utf-8-sig") as f:
    data = json.load(f)
val = data.get(sys.argv[2], "")
print("" if val is None else str(val))
PY
  else
    sed -n 's/.*"'"$field_name"'":[[:space:]]*"\([^"]*\)".*/\1/p' "$file_path" | head -n 1 | tr -d '\r\n'
  fi
}

# 1. 开启 CSXS 11-16 PlayerDebugMode
echo "[1/4] 正在开启 Photoshop CEP 扩展调试模式 (CSXS 11-16)..."
for ver in 11 12 13 14 15 16; do
  defaults write "${HOME}/Library/Preferences/com.adobe.CSXS.${ver}" PlayerDebugMode -string "1"
done
killall cfprefsd 2>/dev/null || true
echo "      已开启 PlayerDebugMode。"

# 2. 查找安装包（优先脚本所在目录，其次 /Volumes/素材库/工具/loom）
echo "[2/4] 正在查找最新插件安装包..."
PACKAGE_PATH=""
EXPECTED_SHA256=""
PACKAGE_VERSION=""
RESOLVED_BUNDLE_ID="${BUNDLE_ID}"

for dir in "${SCRIPT_DIR}" "${DEFAULT_SHARE_DIR}"; do
  [[ -d "$dir" ]] || continue

  if [[ -f "${dir}/latest.json" ]]; then
    pkg_file="$(json_field "${dir}/latest.json" "packageFile")"
    if [[ -n "$pkg_file" && -f "${dir}/${pkg_file}" ]]; then
      PACKAGE_PATH="${dir}/${pkg_file}"
      PACKAGE_VERSION="$(json_field "${dir}/latest.json" "version")"
      EXPECTED_SHA256="$(json_field "${dir}/latest.json" "sha256" | tr '[:upper:]' '[:lower:]')"
      manifest_bundle="$(json_field "${dir}/latest.json" "bundleId")"
      if [[ -n "$manifest_bundle" ]]; then
        RESOLVED_BUNDLE_ID="$manifest_bundle"
      fi
      break
    fi
  fi

  latest_zip="$(ls -t "${dir}"/loom-ai-*.zip 2>/dev/null | head -n 1 || true)"
  if [[ -n "$latest_zip" && -f "$latest_zip" ]]; then
    PACKAGE_PATH="$latest_zip"
    break
  fi

  if [[ -f "${dir}/${BUNDLE_ID}.zip" ]]; then
    PACKAGE_PATH="${dir}/${BUNDLE_ID}.zip"
    break
  fi
done

if [[ -z "$PACKAGE_PATH" ]]; then
  echo "[错误] 未找到插件安装包。"
  echo "请先在访达按 Cmd+K 连接 smb://192.168.152.52/素材库 后，重新双击本安装脚本。"
  pause_exit 1
fi
echo "      找到安装包：${PACKAGE_PATH}"

# 3. 校验并解压安装到用户级 CEP 目录
echo "[3/4] 正在安装到用户目录（免管理员权限，支持后续自动更新）..."
mkdir -p "${USER_CEP_ROOT}"

if [[ -L "${TARGET_DIR}" ]]; then
  echo "[错误] 目标路径是开发软连接，已中止安装以避免覆盖开发目录：${TARGET_DIR}"
  pause_exit 1
fi

TEMP_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/loom-install.XXXXXX")"
trap 'rm -rf "$TEMP_ROOT"' EXIT
TEMP_ZIP="${TEMP_ROOT}/$(basename "$PACKAGE_PATH")"
EXTRACT_DIR="${TEMP_ROOT}/extract"
mkdir -p "${EXTRACT_DIR}"

cp -f "${PACKAGE_PATH}" "${TEMP_ZIP}"

if [[ -n "$EXPECTED_SHA256" ]]; then
  ACTUAL_SHA256="$(shasum -a 256 "${TEMP_ZIP}" | awk '{print tolower($1)}')"
  if [[ "$ACTUAL_SHA256" != "$EXPECTED_SHA256" ]]; then
    echo "[错误] 安装包 SHA-256 校验失败，请重试或联系管理员重新发布。"
    pause_exit 1
  fi
fi

/usr/bin/unzip -oq "${TEMP_ZIP}" -d "${EXTRACT_DIR}"

SOURCE_ROOT=""
if [[ -f "${EXTRACT_DIR}/${RESOLVED_BUNDLE_ID}/CSXS/manifest.xml" ]]; then
  SOURCE_ROOT="${EXTRACT_DIR}/${RESOLVED_BUNDLE_ID}"
elif [[ -f "${EXTRACT_DIR}/CSXS/manifest.xml" ]]; then
  SOURCE_ROOT="${EXTRACT_DIR}"
else
  for sub in "${EXTRACT_DIR}"/*; do
    if [[ -f "${sub}/CSXS/manifest.xml" ]]; then
      SOURCE_ROOT="$sub"
      break
    fi
  done
fi

if [[ -z "$SOURCE_ROOT" ]]; then
  echo "[错误] 安装包结构异常：未找到 CSXS/manifest.xml。"
  pause_exit 1
fi

if [[ -z "$PACKAGE_VERSION" ]]; then
  PACKAGE_VERSION="$(sed -n 's/.*ExtensionBundleVersion="\([^"]*\)".*/\1/p' "${SOURCE_ROOT}/CSXS/manifest.xml" | head -n 1 || true)"
fi

rm -rf "${TARGET_DIR}"
mkdir -p "${TARGET_DIR}"
/usr/bin/ditto "${SOURCE_ROOT}" "${TARGET_DIR}"
xattr -dr com.apple.quarantine "${TARGET_DIR}" 2>/dev/null || true

echo "      安装成功 -> ${TARGET_DIR}"

# 4. 检查旧版系统目录冲突
echo "[4/4] 正在检查是否存在旧版系统目录残留..."
if [[ -d "${LEGACY_SYS_DIR}" || -L "${LEGACY_SYS_DIR}" ]]; then
  echo "      [注意] 检测到旧版系统目录残留：${LEGACY_SYS_DIR}"
  echo "      旧版在系统目录会拦截新版且无法自动更新，请输入本机密码以清理旧目录："
  if sudo rm -rf "${LEGACY_SYS_DIR}"; then
    echo "      旧版系统目录残留已清理完毕。"
  else
    echo "      [提示] 未清理旧目录，请手动执行：sudo rm -rf \"${LEGACY_SYS_DIR}\""
  fi
else
  echo "      未发现旧版冲突目录。"
fi

echo ""
echo "=========================================="
if [[ -n "$PACKAGE_VERSION" ]]; then
  echo "  Loom AI v${PACKAGE_VERSION} 安装完成！"
else
  echo "  Loom AI 安装完成！"
fi
echo "  1. 请重启 Photoshop（仅首次安装需要）"
echo "  2. 菜单打开：窗口 > 扩展（旧版） > Loom AI"
echo "  3. 后续发版将在打开面板时自动在线更新"
echo "=========================================="
pause_exit 0
