"""SQLite persistence for Agent v3 sessions, turns, dual-channel events, artifacts, and idempotency ledger."""
from __future__ import annotations

import json
import time
import uuid
from typing import Any

from ..job_store import _connect

UNDELIVERED_WINDOW_SECONDS = 600
DELIVERY_GRACE_SECONDS = 30
DELIVERY_MAX_AGE_SECONDS = 24 * 3600

_AGENT3_JOB_SQL = """
    json_valid(j.request_meta_json)
    AND json_extract(j.request_meta_json, '$.source') = 'agent3'
    AND COALESCE(json_extract(j.request_meta_json, '$.recovery.phase'), '') != 'cancelled'
    AND NOT EXISTS (
        SELECT 1 FROM agent3_turns t
        WHERE t.id = json_extract(j.request_meta_json, '$.turn_id')
          AND t.status = 'cancelled'
    )
"""

_UNDELIVERED_SQL = """
    j.status = 'done' AND COALESCE(j.image_url, '') != ''
    AND NOT EXISTS (
        SELECT 1 FROM agent3_artifacts a
        WHERE json_extract(a.meta_json, '$.job_id') = j.id
    )
"""


def init_tables() -> None:
    with _connect() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS agent3_sessions (
                id             TEXT PRIMARY KEY,
                user_id        TEXT NOT NULL,
                title          TEXT NOT NULL DEFAULT '',
                messages_json  TEXT NOT NULL DEFAULT '[]',
                workspace_json TEXT NOT NULL DEFAULT '{}',
                summary        TEXT NOT NULL DEFAULT '',
                compacted_upto INTEGER NOT NULL DEFAULT 0,
                next_seq       INTEGER NOT NULL DEFAULT 1,
                created_at     REAL NOT NULL,
                updated_at     REAL NOT NULL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS agent3_turns (
                id           TEXT PRIMARY KEY,
                session_id   TEXT NOT NULL,
                user_id      TEXT NOT NULL,
                status       TEXT NOT NULL,
                user_input   TEXT NOT NULL DEFAULT '',
                pending_json TEXT,
                error        TEXT,
                started_at   REAL NOT NULL,
                finished_at  REAL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS agent3_events (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id   TEXT NOT NULL,
                turn_id      TEXT NOT NULL,
                seq          INTEGER NOT NULL,
                channel      TEXT NOT NULL DEFAULT 'ui',
                type         TEXT NOT NULL,
                payload_json TEXT NOT NULL DEFAULT '{}',
                created_at   REAL NOT NULL
            )
        """)
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_agent3_events_session "
            "ON agent3_events(session_id, channel, seq)"
        )
        conn.execute("""
            CREATE TABLE IF NOT EXISTS agent3_artifacts (
                id                  TEXT PRIMARY KEY,
                session_id          TEXT NOT NULL,
                user_id             TEXT NOT NULL,
                kind                TEXT NOT NULL,
                url                 TEXT NOT NULL,
                path                TEXT NOT NULL DEFAULT '',
                label               TEXT NOT NULL DEFAULT '',
                group_id            TEXT,
                group_type          TEXT,
                position            INTEGER NOT NULL DEFAULT 0,
                parent_id           TEXT,
                root_id             TEXT,
                source_tool_call_id TEXT,
                meta_json           TEXT NOT NULL DEFAULT '{}',
                created_at          REAL NOT NULL
            )
        """)
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_agent3_artifacts_session "
            "ON agent3_artifacts(session_id, created_at)"
        )
        conn.execute("""
            CREATE TABLE IF NOT EXISTS agent3_idempotency (
                idempotency_key TEXT PRIMARY KEY,
                session_id      TEXT NOT NULL,
                user_id         TEXT NOT NULL,
                turn_id         TEXT NOT NULL,
                job_id          TEXT NOT NULL DEFAULT '',
                artifact_id     TEXT NOT NULL DEFAULT '',
                status          TEXT NOT NULL DEFAULT 'claimed',
                created_at      REAL NOT NULL
            )
        """)


def _row(row) -> dict[str, Any] | None:
    return dict(row) if row else None


# ── Sessions ──────────────────────────────────────────────────────────────────

def create_session(user_id: str, title: str = "") -> dict[str, Any]:
    now = time.time()
    session = {
        "id": uuid.uuid4().hex,
        "user_id": str(user_id),
        "title": title,
        "created_at": now,
        "updated_at": now,
    }
    with _connect() as conn:
        conn.execute(
            "INSERT INTO agent3_sessions (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            (session["id"], session["user_id"], title, now, now),
        )
    return session


def get_session(session_id: str, user_id: str) -> dict[str, Any] | None:
    with _connect() as conn:
        return _row(conn.execute(
            "SELECT * FROM agent3_sessions WHERE id = ? AND user_id = ?",
            (session_id, str(user_id)),
        ).fetchone())


def get_session_admin(session_id: str) -> dict[str, Any] | None:
    with _connect() as conn:
        return _row(conn.execute("SELECT * FROM agent3_sessions WHERE id = ?", (session_id,)).fetchone())


def list_sessions(user_id: str, limit: int = 30) -> list[dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT id, title, created_at, updated_at FROM agent3_sessions "
            "WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?",
            (str(user_id), limit),
        ).fetchall()
    return [dict(r) for r in rows]


def delete_session(session_id: str, user_id: str) -> bool:
    with _connect() as conn:
        if not conn.execute(
            "SELECT 1 FROM agent3_sessions WHERE id = ? AND user_id = ?",
            (session_id, str(user_id)),
        ).fetchone():
            return False
        for table in ("agent3_turns", "agent3_events", "agent3_artifacts", "agent3_idempotency"):
            conn.execute(f"DELETE FROM {table} WHERE session_id = ?", (session_id,))
        conn.execute("DELETE FROM agent3_sessions WHERE id = ?", (session_id,))
    return True


def save_session_state(
    session_id: str,
    *,
    messages_json: str | None = None,
    workspace_json: str | None = None,
    title: str | None = None,
    summary: str | None = None,
    compacted_upto: int | None = None,
) -> None:
    sets = ["updated_at = ?"]
    params: list[Any] = [time.time()]
    if messages_json is not None:
        sets.append("messages_json = ?")
        params.append(messages_json)
    if workspace_json is not None:
        sets.append("workspace_json = ?")
        params.append(workspace_json)
    if title is not None:
        sets.append("title = ?")
        params.append(title)
    if summary is not None:
        sets.append("summary = ?")
        params.append(summary)
    if compacted_upto is not None:
        sets.append("compacted_upto = ?")
        params.append(int(compacted_upto))
    params.append(session_id)
    with _connect() as conn:
        conn.execute(f"UPDATE agent3_sessions SET {', '.join(sets)} WHERE id = ?", params)


def save_compaction(session_id: str, summary: str, compacted_upto: int) -> None:
    with _connect() as conn:
        conn.execute(
            "UPDATE agent3_sessions SET summary = ?, compacted_upto = ?, updated_at = ? WHERE id = ?",
            (summary, compacted_upto, time.time(), session_id),
        )


def restore_waiting_turn(turn_id: str, user_id: str) -> bool:
    """Roll back a claimed waiting_user turn if launching its runner fails before startup."""
    with _connect() as conn:
        cur = conn.execute(
            "UPDATE agent3_turns SET status = 'waiting_user' "
            "WHERE id = ? AND user_id = ? AND status = 'running' AND pending_json IS NOT NULL",
            (turn_id, str(user_id)),
        )
        return cur.rowcount == 1


# ── Turns ─────────────────────────────────────────────────────────────────────

def claim_turn_with_session(
    session_id: str,
    user_id: str,
    user_input: str,
) -> tuple[dict[str, Any], dict[str, Any]] | None:
    """Atomically occupy the session and return (turn, latest_session_snapshot) from the same transaction."""
    turn = {
        "id": uuid.uuid4().hex,
        "session_id": session_id,
        "user_id": str(user_id),
        "status": "running",
        "user_input": user_input,
        "started_at": time.time(),
    }
    with _connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        session_row = conn.execute(
            "SELECT * FROM agent3_sessions WHERE id = ? AND user_id = ?",
            (session_id, str(user_id)),
        ).fetchone()
        if not session_row:
            return None
        if conn.execute(
            "SELECT 1 FROM agent3_turns WHERE session_id = ? AND status = 'running'",
            (session_id,),
        ).fetchone():
            return None
        conn.execute(
            "UPDATE agent3_turns SET status = 'done', finished_at = ? "
            "WHERE session_id = ? AND status = 'waiting_user'",
            (turn["started_at"], session_id),
        )
        conn.execute(
            "INSERT INTO agent3_turns (id, session_id, user_id, status, user_input, started_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (turn["id"], session_id, turn["user_id"], "running", user_input, turn["started_at"]),
        )
        fresh_session = dict(session_row)
    return turn, fresh_session


def claim_turn(session_id: str, user_id: str, user_input: str) -> dict[str, Any] | None:
    """Atomically occupy the session; replaces any waiting_user turn with the new message."""
    res = claim_turn_with_session(session_id, user_id, user_input)
    return res[0] if res else None


def claim_answer_with_state(turn_id: str, user_id: str) -> tuple[dict[str, Any], dict[str, Any]] | None:
    """Atomically transition waiting_user -> running and return (latest_turn, latest_session_snapshot)."""
    with _connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        cur = conn.execute(
            "UPDATE agent3_turns SET status = 'running' "
            "WHERE id = ? AND user_id = ? AND status = 'waiting_user'",
            (turn_id, str(user_id)),
        )
        if cur.rowcount != 1:
            return None
        turn_row = conn.execute(
            "SELECT * FROM agent3_turns WHERE id = ? AND user_id = ?",
            (turn_id, str(user_id)),
        ).fetchone()
        if not turn_row:
            return None
        session_row = conn.execute(
            "SELECT * FROM agent3_sessions WHERE id = ? AND user_id = ?",
            (turn_row["session_id"], str(user_id)),
        ).fetchone()
        if not session_row:
            return None
        return dict(turn_row), dict(session_row)


def claim_answer(turn_id: str, user_id: str) -> bool:
    return claim_answer_with_state(turn_id, user_id) is not None


def get_turn(turn_id: str, user_id: str) -> dict[str, Any] | None:
    with _connect() as conn:
        return _row(conn.execute(
            "SELECT * FROM agent3_turns WHERE id = ? AND user_id = ?",
            (turn_id, str(user_id)),
        ).fetchone())


def update_turn(
    turn_id: str,
    *,
    status: str,
    pending: dict[str, Any] | None = None,
    error: str | None = None,
) -> None:
    finished = time.time() if status in {"done", "failed", "cancelled"} else None
    pending_json = json.dumps(pending, ensure_ascii=False) if pending is not None else None
    with _connect() as conn:
        conn.execute(
            "UPDATE agent3_turns SET status = ?, pending_json = ?, error = ?, "
            "finished_at = COALESCE(?, finished_at) WHERE id = ?",
            (status, pending_json, error, finished, turn_id),
        )


def fail_stale_turns(message: str) -> list[dict[str, Any]]:
    with _connect() as conn:
        rows = [dict(r) for r in conn.execute("SELECT id, session_id FROM agent3_turns WHERE status = 'running'")]
        conn.execute(
            "UPDATE agent3_turns SET status = 'failed', error = ?, finished_at = ? WHERE status = 'running'",
            (message, time.time()),
        )
    return rows


def _active_turn(conn, session_id: str) -> dict[str, Any] | None:
    return _row(conn.execute(
        "SELECT id, status FROM agent3_turns WHERE session_id = ? AND status IN ('running', 'waiting_user') "
        "ORDER BY started_at DESC LIMIT 1",
        (session_id,),
    ).fetchone())


# ── Dual-channel events ───────────────────────────────────────────────────────

def _append_event(conn, session_id: str, turn_id: str, channel: str, event_type: str, payload: dict) -> dict[str, Any]:
    now = time.time()
    if channel == "ui":
        row = conn.execute("SELECT next_seq FROM agent3_sessions WHERE id = ?", (session_id,)).fetchone()
        seq = int(row["next_seq"]) if row else 1
        conn.execute("UPDATE agent3_sessions SET next_seq = ?, updated_at = ? WHERE id = ?", (seq + 1, now, session_id))
    else:
        # Trace events never consume UI seq numbers, keeping UI channel seq strictly contiguous for Agent2Cursor reconnect.
        seq = 0
        conn.execute("UPDATE agent3_sessions SET updated_at = ? WHERE id = ?", (now, session_id))
    conn.execute(
        "INSERT INTO agent3_events (session_id, turn_id, seq, channel, type, payload_json, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (session_id, turn_id, seq, channel, event_type, json.dumps(payload, ensure_ascii=False), now),
    )
    return {
        "session_id": session_id,
        "turn_id": turn_id,
        "seq": seq,
        "channel": channel,
        "type": event_type,
        "payload": payload,
        "created_at": now,
    }


def append_event(
    session_id: str,
    turn_id: str,
    event_type: str,
    payload: dict[str, Any],
    *,
    channel: str = "ui",
) -> dict[str, Any]:
    with _connect() as conn:
        return _append_event(conn, session_id, turn_id, channel, event_type, payload)


def _list_events(conn, session_id: str, after_seq: int = 0, channel: str | None = "ui") -> list[dict[str, Any]]:
    if channel is None:
        if after_seq > 0:
            rows = conn.execute(
                "SELECT turn_id, seq, channel, type, payload_json, created_at "
                "FROM agent3_events WHERE session_id = ? AND seq > ? ORDER BY id ASC",
                (session_id, after_seq),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT turn_id, seq, channel, type, payload_json, created_at "
                "FROM agent3_events WHERE session_id = ? ORDER BY id ASC",
                (session_id,),
            ).fetchall()
    elif channel == "trace":
        rows = conn.execute(
            "SELECT turn_id, seq, channel, type, payload_json, created_at "
            "FROM agent3_events WHERE session_id = ? AND channel = 'trace' AND id > ? ORDER BY id ASC",
            (session_id, after_seq),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT turn_id, seq, channel, type, payload_json, created_at "
            "FROM agent3_events WHERE session_id = ? AND channel = ? AND seq > ? ORDER BY seq ASC",
            (session_id, channel, after_seq),
        ).fetchall()
    return [
        {
            "session_id": session_id,
            "turn_id": r["turn_id"],
            "seq": r["seq"],
            "channel": r["channel"],
            "type": r["type"],
            "payload": json.loads(r["payload_json"] or "{}"),
            "created_at": r["created_at"],
        }
        for r in rows
    ]


def list_events(session_id: str, after_seq: int = 0, *, channel: str | None = "ui") -> list[dict[str, Any]]:
    with _connect() as conn:
        return _list_events(conn, session_id, after_seq, channel=channel)


def session_snapshot(session_id: str, after_seq: int = 0) -> dict[str, Any]:
    with _connect() as conn:
        conn.execute("BEGIN")
        return {
            "events": _list_events(conn, session_id, after_seq, channel="ui"),
            "active_turn": _active_turn(conn, session_id),
            "pending_jobs": _count_pending_image_jobs(conn, session_id),
        }


# ── Artifacts ─────────────────────────────────────────────────────────────────

def create_artifact(
    *,
    session_id: str,
    user_id: str,
    kind: str,
    url: str,
    path: str = "",
    label: str = "",
    group_id: str | None = None,
    group_type: str | None = None,
    position: int = 0,
    parent_id: str | None = None,
    root_id: str | None = None,
    source_tool_call_id: str | None = None,
    meta: dict[str, Any] | None = None,
) -> dict[str, Any]:
    artifact = {
        "id": "img_" + uuid.uuid4().hex[:10],
        "session_id": session_id,
        "user_id": str(user_id),
        "kind": kind,
        "url": url,
        "path": path,
        "label": label,
        "group_id": group_id,
        "group_type": group_type,
        "position": position,
        "parent_id": parent_id,
        "root_id": root_id,
        "source_tool_call_id": source_tool_call_id,
        "meta": meta or {},
        "created_at": time.time(),
    }
    with _connect() as conn:
        _insert_artifact(conn, artifact)
    return artifact


def delete_artifact(artifact_id: str, user_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute(
            "DELETE FROM agent3_artifacts WHERE id = ? AND user_id = ?",
            (artifact_id, str(user_id)),
        )
        return cur.rowcount == 1


def _insert_artifact(conn, a: dict[str, Any]) -> None:
    conn.execute(
        """
        INSERT INTO agent3_artifacts (
            id, session_id, user_id, kind, url, path, label,
            group_id, group_type, position, parent_id, root_id,
            source_tool_call_id, meta_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            a["id"], a["session_id"], a["user_id"], a["kind"], a["url"], a["path"], a["label"],
            a["group_id"], a["group_type"], a["position"], a["parent_id"], a["root_id"],
            a["source_tool_call_id"], json.dumps(a["meta"], ensure_ascii=False), a["created_at"],
        ),
    )


def register_job_artifact(
    job_id: str,
    turn_id: str,
    make_event,
    **fields,
) -> tuple[dict[str, Any], dict[str, Any]] | None:
    artifact = {
        "id": "img_" + uuid.uuid4().hex[:10],
        "kind": "image",
        "path": "",
        "label": "",
        "group_id": None,
        "group_type": None,
        "position": 0,
        "parent_id": None,
        "root_id": None,
        "source_tool_call_id": None,
        "created_at": time.time(),
        **fields,
    }
    artifact["user_id"] = str(artifact["user_id"])
    artifact["meta"] = {**(fields.get("meta") or {}), "job_id": job_id}
    with _connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        if conn.execute(
            "SELECT 1 FROM agent3_artifacts WHERE json_extract(meta_json, '$.job_id') = ? LIMIT 1",
            (job_id,),
        ).fetchone():
            return None
        _insert_artifact(conn, artifact)
        event = _append_event(conn, artifact["session_id"], turn_id, "ui", "artifact.created", make_event(artifact))
    return artifact, event


def get_artifact(artifact_id: str, user_id: str, *, session_id: str | None = None) -> dict[str, Any] | None:
    with _connect() as conn:
        if session_id:
            row = conn.execute(
                "SELECT * FROM agent3_artifacts WHERE id = ? AND user_id = ? AND session_id = ?",
                (artifact_id, str(user_id), session_id),
            ).fetchone()
        else:
            row = conn.execute(
                "SELECT * FROM agent3_artifacts WHERE id = ? AND user_id = ?",
                (artifact_id, str(user_id)),
            ).fetchone()
    artifact = _row(row)
    if artifact:
        artifact["meta"] = json.loads(artifact.get("meta_json") or "{}")
    return artifact


def find_job_artifact(job_id: str) -> dict[str, Any] | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM agent3_artifacts WHERE json_extract(meta_json, '$.job_id') = ? LIMIT 1",
            (job_id,),
        ).fetchone()
    artifact = _row(row)
    if artifact:
        artifact["meta"] = json.loads(artifact.get("meta_json") or "{}")
    return artifact


