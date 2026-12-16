"""
配置管理 — 从环境变量 / .env 文件加载
"""
from __future__ import annotations

import os
import json
from pathlib import Path

from dotenv import dotenv_values, load_dotenv
from .seedream import SEEDREAM_MODEL, upgrade_seedream_model

# 加载 .env（在 backend/ 上一级）
_env_path = Path(__file__).parent.parent / ".env"
# The checked-in launcher may discover a virtual WSL/Hyper-V adapter first.
# Keep only the browser-facing Penpot URL controlled by the repository's .env;
# other process-level environment variables retain their normal precedence.
load_dotenv(_env_path)
_penpot_url_from_env = dotenv_values(_env_path).get("PENPOT_BASE_URL")
if _penpot_url_from_env:
    os.environ["PENPOT_BASE_URL"] = str(_penpot_url_from_env)


DEFAULT_PS_CLIENT_USER_MAP: dict[str, str] = {
    "xljsh-05-010010:yc": "operator_a",
    "xljsh-05-010015:wangping": "wp",
    "xljsh-05-010002:hfpy": "designer_j",
    "win-rh1r63ncgba:nijie": "operator_g",
    "xljsh-05-010008:pf": "designer_l",
}


_GENERIC_OS_USERNAMES: set[str] = {
    "admin",
    "administrator",
    "root",
    "user",
    "users",
    "guest",
    "default",
    "owner",
    "system",
    "pc",
    "desktop",
    "mac",
    "macbook",
    "windows",
}


def normalize_ps_client_ids(raw: object) -> list[str]:
    """规范化 Photoshop 扩图设备标识列表（支持 list 或逗号/换行分隔字符串，忽略大小写去重）。"""
    if raw is None:
        return []
    tokens: list[str] = []
    if isinstance(raw, str):
        for part in raw.replace("\r\n", "\n").replace("\r", "\n").replace("，", ",").replace("、", ",").replace("；", ",").replace(";", ",").split("\n"):
            tokens.extend(part.split(","))
    elif isinstance(raw, (list, tuple, set)):
        for item in raw:
            if isinstance(item, str):
                tokens.append(item)
            elif item is not None:
                tokens.append(str(item))
    else:
        return []

    result: list[str] = []
    seen: set[str] = set()
    for token in tokens:
        clean = str(token or "").strip()[:128]
        if not clean:
            continue
        key = clean.casefold()
        if key in seen:
            continue
        seen.add(key)
        result.append(clean)
    return result


