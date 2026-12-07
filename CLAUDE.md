# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

DesignFlow is an AI-driven e-commerce design asset platform. Operations/designers use conversational AI + a Penpot template library + AI image generation + a local product image library to batch-create product posters.

## Commands

```bash
# Start backend (development)
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload --reload-dir backend

# Install backend dependencies
pip install -r backend/requirements.txt

# Run a quick API health check
curl http://localhost:8000/health
```

The backend serves the frontend as static files at `/ui`. There is no Node.js build step — `frontend/index.html` contains inline `<script type="text/babel">` blocks that are compiled in the browser. `frontend/build.py` is known broken (see IDEAS.md #10).

On Windows, `start.example.bat` orchestrates the full stack (backend, MCP server, plugin server) with auto-detected IP.

## Worktree Local Dev Setup

New `git worktree` / Orca worktree checkouts do **not** include gitignored runtime config files (`.env`, `login_users.json`, `shared_folders.json`). Starting `uvicorn` without them causes the backend to auto-generate an empty/default `login_users.json` so users cannot log in.

- **Before starting the local dev server in a worktree**: Check if `.env`, `login_users.json`, and `shared_folders.json` exist in the worktree root. If missing (or if `login_users.json` is an auto-generated stub), locate the primary repo checkout via `git worktree list` and **copy** them into the worktree root before starting `uvicorn`:
  - **NEVER symlink writable files (especially `login_users.json`) from a live production directory (`D:\design-tool`) into a dev/test worktree** — `backend/config.py`'s `save_login_users()` writes directly to `login_users.json`, which would mutate live production data through the symlink.
  ```bash
  # macOS / Linux
  cp "<primary-repo>/.env" .env
  cp "<primary-repo>/login_users.json" login_users.json
  cp "<primary-repo>/shared_folders.json" shared_folders.json
  ```
  ```powershell
  # Windows PowerShell
  Copy-Item "<primary-repo>\.env" .env
  Copy-Item "<primary-repo>\login_users.json" login_users.json
  Copy-Item "<primary-repo>\shared_folders.json" shared_folders.json
  ```

## Architecture

```
frontend-dist/        React UI (browser-side Babel, no build toolchain)
  src/Chat.jsx        Main chat + AI image generation (~1857 lines)
  src/app.jsx         Root component, auth gate, 3-column layout
  src/TemplatePanel.jsx  Left sidebar template browser
  src/Canvas.jsx      Center composition preview
  src/api.js          API client (IIFE, sets window.API)

backend/              Python FastAPI server
  main.py             All routes, lifespan, auth middleware (~1860 lines)
  config.py           Settings from .env + root-level JSON files
  models.py           Pydantic request/response models
  penpot_client.py    Penpot REST API client with Transit+JSON codec
  compose.py          General template compose engine
  special_compose.py  Multi-board compose for "特殊品" templates
  special_compose_full.py  Extended special compose with scene/banner slots
  ai_image.py         AI image generation via APIMart
  table_parser.py     Rule-based Excel/CSV column mapping
  product_library.py  Local product image lookup (path-based, no directory scan)
  job_store.py        SQLite persistence for jobs, sessions, AI chat history
  penpot_browser_refresh.py  Windows browser automation for Penpot layout refresh
  slot_schema.py      Loader for slot_schema.json
  outfit_change.py    AI 换装: SKU angle-image lookup, built-in try-on prompt
  shared_folders.py   READ-ONLY whitelist of shared folders for the Agent (shared_folders.json); never add write/delete/move calls here (guarded by test_price_check.ReadOnlyGuardTest)
  price_check.py      Price & copy check: parse listing sheets, OCR every image in a folder via VLM, match items to rows by name/price (no folder-structure assumptions)
  price_cards.py      Renders a check card per problem image (original image + table values side by side) for chat and canvas

jobs.db               SQLite database (auto-created on startup)
product-library/      Local product images organized by type folders
output/               Exported results & AI-generated images
```

## Key Design Decisions

- **No frontend build step**: React runs in the browser via Babel standalone. JSX files in `frontend/src/` are inlined into `index.html` via `build.py`.
- **Penpot as template store**: All design templates live in Penpot files within projects whose names contain "模板". The backend scans Penpot's API to discover templates automatically. No separate template database.
- **Slot naming convention**: Penpot layers use `slot/` prefix (e.g., `slot/product_1/image`, `slot/product_1/name`). The backend finds replaceable layers by this prefix.
- **Serial compose lock**: Penpot's exporter is single-process, so all compose operations go through `threading.Semaphore(1)` to avoid version conflicts.
- **Product image matching is path-based**: `ProductLibrary.find()` constructs candidate paths and checks `exists()`, never using `iterdir()` for hot-path lookups (UNC path perf concern with large directories).
- **Special compose flows** are configured declaratively in `special_flows.json`, not hardcoded.

## Template Discovery Flow

1. `GET /templates` fetches all teams from Penpot
2. Filters to projects whose names contain "模板"
3. Within those projects, filters to files whose names also contain "模板"
4. Each file's frames (boards) become individual `TemplateInfo` entries
5. Special template files ("特殊品模板", "特殊品（完整）模板") are flagged with `is_special` / `is_special_full`

## AI Image Generation

- `gpt-image-2.5` / `gpt-image-2` → text-to-image, strong Chinese understanding
- `nano-banana-pro` → model `gemini-3-pro-image-preview` (image editing, high consistency)
- Session context: subsequent prompts in the same session get auto-enriched via LLM (SiliconFlow Qwen) and the previous result image is injected as reference
- Model routing and normalization in `SUPPORTED_MODELS` (ai_image.py)

## Key Files for Context

- Product knowledge base injected into AI chat system prompt: `KNOWLEDGE.md`
- Slot field definitions (column aliases, discard keywords): `slot_schema.json`
- Special compose flow config: `special_flows.json`
- Future ideas and known tech debt: `IDEAS.md`
- Full product spec (somewhat outdated vs implementation): `design-tool-prd.md`