def list_artifacts(session_id: str, limit: int = 50) -> list[dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT id, kind, url, path, label, group_id, group_type, position, parent_id, root_id, "
            "source_tool_call_id, meta_json, created_at "
            "FROM agent3_artifacts WHERE session_id = ? ORDER BY created_at ASC LIMIT ?",
            (session_id, limit),
        ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["meta"] = json.loads(d.get("meta_json") or "{}")
        out.append(d)
    return out


def character_artifact_ids(session_id: str) -> dict[str, str]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT id, meta_json FROM agent3_artifacts WHERE session_id = ? AND kind = 'character_ref'",
            (session_id,),
        ).fetchall()
    return {json.loads(r["meta_json"] or "{}").get("image_id"): r["id"] for r in rows}


def turn_characters(turn_id: str) -> list[dict[str, Any]]:
    with _connect() as conn:
        row = conn.execute(
            "SELECT payload_json FROM agent3_events WHERE turn_id = ? AND channel = 'ui' AND type = 'turn.started' LIMIT 1",
            (turn_id,),
        ).fetchone()
    return json.loads(row["payload_json"]).get("characters") or [] if row else []


def turn_skill(turn_id: str) -> str:
    with _connect() as conn:
        row = conn.execute(
            "SELECT payload_json FROM agent3_events WHERE turn_id = ? AND channel = 'ui' AND type = 'turn.started' LIMIT 1",
            (turn_id,),
        ).fetchone()
    return str(json.loads(row["payload_json"]).get("skill") or "") if row else ""


