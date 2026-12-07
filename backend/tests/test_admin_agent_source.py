"""Admin HTTP regressions for durable v2/v3 provenance; never use a live DB."""
from __future__ import annotations

import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import job_store, main
from backend.agent2 import store as v2_store
from backend.agent_v3 import store as v3_store
from backend.models import SpecialComposeJob, SpecialComposeRequest


class AdminAgentSourceTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.now = time.time()
        self.user = {"id": "designer", "username": "designer", "role": "admin"}
        for target, attr, value in [
            (job_store, "_DB_PATH", Path(temp.name) / "jobs.db"),
            (job_store.settings, "allowed_login_users", [self.user]),
            (main, "_get_session_user", lambda request: self.user),
        ]:
            p = patch.object(target, attr, value)
            p.start()
            self.addCleanup(p.stop)
        job_store.init_db()
        # No lifespan: production recovery loops and service probes must not run.
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)

    def get(self, path, **params):
        response = self.client.get(path, params=params)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def image(self, jid, meta, *, status="done", provider="sub2api", created_at=None):
        # Raw insertion represents historical records with no new writer involved.
        with job_store._connect() as conn:
            conn.execute(
                "INSERT INTO ai_image_jobs (id,user_id,status,model,prompt,size,provider,created_at,request_meta_json) "
                "VALUES (?, 'designer', ?, 'gpt-image-2.6', 'Agent ordinary prompt', 'auto', ?, ?, ?)",
                (jid, status, provider, self.now if created_at is None else created_at, meta),
            )

    def test_historical_and_new_sources_reach_list_filter_detail_and_overview(self):
        self.image("v2-old", '{"source":"agent2"}')
        self.image("v3-old", '{"source":"agent3"}', provider="apimart", created_at=self.now - 2 * 86400)
        self.image("v3-outfit", '{"source":"agent3","operation":"outfit-change"}')
        self.image("v3-cancelled", '{"source":"agent3","recovery":{"phase":"cancelled"}}', status="failed")
        for jid, meta in [("normal", "{}"), ("missing", '{"session_id":"s","turn_id":"t"}'),
                          ("unknown", '{"source":"other"}'), ("invalid", "not json"),
                          ("array", "[]"), ("null", "null")]:
            self.image(jid, meta)
        # A new job can be saved several times without creating another task.
        for _ in range(2):
            job_store.save_ai_image_job(job_id="v3-new", user_id="designer", status="done",
                model="nano-banana-pro", prompt="simulated", size="auto", provider="tuzi",
                request_meta={"source": "agent3"}, created_at=self.now)
        request = SpecialComposeRequest(file_id="f", page_id="p", frame_ids=["a"], sku="TEST", fields={})
        for source in ("agent2", "agent3", ""):
            job = SpecialComposeJob(id=f"special-{source or 'normal'}", user_id="designer", request=request,
                                    source=source, created_at=self.now)
            job_store.save_special_job(job)
            job_store.save_special_job(job.model_copy(update={"source": ""}))

        expected_images = {"v2-old", "v3-old", "v3-outfit", "v3-cancelled", "v3-new"}
        expected_agent = expected_images | {"special-agent2", "special-agent3"}
        listed = self.get("/admin/tasks", source="agent")
        self.assertEqual(listed["total"], 7)
        self.assertEqual({t["id"] for t in listed["tasks"]}, expected_agent)
        self.assertTrue(all(t["source"] == "agent" for t in listed["tasks"]))
        normal = self.get("/admin/tasks", source="normal")
        self.assertEqual(normal["total"], 7)
        self.assertFalse(expected_agent & {t["id"] for t in normal["tasks"]})
        self.assertEqual(self.get("/admin/tasks")["total"], 14)
        filtered = self.get("/admin/tasks", source="agent", task_type="ai_image", provider="apimart")
        self.assertEqual([t["id"] for t in filtered["tasks"]], ["v3-old"])
        page = self.get("/admin/tasks", source="agent", offset=2, limit=2)
        self.assertEqual((page["total"], len(page["tasks"])), (7, 2))
        for jid, version in [("v2-old", "agent2"), ("v3-old", "agent3"), ("v3-new", "agent3")]:
            detail = self.get(f"/admin/tasks/ai_image/{jid}")["task"]
            self.assertEqual(detail["request"]["source"], version)
        self.assertEqual(self.get("/admin/tasks/special/special-agent3")["task"]["source"], "agent3")

        overview = self.get("/admin/overview", hours=0)
        self.assertEqual(overview["summary"]["total"], 14)
        breakdown = {b["type"]: b for b in overview["breakdown"]}
        self.assertEqual((breakdown["ai_image"]["total"], breakdown["ai_image"]["agent"]), (11, 5))
        self.assertEqual((breakdown["special"]["total"], breakdown["special"]["agent"]), (3, 2))
        self.assertEqual((overview["agent"]["images"], overview["agent"]["images_done"], overview["agent"]["special"]), (5, 4, 2))
        self.assertEqual(sum(b["total"] for b in overview["series"]), 14)
        self.assertEqual(overview["summary"]["cancelled"], 1)
        # Historical rows are classified on read, without rewriting metadata.
        with job_store._connect() as conn:
            self.assertEqual(conn.execute("SELECT request_meta_json FROM ai_image_jobs WHERE id='v3-old'").fetchone()[0],
                             '{"source":"agent3"}')

    def test_usage_combines_versions_namespaces_sessions_and_excludes_test_users(self):
        v2_store.init_tables()
        v3_store.init_tables()
        with job_store._connect() as conn:
            conn.execute("INSERT INTO users (id,username,username_key,created_at,is_test) VALUES ('bot','bot','bot',?,1)", (self.now,))
            for version, rows in [
                ("agent2", [("t", "s", "designer", "done", self.now),
                            ("t-old", "old", "designer", "done", self.now - 40 * 86400)]),
                ("agent3", [("t", "s", "designer", "done", self.now),
                            ("t-fail", "s", "designer", "failed", self.now),
                            ("t-stop", "s2", "second", "cancelled", self.now),
                            ("t-bot", "sb", "bot", "failed", self.now)]),
            ]:
                conn.executemany(f"INSERT INTO {version}_turns (id,session_id,user_id,status,started_at) VALUES (?,?,?,?,?)", rows)
        for jid in ("one", "two"):
            self.image(jid, '{"source":"agent3"}')
        # Registering results adds artifacts, never another image task.
        v3_store.create_artifact(session_id="s", user_id="designer", kind="image", url="/simulated.png",
                                 meta={"job_id": "one"})
        usage = self.get("/admin/overview", hours=24)["agent"]
        self.assertEqual(usage, {"sessions": 3, "turns": 4, "failed_turns": 1, "cancelled_turns": 1,
                                 "users": 2, "images": 2, "images_done": 2, "special": 0, "images_per_turn": 0.5})
        self.assertEqual(self.get("/admin/tasks", source="agent")["total"], 2)

    def test_v3_only_and_v2_only_databases_are_supported(self):
        for version, init in [("agent3", v3_store.init_tables), ("agent2", v2_store.init_tables)]:
            with self.subTest(version=version):
                init()
                with job_store._connect() as conn:
                    conn.execute(f"INSERT INTO {version}_turns (id,session_id,user_id,status,started_at) VALUES ('t','s','designer','done',?)", (self.now,))
                self.assertEqual(self.get("/admin/overview")["agent"]["turns"], 1)
                with job_store._connect() as conn:
                    conn.execute(f"DROP TABLE {version}_turns")


if __name__ == "__main__":
    unittest.main()
