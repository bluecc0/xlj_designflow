"""Structured delivery receipts and restart-safe artifact backfill for Agent v3."""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

from ..config import settings
from ..job_store import load_ai_image_job
from . import store

logger = logging.getLogger(__name__)

FILE_OPERATIONS = {"vectorize", "layer_extract"}


class DeliveryItemReceipt(BaseModel):
    index: int
    label: str = ""
    status: str  # done | failed | timeout | duplicate_skipped
    artifact_id: str | None = None
    url: str | None = None
    model: str = ""
    job_id: str | None = None
    error: str | None = None
    # Ordered source IDs of the compiled execution payload, not raw tool args.
    # A null slot is an input without an artifact ID (e.g. a library SKU angle).
    # Null fields mean unavailable provenance, never "zero references".
    reference_image_ids: list[str | None] | None = None
    reference_count: int | None = None
    isolated_reference_image_ids: list[str] | None = None

    def reference_details(self) -> dict[str, Any]:
        return self.model_dump(include={
            "reference_image_ids", "reference_count", "isolated_reference_image_ids",
        })


class DeliveryReceipt(BaseModel):
    """Factual receipt derived strictly from real execution outcomes, never model prose."""

    group_id: str | None = None
    group_type: str | None = None
    total_requested: int = 0
    succeeded: list[DeliveryItemReceipt] = Field(default_factory=list)
    failed: list[DeliveryItemReceipt] = Field(default_factory=list)
    pending: list[DeliveryItemReceipt] = Field(default_factory=list)

    def to_tool_return(self) -> dict[str, Any]:
        return {
            "group_id": self.group_id,
            "total_requested": self.total_requested,
            "succeeded_count": len(self.succeeded),
            "failed_count": len(self.failed),
            "pending_count": len(self.pending),
            "images": [
                {
                    "index": r.index,
                    "label": r.label,
                    "id": r.artifact_id,
                    "url": r.url,
                    "model": r.model,
                    **r.reference_details(),
                }
                for r in self.succeeded
            ],
            "failed": [
                {"index": r.index, "label": r.label, "error": r.error or "生成失败", **r.reference_details()}
                for r in self.failed
            ],
            "pending": [
                {"index": r.index, "label": r.label, "note": r.error or "后台处理中，完成后会自动补回", **r.reference_details()}
                for r in self.pending
            ],
        }


def job_reference_details(job: dict[str, Any] | None) -> dict[str, Any]:
    """Read durable payload provenance, including on recovery without ref bytes.

    IDs identify source artifacts; isolated IDs were sent as pose-isolated
    derivatives. Count measures image slots, including inputs without IDs.
    Pending/failed jobs describe their payload, not proof of upstream acceptance.
    Legacy records without complete ID provenance remain explicitly unknown.
    """
    job = job or {}
    meta = job.get("request_meta") or {}
    count = job.get("reference_count")
    ids = meta.get("reference_image_ids")
    return {
        "reference_image_ids": list(ids) if isinstance(ids, list) and len(ids) == count else None,
        "reference_count": count,
        "isolated_reference_image_ids": (
            list(meta["isolated_action_reference_ids"])
            if isinstance(meta.get("isolated_action_reference_ids"), list) else None
        ),
    }


def _url_to_path(url: str) -> str:
    try:
        from .. import main
        resolved = main._resolve_public_asset_path(url)
        if resolved:
            return str(resolved)
    except Exception:
        pass
    if url.startswith("/ai-images/"):
        return str(settings.output_path / url.lstrip("/"))
    if url.startswith("/output/"):
        return str(settings.output_path / url.removeprefix("/output/"))
    return ""


def _public_artifact(artifact: dict[str, Any]) -> dict[str, Any]:
    meta = artifact.get("meta") or {}
    out = {
        "id": artifact["id"],
        "url": artifact["url"],
        "label": artifact["label"],
        "group_id": artifact.get("group_id"),
        "group_type": artifact.get("group_type"),
        "position": artifact.get("position", 0),
        "kind": artifact.get("kind", "image"),
    }
    if meta.get("model"):
        out["model"] = meta["model"]
    if meta.get("layer_count") is not None:
        out["layer_count"] = meta["layer_count"]
    if "reference_count" in meta:
        out.update(job_reference_details({"reference_count": meta["reference_count"], "request_meta": meta}))
    if artifact.get("kind") == "file":
        out["name"] = Path(artifact.get("path") or artifact["url"]).name
    return out


