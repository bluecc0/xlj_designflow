"""DesignFlow Agent v3: PydanticAI-powered execution-first design copilot.

Architecture principles:
- LLM handles natural language understanding (typos, colloquialisms, fuzzy intent).
- ReferenceCompiler deterministically binds stable artifact IDs, ordering, numbering, and pose isolation.
- HardFactGate enforces only objective facts (isolation, model capability matrix, quota, idempotency) with zero Chinese intent regexes.
- Dual-channel events physically separate clean UI events from full internal audit traces.
"""
from __future__ import annotations

import os

os.environ.setdefault("PYDANTIC_AI_NO_BANNER", "1")