# ── Idempotency ledger ────────────────────────────────────────────────────────

def claim_idempotency(key: str, session_id: str, user_id: str, turn_id: str) -> bool:
    """Return True if this action key is freshly claimed; False if already submitted."""
    with _connect() as conn:
        cur = conn.execute(
            "INSERT OR IGNORE INTO agent3_idempotency "
            "(idempotency_key, session_id, user_id, turn_id, status, created_at) "
            "VALUES (?, ?, ?, ?, 'claimed', ?)",
            (key, session_id, str(user_id), turn_id, time.time()),
        )
        return cur.rowcount == 1


def complete_idempotency(key: str, *, job_id: str = "", artifact_id: str = "", status: str = "done") -> None:
    with _connect() as conn:
        conn.execute(
            "UPDATE agent3_idempotency SET job_id = ?, artifact_id = ?, status = ? WHERE idempotency_key = ?",
            (job_id, artifact_id, status, key),
        )


def idempotency_job_id(key: str, session_id: str, user_id: str) -> str:
    """Resolve the original submission for a duplicate without inventing a receipt."""
    with _connect() as conn:
        row = conn.execute(
            "SELECT job_id FROM agent3_idempotency WHERE idempotency_key = ? AND session_id = ? AND user_id = ?",
            (key, session_id, str(user_id)),
        ).fetchone()
    return str(row[0] or "") if row else ""


