"""Domain tool registry for DesignFlow Agent v3."""
from __future__ import annotations

from pydantic_ai import Agent

from ..runtime import WorkspaceDeps


def register_all_tools(agent: Agent[WorkspaceDeps, object]) -> None:
    from . import compose, generate, image_ops, memory, shared, skills, vision

    generate.register(agent)
    vision.register(agent)
    image_ops.register(agent)
    skills.register(agent)
    shared.register(agent)
    compose.register(agent)
    memory.register(agent)