def create_job_artifact(
    job: dict[str, Any],
    *,
    recovered: bool = False,
) -> tuple[dict[str, Any], dict[str, Any]] | None:
    """Idempotently register a completed ai_image_job as an agent3 artifact + UI event."""
    meta = job.get("request_meta") or {}
    if meta.get("source") != "agent3" or job.get("status") != "done" or not job.get("image_url"):
        return None
    session_id = meta.get("session_id")
    turn_id = meta.get("turn_id")
    call_id = meta.get("tool_call_id")
    if not session_id or not turn_id:
        return None
    url = str(job["image_url"])
    kind = "file" if meta.get("operation") in FILE_OPERATIONS else "image"
    art_meta: dict[str, Any] = {
        "job_id": job["id"],
        "model": job.get("model") or "",
        "operation": meta.get("operation") or "",
        **job_reference_details(job),
        "isolated_action_reference_ids": meta.get("isolated_action_reference_ids"),
        "compiled_roles": meta.get("compiled_roles") or [],
        "repair_of": meta.get("repair_of"),
        "root_id": meta.get("root_id"),
        "user_requirements": meta.get("user_requirements") or [],
        "compiled_prompt": meta.get("execution_prompt") or job.get("resolved_prompt") or "",
        "aspect_ratio": job.get("size") or "auto",
        "resolution": job.get("resolution") or "1K",
    }
    if meta.get("layer_count") is not None:
        art_meta["layer_count"] = meta["layer_count"]
    if recovered:
        art_meta["recovered"] = 1
        art_meta["announced"] = 0
    registered = store.register_job_artifact(
        job["id"],
        turn_id,
        lambda art: {
            "call_id": call_id,
            "recovered": recovered,
            "artifact": _public_artifact(art),
        },
        session_id=session_id,
        user_id=job["user_id"],
        kind=kind,
        url=url,
        path=_url_to_path(url),
        label=str(meta.get("label") or ""),
        group_id=meta.get("group_id"),
        group_type=meta.get("group_type"),
        position=int(meta.get("position") or 0),
        parent_id=meta.get("repair_of"),
        root_id=meta.get("root_id"),
        source_tool_call_id=call_id,
        meta=art_meta,
    )
    if registered and recovered:
        _sync_recovered_artifact_to_workspace(session_id, turn_id, registered[0], meta, art_meta)
    return registered


def _sync_recovered_artifact_to_workspace(
    session_id: str,
    turn_id: str,
    artifact: dict[str, Any],
    job_meta: dict[str, Any],
    art_meta: dict[str, Any],
) -> None:
    """Keep SessionWorkspace version lineage and workflow progress accurate after restart recovery."""
    try:
        from .state import ArtifactVersionRecord, SessionWorkspace

        session = store.get_session_admin(session_id)
        if not session:
            return
        ws = SessionWorkspace.from_json(session.get("workspace_json"))
        art_id = str(artifact.get("id") or "")
        if not art_id:
            return
        ws.record_version(
            ArtifactVersionRecord(
                artifact_id=art_id,
                root_id=str(art_meta.get("root_id") or art_id),
                parent_id=art_meta.get("repair_of"),
                turn_id=turn_id,
                label=str(artifact.get("label") or ""),
                model=str(art_meta.get("model") or ""),
                aspect_ratio=str(art_meta.get("aspect_ratio") or "auto"),
                resolution=str(art_meta.get("resolution") or "1K"),
                compiled_prompt=str(art_meta.get("compiled_prompt") or ""),
                compiled_references=list(art_meta.get("compiled_roles") or []),
                user_requirements=list(art_meta.get("user_requirements") or []),
            )
        )
        plan_step_id = job_meta.get("plan_step_id")
        if plan_step_id and ws.active_workflow:
            for step in ws.active_workflow.steps:
                if step.id == plan_step_id:
                    step.status = "done"
                    step.artifact_id = art_id
                    break
        store.save_session_state(session_id, workspace_json=ws.to_json())
    except Exception:
        logger.exception("[agent3] failed to sync recovered artifact to workspace for session %s", session_id)


async def backfill_recovered_job(job_id: str) -> bool:
    job = load_ai_image_job(job_id)
    if not job:
        return False
    return create_job_artifact(job, recovered=True) is not None


def deliver_finished_jobs() -> int:
    delivered = 0
    for job_id in store.list_undelivered_job_ids():
        job = load_ai_image_job(job_id)
        if job and create_job_artifact(job, recovered=True):
            delivered += 1
    if delivered:
        logger.info("[agent3] backfilled %d completed job(s)", delivered)
    return delivered