def release_idempotency(key: str) -> None:
    """Only call if submission failed BEFORE reaching any upstream provider."""
    with _connect() as conn:
        conn.execute("DELETE FROM agent3_idempotency WHERE idempotency_key = ? AND job_id = ''", (key,))


# ── Recovery & backfill queries ───────────────────────────────────────────────

def _count_pending_image_jobs(conn, session_id: str) -> int:
    row = conn.execute(
        """
        SELECT COUNT(*) FROM ai_image_jobs j
        WHERE """ + _AGENT3_JOB_SQL + """
          AND json_extract(j.request_meta_json, '$.session_id') = ?
          AND (j.status IN ('pending', 'queued', 'processing', 'running')
               OR (""" + _UNDELIVERED_SQL + """ AND COALESCE(j.updated_at, j.created_at) > ?))
        """,
        (session_id, time.time() - UNDELIVERED_WINDOW_SECONDS),
    ).fetchone()
    return int(row[0] or 0)


def list_undelivered_job_ids() -> list[str]:
    now = time.time()
    with _connect() as conn:
        return [r[0] for r in conn.execute(
            """
            SELECT j.id FROM ai_image_jobs j
            WHERE """ + _AGENT3_JOB_SQL + " AND " + _UNDELIVERED_SQL + """
              AND COALESCE(j.updated_at, j.created_at) BETWEEN ? AND ?
            ORDER BY j.updated_at LIMIT 50
            """,
            (now - DELIVERY_MAX_AGE_SECONDS, now - DELIVERY_GRACE_SECONDS),
        )]


def take_unannounced_recovered(session_id: str) -> list[dict[str, Any]]:
    with _connect() as conn:
        rows = [dict(r) for r in conn.execute(
            """
            SELECT id, label FROM agent3_artifacts WHERE session_id = ?
              AND json_extract(meta_json, '$.recovered') = 1
              AND COALESCE(json_extract(meta_json, '$.announced'), 0) = 0
            ORDER BY created_at
            """,
            (session_id,),
        )]
        conn.executemany(
            "UPDATE agent3_artifacts SET meta_json = json_set(meta_json, '$.announced', 1) WHERE id = ?",
            [(r["id"],) for r in rows],
        )
    return rows