class Settings:
    # Penpot 本地实例
    penpot_base_url: str = os.getenv("PENPOT_BASE_URL", "http://localhost:9001")
    penpot_access_token: str = os.getenv("PENPOT_ACCESS_TOKEN", "")
    penpot_email: str = os.getenv("PENPOT_EMAIL", "")
    penpot_password: str = os.getenv("PENPOT_PASSWORD", "")

    # 目标文件/项目（可选，不强制配置）
    penpot_file_id: str = os.getenv("PENPOT_FILE_ID", "")

    # 产品图库根目录（支持 UNC 路径，如 \\192.168.1.1\素材库）
    product_library_path: Path = Path(
        os.getenv("PRODUCT_LIBRARY_PATH", "./product-library")
    )
    # 可额外指向“根目录 / SKU / 图片”或“根目录 / 02 产品库 / 款号 / 色号 / 图片”。
    _sku_library_path = os.getenv("PRODUCT_SKU_LIBRARY_PATH", "").strip()
    product_sku_library_path: Path | None = Path(_sku_library_path) if _sku_library_path else None

    # 图片类型子文件夹映射（类型key → 实际文件夹名）
    # 前端传 image_type="white" → 在 product_library_path/White_Base/ 下查找
    IMAGE_TYPE_FOLDERS: dict[str, str] = {
        "png":      "PNG",
        "model":    "Model_Images",
        "shadow":   "PNG_Shadow",
        "white":    "White_Base",
        "white2x":  "White_Basex2",
        "whitex2":  "White_Basex2",   # slot/product_1/image_whitex2 → White_Basex2 文件夹
        "banner":   "场景图/Banner",     # 横版场景图
        "poster":   "场景图/Poster",    # 竖版场景图
    }

    # 导出结果目录
    output_path: Path = Path(os.getenv("OUTPUT_PATH", "./output"))

    # Optional, independently deployed Photoshop expansion API launcher.
    ps_expand_server_script: str = os.getenv("PS_EXPAND_SERVER_SCRIPT", "").strip()
    ps_expand_server_port: int = int(os.getenv("PS_EXPAND_SERVER_PORT", "8035"))

    # AI 生图 API（订阅线路；CLIProxyAPI 优先，兼容旧 SUB2API_* 环境变量）
    sub2api_base_url: str = os.getenv("SUB2API_BASE_URL", "")
    sub2api_api_key: str = os.getenv("SUB2API_API_KEY", "")
    cliproxy_base_url: str = os.getenv("CLIPROXY_BASE_URL", "") or sub2api_base_url
    cliproxy_api_key: str = os.getenv("CLIPROXY_API_KEY", "") or sub2api_api_key
    cliproxy_proxy_url: str = os.getenv("CLIPROXY_PROXY_URL", "").strip()
    cliproxy_image_timeout_seconds: int = int(os.getenv("CLIPROXY_IMAGE_TIMEOUT_SECONDS", "120"))
    cliproxy_max_concurrency: int = int(os.getenv("CLIPROXY_MAX_CONCURRENCY", "4"))
    ai_image_download_proxy_url: str = os.getenv("AI_IMAGE_DOWNLOAD_PROXY_URL", "").strip()
    sub2api_monitor_enabled: bool = os.getenv("SUB2API_MONITOR_ENABLED", "true").strip().lower() in ("1", "true", "yes", "on")
    sub2api_monitor_timezone: str = os.getenv("SUB2API_MONITOR_TIMEZONE", "Asia/Shanghai").strip() or "Asia/Shanghai"
    sub2api_monitor_timeout_seconds: int = int(os.getenv("SUB2API_MONITOR_TIMEOUT_SECONDS", "600"))
    sub2api_monitor_retention_days: int = int(os.getenv("SUB2API_MONITOR_RETENTION_DAYS", "30"))

    # 对话、Agent、Skill 和 VLM 统一使用订阅线路优先、APIMart 兜底。
    chat_llm_model: str = os.getenv("CHAT_LLM_MODEL", "") or "gpt-6-luna"
    chat_llm_base_url: str = os.getenv("CHAT_LLM_BASE_URL", "") or cliproxy_base_url
    chat_llm_api_key: str = os.getenv("CHAT_LLM_API_KEY", "") or cliproxy_api_key
    chat_llm_timeout_seconds: int = int(os.getenv("CHAT_LLM_TIMEOUT_SECONDS", "30"))

    # 硅基流动 API（默认对话兜底 / 旧表格解析，OpenAI 兼容）
    siliconflow_api_key: str = os.getenv("SILICONFLOW_API_KEY", "")
    siliconflow_model: str = os.getenv("SILICONFLOW_MODEL", "Qwen/Qwen2.5-72B-Instruct")
    siliconflow_base_url: str = "https://api.siliconflow.cn/v1"

    # AI 生图 API（APIMart）
    ai_image_provider: str = os.getenv("AI_IMAGE_PROVIDER", "auto")
    ai_image_base_url: str = os.getenv("AI_IMAGE_BASE_URL", "https://api.apimart.ai")
    ai_image_api_key: str = os.getenv("AI_IMAGE_API_KEY", "")
    ai_image_api_proxy_url: str = os.getenv("AI_IMAGE_API_PROXY_URL", "").strip()
    # 留空时沿用各业务当前的模型名；可配置 APIMart 对应的兼容模型。
    apimart_llm_model: str = os.getenv("APIMART_LLM_MODEL", "").strip()
    apimart_vlm_model: str = os.getenv("APIMART_VLM_MODEL", "").strip()
    ai_image_gpt_25_model: str = os.getenv("AI_IMAGE_GPT_25_MODEL", "gpt-image-2.5-flare")
    ai_image_gpt_25_quality: str = os.getenv("AI_IMAGE_GPT_25_QUALITY", "medium")
    ai_image_job_timeout_seconds: int = int(os.getenv("AI_IMAGE_JOB_TIMEOUT_SECONDS", "600"))
    ai_image_smart_route_timeout_seconds: int = int(os.getenv("AI_IMAGE_SMART_ROUTE_TIMEOUT_SECONDS", "360"))

    # AI 生图 API（adobe2api）
    adobe2api_base_url: str = os.getenv("ADOBE2API_BASE_URL", "http://77.73.8.142:6001/v1")
    adobe2api_api_key: str = os.getenv("ADOBE2API_API_KEY", "")

    # AI 生图 API（Tuzi GPT Image 2.5；默认不参与智能路由）
    tuzi_base_url: str = os.getenv("TUZI_BASE_URL", "https://api.tu-zi.com")
    tuzi_api_key: str = os.getenv("TUZI_API_KEY", "")
    tuzi_model: str = os.getenv("TUZI_MODEL", "gpt-image-2.5")
    tuzi_proxy_url: str = os.getenv("TUZI_PROXY_URL", "").strip()
    tuzi_image_timeout_seconds: int = int(os.getenv("TUZI_IMAGE_TIMEOUT_SECONDS", "120"))
    tuzi_max_concurrency: int = int(os.getenv("TUZI_MAX_CONCURRENCY", "4"))

    # AI 生图 API（Wokey Nano Banana 3；失败时静默回退到 APIMart Nano Banana 2.1）
    wokey_base_url: str = os.getenv("WOKEY_BASE_URL", "https://api.wokey.ai/v1").strip()
    wokey_api_key: str = os.getenv("WOKEY_API_KEY", "").strip()
    wokey_proxy_url: str = os.getenv("WOKEY_PROXY_URL", "").strip()
    # 1K 默认与智能路由 120s 上限一致；8K 自动提升至至少 240s（智能路由高分上限 300s）
    wokey_image_timeout_seconds: int = int(os.getenv("WOKEY_IMAGE_TIMEOUT_SECONDS", "120"))
    wokey_max_concurrency: int = int(os.getenv("WOKEY_MAX_CONCURRENCY", "4"))

    # 智能路由模型自定义优先级规则 JSON（可选，用于动态覆写）
    smart_routing_rules_json: str = os.getenv("SMART_ROUTING_RULES_JSON", "")

    # AI 生图 API（可选的单独图生图配置；留空则复用上面的 APIMart 配置）
    nano_banana_base_url: str = os.getenv("NANO_BANANA_BASE_URL", "")
    nano_banana_api_key: str = os.getenv("NANO_BANANA_API_KEY", "")

    # VLM 图像分析配置；留空则复用 APIMart 的 BASE_URL / API_KEY
    vlm_model: str = os.getenv("VLM_MODEL", "qwen2.5-vl-72b-instruct")
    vlm_base_url: str = os.getenv("VLM_BASE_URL", "") or ai_image_base_url
    vlm_api_key: str = os.getenv("VLM_API_KEY", "") or ai_image_api_key

    # AI 换装（画布右键）
    # 角度变体文件名后缀，"|" 分隔，{n} 为序号：SKU_2.png / SKU-2.png / SKU (2).png
    product_angle_patterns: str = os.getenv("PRODUCT_ANGLE_PATTERNS", "_{n}|-{n}| ({n})|({n})")
    product_angle_max: int = int(os.getenv("PRODUCT_ANGLE_MAX", "12"))
    # 换装弹窗检索的素材类型（IMAGE_TYPE_FOLDERS 的 key，逗号分隔）
    outfit_asset_types: str = os.getenv("OUTFIT_ASSET_TYPES", "white,png,white2x,shadow,model")
    outfit_default_model: str = os.getenv("OUTFIT_DEFAULT_MODEL", "gpt-image-2.6")

    # BFL FLUX 扩图。运行参数统一由根目录 .env 管理，真实 API key 不进入仓库。
    bfl_outpainting_enabled: bool = os.getenv("BFL_OUTPAINTING_ENABLED", "false").strip().lower() in {"1", "true", "yes", "on"}
    bfl_api_key: str = os.getenv("BFL_API_KEY", "").strip()
    bfl_api_url: str = os.getenv("BFL_API_URL", "https://api.bfl.ai").strip()
    bfl_outpainting_proxy_url: str = os.getenv("BFL_OUTPAINTING_PROXY_URL", "").strip()
    # FLUX 换装（vto-v2）等其它 BFL 接口的代理；未设置时沿用扩图代理。
    # 先去空白再判空：.env 里的 BFL_PROXY_URL= 空值同样要回退到扩图代理
    bfl_proxy_url: str = (
        os.getenv("BFL_PROXY_URL", "").strip() or os.getenv("BFL_OUTPAINTING_PROXY_URL", "").strip()
    )
    bfl_outpainting_mode: str = os.getenv("BFL_OUTPAINTING_MODE", "fast").strip().lower() or "fast"
    bfl_outpainting_output_format: str = os.getenv("BFL_OUTPAINTING_OUTPUT_FORMAT", "PNG").strip().upper() or "PNG"
    bfl_outpainting_auto_crop: bool = os.getenv("BFL_OUTPAINTING_AUTO_CROP", "false").strip().lower() in {"1", "true", "yes", "on"}
    bfl_outpainting_max_concurrency: int = int(os.getenv("BFL_OUTPAINTING_MAX_CONCURRENCY", "2"))
    bfl_outpainting_max_queue_size: int = int(os.getenv("BFL_OUTPAINTING_MAX_QUEUE_SIZE", "4"))
    bfl_outpainting_max_pending_per_user: int = int(os.getenv("BFL_OUTPAINTING_MAX_PENDING_PER_USER", "2"))
    bfl_outpainting_max_request_bytes: int = int(os.getenv("BFL_OUTPAINTING_MAX_REQUEST_BYTES", "30000000"))
    bfl_outpainting_timeout_seconds: float = float(os.getenv("BFL_OUTPAINTING_TIMEOUT_SECONDS", "600"))
    bfl_outpainting_poll_interval_seconds: float = float(os.getenv("BFL_OUTPAINTING_POLL_INTERVAL_SECONDS", "2"))
    bfl_outpainting_transient_retries: int = int(os.getenv("BFL_OUTPAINTING_TRANSIENT_RETRIES", "4"))
    bfl_outpainting_retry_backoff_seconds: float = float(os.getenv("BFL_OUTPAINTING_RETRY_BACKOFF_SECONDS", "1.5"))
    bfl_outpainting_retry_backoff_cap_seconds: float = float(os.getenv("BFL_OUTPAINTING_RETRY_BACKOFF_CAP_SECONDS", "8"))
    bfl_outpainting_result_download_retries: int = int(os.getenv("BFL_OUTPAINTING_RESULT_DOWNLOAD_RETRIES", "2"))
    bfl_outpainting_result_host_suffixes: str = os.getenv("BFL_OUTPAINTING_RESULT_HOST_SUFFIXES", "delivery.bfl.ai,bfl.ai").strip()
    bfl_outpainting_max_source_bytes: int = int(os.getenv("BFL_OUTPAINTING_MAX_SOURCE_BYTES", str(20 * 1024 * 1024)))
    bfl_outpainting_max_source_pixels: int = int(os.getenv("BFL_OUTPAINTING_MAX_SOURCE_PIXELS", "50000000"))
    bfl_outpainting_max_encoded_input_bytes: int = int(os.getenv("BFL_OUTPAINTING_MAX_ENCODED_INPUT_BYTES", str(20 * 1024 * 1024)))
    bfl_outpainting_max_result_bytes: int = int(os.getenv("BFL_OUTPAINTING_MAX_RESULT_BYTES", "30000000"))
    outpaint_snap_pixels: int = int(os.getenv("OUTPAINT_SNAP_PIXELS", "1"))
    outpaint_max_width: int = int(os.getenv("OUTPAINT_MAX_WIDTH", "4096"))
    outpaint_max_height: int = int(os.getenv("OUTPAINT_MAX_HEIGHT", "4096"))
    outpaint_max_area_pixels: int = int(os.getenv("OUTPAINT_MAX_AREA_PIXELS", "4194304"))
    outpaint_recommended_area_pixels: int = int(os.getenv("OUTPAINT_RECOMMENDED_AREA_PIXELS", "2097152"))

    # Photoshop 原生生成式扩展（Loom AI / Windows 订阅机 Worker）
    # 安全默认（Fail-Closed）：未在 .env 中显式配置非空强密钥时，对应接口默认拒绝服务
    ps_expand_db_path: str = os.getenv("PS_EXPAND_DB_PATH", "").strip()
    ps_expand_worker_secret: str = os.getenv("PS_EXPAND_WORKER_SECRET", "").strip()
    ps_expand_client_token: str = os.getenv("PS_EXPAND_CLIENT_TOKEN", "").strip()
    ps_expand_stats_sync_url: str = os.getenv("PS_EXPAND_STATS_SYNC_URL", "").strip()
    ps_expand_stats_sync_secret: str = os.getenv("PS_EXPAND_STATS_SYNC_SECRET", "").strip()
    ps_expand_stats_sync_interval_seconds: int = int(os.getenv("PS_EXPAND_STATS_SYNC_INTERVAL_SECONDS", "30"))
    ps_expand_max_side: int = int(os.getenv("PS_EXPAND_MAX_SIDE", "6000"))
    ps_expand_max_queue_size: int = int(os.getenv("PS_EXPAND_MAX_QUEUE_SIZE", "20"))
    ps_expand_task_timeout_seconds: int = int(os.getenv("PS_EXPAND_TASK_TIMEOUT_SECONDS", "90"))
    ps_expand_max_upload_bytes: int = int(os.getenv("PS_EXPAND_MAX_UPLOAD_BYTES", str(20 * 1024 * 1024)))
    ps_expand_file_retention_hours: int = int(os.getenv("PS_EXPAND_FILE_RETENTION_HOURS", "24"))

    # 图层分离转 PSD（默认使用 APIMart Seedream 5.5；留空自动复用 AI_IMAGE_* 配置）
    layer_extract_provider: str = os.getenv("LAYER_EXTRACT_PROVIDER", "apimart").strip().lower()
    layer_extract_base_url: str = os.getenv("LAYER_EXTRACT_BASE_URL", "")
    layer_extract_api_key: str = os.getenv("LAYER_EXTRACT_API_KEY", "")
    layer_extract_model: str = upgrade_seedream_model(os.getenv("LAYER_EXTRACT_MODEL", SEEDREAM_MODEL)) or SEEDREAM_MODEL
    layer_extract_size: str = os.getenv("LAYER_EXTRACT_SIZE", "auto").strip().lower()
    layer_extract_max_images: int = int(os.getenv("LAYER_EXTRACT_MAX_IMAGES", "7"))
    layer_extract_text_recognition: bool = os.getenv("LAYER_EXTRACT_TEXT_RECOGNITION", "false").strip().lower() == "true"
    layer_extract_timeout_seconds: int = int(os.getenv("LAYER_EXTRACT_TIMEOUT_SECONDS", "900"))
    layer_extract_poll_interval_seconds: float = float(os.getenv("LAYER_EXTRACT_POLL_INTERVAL_SECONDS", "3"))
    layer_extract_download_retries: int = int(os.getenv("LAYER_EXTRACT_DOWNLOAD_RETRIES", "2"))

    # 旧版 Kie 配置（已弃用，保留兼容）
    kie_base_url: str = os.getenv("KIE_BASE_URL", "https://api.kie.ai")
    kie_upload_base_url: str = os.getenv("KIE_UPLOAD_BASE_URL", "https://kieai.redpandaai.co")
    kie_api_key: str = os.getenv("KIE_API_KEY", "")
    kie_layer_model: str = os.getenv("KIE_LAYER_MODEL", "seedream/5-pro-layer-decomposition")
    kie_layer_size: str = os.getenv("KIE_LAYER_SIZE", "auto")
    kie_layer_output_format: str = os.getenv("KIE_LAYER_OUTPUT_FORMAT", "png")
    kie_timeout_seconds: int = int(os.getenv("KIE_TIMEOUT_SECONDS", "900"))
    kie_poll_interval_seconds: float = float(os.getenv("KIE_POLL_INTERVAL_SECONDS", "3"))
    kie_input_download_retries: int = int(os.getenv("KIE_INPUT_DOWNLOAD_RETRIES", "1"))
    kie_result_download_retries: int = int(os.getenv("KIE_RESULT_DOWNLOAD_RETRIES", "1"))

    # agent mode
    agent_llm_model: str = os.getenv("AGENT_LLM_MODEL", "") or "gpt-6-luna"
    agent_llm_base_url: str = os.getenv("AGENT_LLM_BASE_URL", "") or cliproxy_base_url
    agent_llm_api_key: str = os.getenv("AGENT_LLM_API_KEY", "") or cliproxy_api_key
    agent_llm_timeout_seconds: int = int(os.getenv("AGENT_LLM_TIMEOUT_SECONDS", "60"))

    # 价格核对：判断每张图对应表格哪一组、从第几个开始，要读懂文件夹结构和表格，用更强的模型
    check_llm_model: str = os.getenv("CHECK_LLM_MODEL", "") or "gpt-6.1-sol,gpt-6-luna"
    check_llm_base_url: str = os.getenv("CHECK_LLM_BASE_URL", "") or cliproxy_base_url
    check_llm_api_key: str = os.getenv("CHECK_LLM_API_KEY", "") or cliproxy_api_key

    agent_image_model: str = os.getenv("AGENT_IMAGE_MODEL", "gpt image 2.5")
    agent_refine_model: str = os.getenv("AGENT_REFINE_MODEL", "nano banana pro")
    agent_image_size: str = os.getenv("AGENT_IMAGE_SIZE", "auto")
    agent_image_resolution: str = os.getenv("AGENT_IMAGE_RESOLUTION", "")

    agent_vlm_model: str = os.getenv("AGENT_VLM_MODEL", "") or vlm_model
    agent_vlm_base_url: str = os.getenv("AGENT_VLM_BASE_URL", "") or vlm_base_url
    agent_vlm_api_key: str = os.getenv("AGENT_VLM_API_KEY", "") or vlm_api_key
    agent_vlm_timeout_seconds: int = int(os.getenv("AGENT_VLM_TIMEOUT_SECONDS", "60"))

    # Codex-style instruction skills. Use os.pathsep to separate multiple roots.
    agent_skill_paths: str = os.getenv("AGENT_SKILL_PATHS", "./skills")
    # 用户上传的 Skill，按用户 id 分目录存放
    user_skills_path: Path = Path(os.getenv("USER_SKILLS_PATH", "./user-skills"))
    # Agent 的用户记忆，同样按用户 id 分目录存放
    user_memory_path: Path = Path(os.getenv("USER_MEMORY_PATH", "./user-memory"))

    # Skill planner LLM. Defaults to the subscription OpenAI-compatible line so
    # SKILL.md interpretation can use a stronger model without affecting chat.
    skill_llm_model: str = os.getenv("SKILL_LLM_MODEL", "gpt-6-luna")
    skill_llm_base_url: str = os.getenv("SKILL_LLM_BASE_URL", "") or cliproxy_base_url
    skill_llm_api_key: str = os.getenv("SKILL_LLM_API_KEY", "") or cliproxy_api_key
    skill_llm_timeout_seconds: int = int(os.getenv("SKILL_LLM_TIMEOUT_SECONDS", "60"))

    # 工作目录（始终指向 design-tool/）
    # proxy_download relay
    proxy_download_enabled: bool = os.getenv("PROXY_DOWNLOAD_ENABLED", "false").strip().lower() in {"1", "true", "yes", "on"}
    proxy_download_base_url: str = os.getenv("PROXY_DOWNLOAD_BASE_URL", "http://127.0.0.1:8765")
    proxy_download_token: str = os.getenv("PROXY_DOWNLOAD_TOKEN", "")
    proxy_download_allowed_hosts: str = os.getenv("PROXY_DOWNLOAD_ALLOWED_HOSTS", "huaban.com,www.huaban.com,huabanimg.com")
    proxy_download_headless: bool = os.getenv("PROXY_DOWNLOAD_HEADLESS", "false").strip().lower() in {"1", "true", "yes", "on"}
    proxy_download_browser_channel: str = os.getenv("PROXY_DOWNLOAD_BROWSER_CHANNEL", "msedge")
    proxy_download_login_url: str = os.getenv("PROXY_DOWNLOAD_LOGIN_URL", "https://huaban.com/")
    proxy_download_request_timeout_seconds: int = int(os.getenv("PROXY_DOWNLOAD_REQUEST_TIMEOUT_SECONDS", "180"))
    proxy_download_navigation_timeout_ms: int = int(os.getenv("PROXY_DOWNLOAD_NAVIGATION_TIMEOUT_MS", "30000"))

    # 本地高清放大 CLI。必须配置 gigapixel-beta.exe 路径；留空则高清放大不可用。
    upscale_cli_path: str = os.getenv("UPSCALE_CLI_PATH", "").strip()
    upscale_cli_model: str = os.getenv("UPSCALE_CLI_MODEL", "").strip()
    upscale_cli_scale: int = int(os.getenv("UPSCALE_CLI_SCALE", "2"))
    upscale_cli_timeout_seconds: int = int(os.getenv("UPSCALE_CLI_TIMEOUT_SECONDS", "900"))

    # 本地智能抠图 (BiRefNet)
    matting_enabled: bool = os.getenv("MATTING_ENABLED", "true").strip().lower() in {"1", "true", "yes", "on"}
    matting_model_name: str = os.getenv("MATTING_MODEL_NAME", "ZhengPeng7/BiRefNet").strip()
    matting_model_path: str = os.getenv("MATTING_MODEL_PATH", "").strip()
    matting_device: str = os.getenv("MATTING_DEVICE", "auto").strip().lower()
    matting_warmup_enabled: bool = os.getenv("MATTING_WARMUP_ENABLED", "true").strip().lower() in {"1", "true", "yes", "on"}
    matting_input_size: int = int(os.getenv("MATTING_INPUT_SIZE", "1024"))
    matting_hf_endpoint: str = os.getenv("HF_ENDPOINT", "https://hf-mirror.com").strip()

    root_dir: Path = Path(__file__).parent.parent

    # 产品知识库（注入到 AI 对话 system prompt）
    knowledge_path: Path = Path(os.getenv("KNOWLEDGE_PATH", "./KNOWLEDGE.md"))

    login_users_path: Path = Path(os.getenv("LOGIN_USERS_PATH", "./login_users.json"))
    # Agent 可只读访问的共享文件夹白名单（格式见 backend/shared_folders.py）
    shared_folders_path: Path = Path(os.getenv("SHARED_FOLDERS_PATH", "./shared_folders.json"))
    allowed_login_users: list[dict[str, str]] = []

    def __init__(self) -> None:
        # 解析相对路径（相对于项目根目录）
        if not self.product_library_path.is_absolute():
            self.product_library_path = self.root_dir / self.product_library_path
        if self.product_sku_library_path is not None and not self.product_sku_library_path.is_absolute():
            self.product_sku_library_path = self.root_dir / self.product_sku_library_path
        if not self.output_path.is_absolute():
            self.output_path = self.root_dir / self.output_path
        if not self.login_users_path.is_absolute():
            self.login_users_path = self.root_dir / self.login_users_path
        if not self.shared_folders_path.is_absolute():
            self.shared_folders_path = self.root_dir / self.shared_folders_path
        if not self.knowledge_path.is_absolute():
            self.knowledge_path = self.root_dir / self.knowledge_path
        if not self.user_skills_path.is_absolute():
            self.user_skills_path = self.root_dir / self.user_skills_path
        if not self.user_memory_path.is_absolute():
            self.user_memory_path = self.root_dir / self.user_memory_path

        # 自动检测本地 models/ 目录下的抠图模型权重（方便离线拷贝迁移）
        if not self.matting_model_path:
            for candidate in (
                self.root_dir / "models" / "BiRefNet",
                self.root_dir / "models" / "BiRefNet-general",
                self.root_dir / "models" / "birefnet",
            ):
                if candidate.is_dir() and any(candidate.iterdir()):
                    self.matting_model_path = str(candidate)
                    break
        elif not Path(self.matting_model_path).is_absolute():
            self.matting_model_path = str(self.root_dir / self.matting_model_path)

        self.output_path.mkdir(parents=True, exist_ok=True)
        self.allowed_login_users = self._load_login_users()

        # 图层分离若未指定独立凭据，默认复用 AI 生图配置（APIMart）
        if not self.layer_extract_api_key:
            self.layer_extract_api_key = self.ai_image_api_key
        if not self.layer_extract_base_url:
            self.layer_extract_base_url = self.ai_image_base_url

        # 统一补协议前缀，避免 ai_image_base_url 等配置没有 http://
        for _key in ("ai_image_base_url", "layer_extract_base_url", "nano_banana_base_url", "vlm_base_url", "agent_vlm_base_url", "kie_base_url", "kie_upload_base_url", "adobe2api_base_url", "cliproxy_base_url", "chat_llm_base_url", "skill_llm_base_url", "bfl_api_url", "wokey_base_url"):
            _val = getattr(self, _key, "")
            if _val and not _val.startswith("http"):
                setattr(self, _key, "https://" + _val)

    def _load_knowledge(self) -> str:
        if not self.knowledge_path.exists():
            return ""
        try:
            mtime = self.knowledge_path.stat().st_mtime
            cached = getattr(self, "_knowledge_cache", None)
            if cached and cached[0] == mtime:
                return cached[1]
            text = self.knowledge_path.read_text(encoding="utf-8")
            self._knowledge_cache = (mtime, text)
            return text
        except Exception:
            return ""

    def _load_login_users(self) -> list[dict[str, str]]:
        default_users = [
            {"id": "admin", "username": "管理员", "role": "admin"},
            {"id": "operator_a", "username": "运营A", "role": "user"},
            {"id": "operator_b", "username": "运营B", "role": "user"},
            {"id": "designer_a", "username": "设计A", "role": "user"},
        ]
        if not self.login_users_path.exists():
            self.login_users_path.write_text(
                json.dumps(default_users, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            return default_users

        try:
            data = json.loads(self.login_users_path.read_text(encoding="utf-8"))
        except Exception:
            return default_users

        users: list[dict[str, str]] = []
        for item in data if isinstance(data, list) else []:
            if isinstance(item, str):
                clean = item.strip()
                if clean:
                    users.append({"id": clean.casefold().replace(" ", "_"), "username": clean, "role": "user"})
                continue
            if isinstance(item, dict):
                username = str(item.get("username", "")).strip()
                user_id = str(item.get("id", "")).strip() or username.casefold().replace(" ", "_")
                role = str(item.get("role", "user")).strip() or "user"
                password_hash = str(item.get("password_hash", "")).strip()
                display_name = str(item.get("display_name", "")).strip()
                is_test = bool(item.get("is_test", False))
                ps_client_ids = normalize_ps_client_ids(item.get("ps_client_ids"))
                raw_limit = item.get("daily_cost_limit_cny")
                daily_cost_limit_cny = None
                if raw_limit is not None and raw_limit != "" and not isinstance(raw_limit, bool):
                    try:
                        parsed_limit = float(raw_limit)
                        if parsed_limit >= 0 and parsed_limit == parsed_limit and parsed_limit != float("inf"):
                            daily_cost_limit_cny = round(parsed_limit, 2)
                    except (TypeError, ValueError):
                        daily_cost_limit_cny = None
                if username and user_id:
                    entry = {
                        "id": user_id,
                        "username": username,
                        "role": role,
                        "password_hash": password_hash,
                        "display_name": display_name,
                        "is_test": is_test,
                    }
                    if daily_cost_limit_cny is not None:
                        entry["daily_cost_limit_cny"] = daily_cost_limit_cny
                    if ps_client_ids:
                        entry["ps_client_ids"] = ps_client_ids
                    users.append(entry)
        return users or default_users

    def current_vlm_config(self) -> tuple[str, str, str]:
        """每次调用重新读取 .env 里的 VLM 配置，返回 (base_url, api_key, model)。

        更换 VLM_MODEL / VLM_BASE_URL / VLM_API_KEY 后无需重启后端。
        """
        file_env = dotenv_values(_env_path) if _env_path.exists() else {}

        def read(key: str) -> str:
            value = file_env.get(key)
            if value is None:
                value = os.getenv(key, "")
            return str(value or "").strip()

        base_url = read("VLM_BASE_URL") or read("AI_IMAGE_BASE_URL") or "https://api.apimart.ai"
        if not base_url.startswith("http"):
            base_url = "https://" + base_url
        api_key = read("VLM_API_KEY") or read("AI_IMAGE_API_KEY")
        model = read("VLM_MODEL") or "qwen2.5-vl-72b-instruct"
        return base_url, api_key, model

    def reload_login_users(self) -> list[dict[str, str]]:
        """从 login_users.json 重新读取用户列表（热加载用）。"""
        self.allowed_login_users = self._load_login_users()
        return self.allowed_login_users

    def save_login_users(self, users: list[dict[str, str]]) -> None:
        """写入 login_users.json 并热更新内存。"""
        self.login_users_path.write_text(
            json.dumps(users, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        self.reload_login_users()

    def get_test_user_ids(self) -> set[str]:
        """返回所有标为测试账号的用户 ID 集合。"""
        return {
            str(u.get("id") or "").strip()
            for u in getattr(self, "allowed_login_users", [])
            if u.get("is_test")
        }

    def resolve_ps_expand_user(
        self,
        client_id: str | None,
        *,
        allow_ps_prefix: bool = False,
    ) -> dict[str, object] | None:
        """将 Photoshop 扩图的 client_id（如 host:os_user）解析为项目用户。

        匹配优先级（均忽略大小写）：
        1. login_users.json 中 ps_client_ids 显式完整匹配（如 xljsh-05-010010:yc）
        2. ps_client_ids 显式匹配冒号后的系统用户名或主机名（不含冒号的条目）
        3. 内置默认设备映射 DEFAULT_PS_CLIENT_USER_MAP（仅目标账号存在时生效，可被显式绑定覆盖）
        4. 自动兜底：按完整值或冒号后的系统用户名匹配项目用户的 username / id
        """
        raw = str(client_id or "").strip()
        if allow_ps_prefix and raw.casefold().startswith("ps:"):
            raw = raw[3:].strip()
        if not raw:
            return None
        raw_key = raw.casefold()
        if raw_key in {"plugin", "ps-plugin", "unknown"}:
            return None

        host_key = ""
        os_user_key = ""
        if ":" in raw:
            host_part, os_user_part = raw.split(":", 1)
            host_key = host_part.strip().casefold()
            os_user_key = os_user_part.strip().casefold()

        users = [u for u in getattr(self, "allowed_login_users", []) if isinstance(u, dict)]
        if not users:
            return None

        def _format(u: dict) -> dict[str, object]:
            return {
                "id": str(u.get("id") or "").strip(),
                "username": str(u.get("username") or "").strip(),
                "display_name": str(u.get("display_name") or "").strip(),
                "is_test": bool(u.get("is_test", False)),
            }

        # 1. 显式完整匹配
        for u in users:
            bound = normalize_ps_client_ids(u.get("ps_client_ids"))
            if any(item.casefold() == raw_key for item in bound):
                return _format(u)

        # 2. 显式段匹配（不含冒号的绑定项匹配系统用户名优先，其次主机名）
        if os_user_key:
            for u in users:
                bound = normalize_ps_client_ids(u.get("ps_client_ids"))
                if any(":" not in item and item.casefold() == os_user_key for item in bound):
                    return _format(u)
        if host_key:
            for u in users:
                bound = normalize_ps_client_ids(u.get("ps_client_ids"))
                if any(":" not in item and item.casefold() == host_key for item in bound):
                    return _format(u)

        # 3. 内置默认设备映射（仅当目标账号存在于当前用户列表时生效；随时可被显式绑定覆盖）
        default_uid = DEFAULT_PS_CLIENT_USER_MAP.get(raw_key)
        if default_uid:
            for u in users:
                if str(u.get("id") or "").strip() == default_uid:
                    return _format(u)

        # 4. 自动兜底：匹配项目用户的 username / id（非测试且有密码的账号优先）
        # 跳过常见通用系统用户名（如 Admin / Administrator / User），避免误归并到管理员账号
        allow_raw_fallback = bool(raw_key) and raw_key not in _GENERIC_OS_USERNAMES
        allow_os_user_fallback = bool(os_user_key) and os_user_key not in _GENERIC_OS_USERNAMES
        candidates: list[tuple[int, int, dict]] = []
        if allow_raw_fallback or allow_os_user_fallback:
            for idx, u in enumerate(users):
                uid_key = str(u.get("id") or "").strip().casefold()
                uname_key = str(u.get("username") or "").strip().casefold()
                matched_tier: int | None = None
                if allow_raw_fallback and (raw_key == uid_key or raw_key == uname_key):
                    matched_tier = 0
                elif allow_os_user_fallback and (os_user_key == uname_key or os_user_key == uid_key):
                    matched_tier = 1
                if matched_tier is not None:
                    is_test_rank = 1 if u.get("is_test") else 0
                    no_pwd_rank = 0 if str(u.get("password_hash") or "").strip() else 1
                    candidates.append((matched_tier * 10 + is_test_rank * 4 + no_pwd_rank * 2, idx, u))

        if candidates:
            candidates.sort(key=lambda item: (item[0], item[1]))
            return _format(candidates[0][2])

        return None

    def get_user_daily_cost_limit_cny(self, user_id: str | None) -> float | None:
        """返回指定用户的每日费用上限（人民币元），未设置或为空则返回 None（不限制）。"""
        uid = str(user_id or "").strip()
        if not uid:
            return None
        for u in getattr(self, "allowed_login_users", []):
            if str(u.get("id") or "").strip() == uid:
                raw = u.get("daily_cost_limit_cny")
                if raw is None or raw == "" or isinstance(raw, bool):
                    return None
                try:
                    val = float(raw)
                    if val >= 0 and val == val and val != float("inf"):
                        return round(val, 2)
                except (TypeError, ValueError):
                    return None
                return None
        return None


settings = Settings()
