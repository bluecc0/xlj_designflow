import asyncio
import json
import os
import tempfile
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import HTTPException

from backend import job_store, main, usage_quota
from backend.agent2 import routes as agent2_routes
from backend.agent2 import tools as agent2_tools
from backend.config import settings


def _make_request(user: dict):
    return SimpleNamespace(state=SimpleNamespace(user=user), headers={})


class UsageQuotaTest(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_quota.db"
        self.users_path = Path(self.tmpdir.name) / "login_users.json"

        self.orig_db_path = job_store._DB_PATH
        self.orig_users_path = settings.login_users_path
        self.orig_allowed_users = list(settings.allowed_login_users)

        job_store._DB_PATH = self.db_path
        settings.login_users_path = self.users_path
        settings.save_login_users([
            {"id": "admin", "username": "管理员", "role": "admin", "password_hash": ""},
            {"id": "alice", "username": "Alice", "role": "user", "password_hash": "", "daily_cost_limit_cny": 10.0},
            {"id": "bob", "username": "Bob", "role": "user", "password_hash": ""},
            {"id": "paused", "username": "Paused", "role": "user", "password_hash": "", "daily_cost_limit_cny": 0.0},
        ])
        job_store.init_db()

    def tearDown(self):
        from backend import model_routing
        model_routing.set_usage_user(None)
        job_store._DB_PATH = self.orig_db_path
        settings.login_users_path = self.orig_users_path
        settings.allowed_login_users = self.orig_allowed_users
        self.tmpdir.cleanup()

    def test_normalize_daily_cost_limit(self):
        self.assertIsNone(usage_quota.normalize_daily_cost_limit(None))
        self.assertIsNone(usage_quota.normalize_daily_cost_limit(""))
        self.assertIsNone(usage_quota.normalize_daily_cost_limit("   "))
        self.assertEqual(usage_quota.normalize_daily_cost_limit(0), 0.0)
        self.assertEqual(usage_quota.normalize_daily_cost_limit("10"), 10.0)
        self.assertEqual(usage_quota.normalize_daily_cost_limit("10.567"), 10.57)

        for bad in (-1, "-0.01", True, False, "abc", float("nan"), float("inf"), 10_000_000):
            with self.assertRaises(ValueError):
                usage_quota.normalize_daily_cost_limit(bad)

    def test_config_persists_daily_cost_limit(self):
        self.assertEqual(settings.get_user_daily_cost_limit_cny("alice"), 10.0)
        self.assertIsNone(settings.get_user_daily_cost_limit_cny("bob"))
        self.assertEqual(settings.get_user_daily_cost_limit_cny("paused"), 0.0)

        settings.reload_login_users()
        self.assertEqual(settings.get_user_daily_cost_limit_cny("alice"), 10.0)
        self.assertIsNone(settings.get_user_daily_cost_limit_cny("bob"))
        self.assertEqual(settings.get_user_daily_cost_limit_cny("paused"), 0.0)

    def test_daily_quota_counts_done_inflight_and_llm_excludes_yesterday_failed_and_free(self):
        now = time.time()
        yesterday = now - 86400 - 60

        with patch.dict(os.environ, {"COST_CENTER_USD_TO_CNY": "7.2"}):
            # Yesterday's expensive job should NOT count today
            job_store.save_ai_image_job(
                job_id="old-job", user_id="alice", status="done",
                model="gpt-image-2.6", provider="apimart", prompt="old", size="1024x1024",
                created_at=yesterday,
            )
            job_store.update_ai_image_job_cost("old-job", cost=5.0)

            # Failed job today should NOT count
            job_store.save_ai_image_job(
                job_id="failed-job", user_id="alice", status="failed",
                model="gpt-image-2.6", provider="apimart", prompt="fail", size="1024x1024",
                created_at=now,
            )

            # Free local op today should NOT count
            job_store.save_ai_image_job(
                job_id="local-job", user_id="alice", status="done",
                model="local-upscale", provider="local", prompt="upscale", size="1024x1024",
                created_at=now,
            )

            # Done paid image job today: $1.00 = ¥7.20
            job_store.save_ai_image_job(
                job_id="done-img", user_id="alice", status="done",
                model="gpt-image-2.6", provider="apimart", prompt="poster", size="1024x1024",
                created_at=now,
            )
            job_store.update_ai_image_job_cost("done-img", cost=1.0)

            # LLM call today: $0.25 = ¥1.80 -> total ¥9.00 (< ¥10.00)
            job_store.record_llm_usage(
                user_id="alice", source="agent2", provider="apimart",
                model="gpt-5", input_tokens=1000, output_tokens=500, cost=0.25,
            )

            status = usage_quota.check_user_quota({"id": "alice"}, action="AI 生图", now=now)
            self.assertFalse(status["exceeded"])
            self.assertEqual(status["used_cny"], 9.0)
            self.assertEqual(status["remaining_cny"], 1.0)

            # In-flight paid image job today: $0.20 = ¥1.44 -> total ¥10.44 (>= ¥10.00)
            job_store.save_ai_image_job(
                job_id="inflight-img", user_id="alice", status="processing",
                model="gpt-image-2.6", provider="apimart", prompt="poster2", size="1024x1024",
                created_at=now,
            )
            with job_store._connect() as conn:
                conn.execute("UPDATE ai_image_jobs SET cost = 0.20 WHERE id = 'inflight-img'")
                conn.commit()

            with self.assertRaises(usage_quota.QuotaExceededError) as ctx:
                usage_quota.check_user_quota({"id": "alice"}, action="AI 生图", now=now)
            self.assertIn("已达上限", ctx.exception.message)
            self.assertIn("AI 生图", ctx.exception.message)

            # Unlimited user Bob is never blocked
            bob_status = usage_quota.check_user_quota({"id": "bob"}, action="AI 生图", now=now)
            self.assertFalse(bob_status["exceeded"])
            self.assertIsNone(bob_status["limit_cny"])

            # Zero-limit user Paused is immediately blocked
            with self.assertRaises(usage_quota.QuotaExceededError) as paused_ctx:
                usage_quota.check_user_quota({"id": "paused"}, action="AI 生图", now=now)
            self.assertIn("¥0.00", paused_ctx.exception.message)

    def test_admin_users_crud_and_auth_quota_endpoints(self):
        admin_req = _make_request({"id": "admin", "username": "管理员", "role": "admin"})
        alice_req = _make_request({"id": "alice", "username": "Alice", "role": "user"})

        # GET /admin/users includes quota fields
        res = main.admin_users(admin_req)
        users_by_id = {u["id"]: u for u in res["users"]}
        self.assertEqual(users_by_id["alice"]["daily_cost_limit_cny"], 10.0)
        self.assertEqual(users_by_id["alice"]["today_cost_cny"], 0.0)
        self.assertFalse(users_by_id["alice"]["today_quota_exceeded"])
        self.assertIsNone(users_by_id["bob"]["daily_cost_limit_cny"])
        self.assertTrue(users_by_id["paused"]["today_quota_exceeded"])

        # POST /admin/users with daily_cost_limit_cny
        created = main.admin_create_user(admin_req, {
            "username": "Charlie",
            "role": "user",
            "password": "secret",
            "daily_cost_limit_cny": 15.5,
        })
        self.assertEqual(created["user"]["daily_cost_limit_cny"], 15.5)
        self.assertEqual(settings.get_user_daily_cost_limit_cny("charlie"), 15.5)

        # PUT /admin/users/{id} updates and clears daily_cost_limit_cny
        updated = main.admin_update_user(admin_req, "charlie", {"daily_cost_limit_cny": 20})
        self.assertEqual(updated["user"]["daily_cost_limit_cny"], 20.0)
        cleared = main.admin_update_user(admin_req, "charlie", {"daily_cost_limit_cny": None})
        self.assertIsNone(cleared["user"]["daily_cost_limit_cny"])
        self.assertIsNone(settings.get_user_daily_cost_limit_cny("charlie"))

        # Invalid limit returns 400
        with self.assertRaises(HTTPException) as bad_ctx:
            main.admin_update_user(admin_req, "charlie", {"daily_cost_limit_cny": -5})
        self.assertEqual(bad_ctx.exception.status_code, 400)

        # GET /auth/quota returns current user's status
        quota = main.auth_quota(alice_req)
        self.assertEqual(quota["user_id"], "alice")
        self.assertEqual(quota["limit_cny"], 10.0)
        self.assertFalse(quota["exceeded"])

    def test_paid_endpoints_and_agent2_block_when_over_quota(self):
        paused_user = {"id": "paused", "username": "Paused", "role": "user"}
        paused_req = _make_request(paused_user)

        # /chat blocked with 429
        chat_req = main.ChatRequest(messages=[main.ChatMessage(role="user", content="hello")])
        with self.assertRaises(HTTPException) as chat_exc:
            asyncio.run(main.chat_endpoint(chat_req, paused_req))
        self.assertEqual(chat_exc.exception.status_code, 429)

        # start_image_operation blocks paid layer_extract with 429
        with self.assertRaises(HTTPException) as layer_exc:
            main.start_image_operation(paused_user, "layer_extract", "j1", Path("/tmp/a.png"), "/output/a.png")
        self.assertEqual(layer_exc.exception.status_code, 429)

        # Agent2 _submit_image returns quota_exceeded without calling upstream
        ctx = SimpleNamespace(user=paused_user, state={})
        res = asyncio.run(agent2_tools._submit_image(ctx, {"images": [{"prompt": "cat"}]}, lambda: None))
        self.assertEqual(res.get("code"), "quota_exceeded")
        self.assertFalse(res.get("submitted"))

        # Agent2 send_message blocked with 429 before claiming turn
        with patch.object(agent2_routes.store, "get_session", return_value={"id": "s1", "user_id": "paused"}):
            with self.assertRaises(HTTPException) as agent_exc:
                asyncio.run(agent2_routes.send_message(paused_req, "s1", message="画张图"))
            self.assertEqual(agent_exc.exception.status_code, 429)


if __name__ == "__main__":
    unittest.main()
