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

            # Free local op and free sub2api op today should NOT count
            job_store.save_ai_image_job(
                job_id="local-job", user_id="alice", status="done",
                model="local-upscale", provider="local", prompt="upscale", size="1024x1024",
                created_at=now,
            )
            job_store.save_ai_image_job(
                job_id="sub2api-img", user_id="alice", status="done",
                model="gpt-image-2.6", provider="sub2api", prompt="free sub2api", size="1024x1024",
                created_at=now,
            )
            job_store.update_ai_image_job_cost("sub2api-img", cost=2.5)
            job_store.record_llm_usage(
                user_id="alice", source="agent2", provider="sub2api",
                model="gpt-6.1-sol", input_tokens=50000, output_tokens=5000, cost=3.0,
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
        from backend import ai_image, model_routing

        paused_user = {"id": "paused", "username": "Paused", "role": "user"}
        paused_req = _make_request(paused_user)

        # When Sub2API is NOT configured, /chat and Agent2 are blocked with 429
        with patch.object(settings, "cliproxy_base_url", ""), patch.object(settings, "cliproxy_api_key", ""), \
             patch.object(settings, "chat_llm_base_url", ""), patch.object(settings, "chat_llm_api_key", ""), \
             patch.object(settings, "agent_llm_base_url", ""), patch.object(settings, "agent_llm_api_key", ""):
            chat_req = main.ChatRequest(messages=[main.ChatMessage(role="user", content="hello")])
            with self.assertRaises(HTTPException) as chat_exc:
                asyncio.run(main.chat_endpoint(chat_req, paused_req))
            self.assertEqual(chat_exc.exception.status_code, 429)

            with patch.dict(os.environ, {"AGENT2_ALLOW_NEW_WORK": "1"}, clear=False), \
                 patch.object(agent2_routes.store, "get_session", return_value={"id": "s1", "user_id": "paused"}):
                with self.assertRaises(HTTPException) as agent_exc:
                    asyncio.run(agent2_routes.send_message(paused_req, "s1", message="画张图"))
                self.assertEqual(agent_exc.exception.status_code, 429)

        # Paid-only layer_extract is always blocked with 429 even when Sub2API is configured
        with patch.object(settings, "cliproxy_base_url", "https://sub2.example"), \
             patch.object(settings, "cliproxy_api_key", "sub-key"), \
             patch.object(settings, "ai_image_base_url", "https://apimart.example"), \
             patch.object(settings, "ai_image_api_key", "api-key"):
            with self.assertRaises(HTTPException) as layer_exc:
                main.start_image_operation(paused_user, "layer_extract", "j1", Path("/tmp/a.png"), "/output/a.png")
            self.assertEqual(layer_exc.exception.status_code, 429)

            # LLM routes for over-quota user are strictly filtered to sub2api only (no apimart fallback)
            model_routing.set_usage_user("paused")
            routes = model_routing.get_model_routes("chat_llm")
            self.assertTrue(len(routes) >= 1)
            self.assertTrue(all(r.provider == "sub2api" for r in routes))
            self.assertTrue(model_routing.has_free_model_route("chat_llm"))

            # Image routing: 1K GPT Image 2.6 can use free Sub2API, but 4K / Nano Banana / explicit APIMart cannot
            self.assertTrue(ai_image.can_route_image_via_sub2api("gpt-image-2.6", resolution="1K"))
            self.assertFalse(ai_image.can_route_image_via_sub2api("gpt-image-2.6", resolution="4K"))
            self.assertFalse(ai_image.can_route_image_via_sub2api("nano-banana-pro", resolution="1K"))
            self.assertFalse(ai_image.can_route_image_via_sub2api("gpt-image-2.6", provider="apimart", resolution="1K"))

            # Over-quota user allowed on free route gets force_free_route=True
            allowed_status = usage_quota.check_user_quota(paused_user, action="AI 生图", allow_free_route=True)
            self.assertTrue(allowed_status["force_free_route"])

            # smart_generate_image_async blocks paid-only model for over-quota user without calling APIMart
            with self.assertRaises(usage_quota.QuotaExceededError):
                asyncio.run(ai_image.smart_generate_image_async(
                    model="nano-banana-pro", prompt="cat", resolution="1K", user_id="paused",
                ))

    def test_sub2api_failover_bills_paid_provider_and_stops_if_quota_exhausted_midflight(self):
        from backend import ai_image

        now = time.time()
        with patch.dict(os.environ, {"COST_CENTER_USD_TO_CNY": "7.2"}), \
             patch.object(settings, "cliproxy_base_url", "https://sub2.example"), \
             patch.object(settings, "cliproxy_api_key", "sub-key"), \
             patch.object(settings, "ai_image_base_url", "https://apimart.example"), \
             patch.object(settings, "ai_image_api_key", "api-key"):
            # Case 1: Under quota -> Sub2API fails -> fails over to APIMart -> job billed as paid
            job_store.save_ai_image_job(
                job_id="failover-job", user_id="alice", status="processing",
                model="gpt-image-2.6", provider="sub2api", prompt="poster", size="1024x1024",
                created_at=now,
            )
            # Initially on sub2api -> ¥0.00
            self.assertEqual(usage_quota.get_user_daily_quota_status("alice", now=now)["used_cny"], 0.0)
            # Fails over to apimart and finishes with $0.50 = ¥3.60
            job_store.save_ai_image_job(
                job_id="failover-job", user_id="alice", status="done",
                model="gpt-image-2.6", provider="apimart", prompt="poster", size="1024x1024",
                created_at=now,
            )
            job_store.update_ai_image_job_cost("failover-job", cost=0.50)
            self.assertEqual(usage_quota.get_user_daily_quota_status("alice", now=now)["used_cny"], 3.6)

            # Case 2: Under quota at start, Sub2API fails, and while failing user exhausts quota ->
            # paid failover MUST NOT be invoked.
            paid_called = {"count": 0}

            async def fake_sub2api_fail(*args, **kwargs):
                # Exhaust alice's remaining quota during the sub2api attempt
                job_store.save_ai_image_job(
                    job_id="other-paid-job", user_id="alice", status="done",
                    model="gpt-image-2.6", provider="apimart", prompt="other", size="1024x1024",
                    created_at=now,
                )
                job_store.update_ai_image_job_cost("other-paid-job", cost=2.0)  # +¥14.40 -> over ¥10.00
                raise RuntimeError("sub2api temporary outage")

            async def fake_paid_should_not_run(*args, **kwargs):
                paid_called["count"] += 1
                return {"url": "/output/x.png", "provider": "apimart"}

            with patch.object(ai_image, "generate_sub2api_async", side_effect=fake_sub2api_fail), \
                 patch.object(ai_image, "generate_image_async", side_effect=fake_paid_should_not_run), \
                 patch.object(ai_image, "generate_image_with_reference_async", side_effect=fake_paid_should_not_run):
                with self.assertRaises(usage_quota.QuotaExceededError):
                    asyncio.run(ai_image.smart_generate_image_async(
                        model="gpt-image-2.6", prompt="cat", resolution="1K", user_id="alice",
                    ))
            self.assertEqual(paid_called["count"], 0)

    def test_all_remaining_paid_endpoints_and_midfailover_llm_guard(self):
        from backend import ai_image, model_routing
        from backend.agent2 import image_ops as agent2_image_ops

        paused_user = {"id": "paused", "username": "Paused", "role": "user"}
        paused_req = _make_request(paused_user)
        non_admin_req = _make_request({"id": "alice", "username": "Alice", "role": "user"})

        # Non-admin cannot modify user quotas
        with self.assertRaises(HTTPException) as forb:
            main.admin_update_user(non_admin_req, "bob", {"daily_cost_limit_cny": 5})
        self.assertEqual(forb.exception.status_code, 403)

        # submit_outpainting_job (BFL paid-only) blocked with 429
        with self.assertRaises(HTTPException) as outp:
            asyncio.run(main.submit_outpainting_job(
                paused_user, {"outpaint": {"left": 100}},
                source=Path("/tmp/a.png"), source_kind="internal_url",
                source_image_url="/output/a.png", client_request_id="req-1", mode="standard",
            ))
        self.assertEqual(outp.exception.status_code, 429)

        # /ai-image: paid-only model blocked with 429 even when Sub2API is configured
        with patch.object(settings, "cliproxy_base_url", "https://sub2.example"), \
             patch.object(settings, "cliproxy_api_key", "sub-key"), \
             patch.object(settings, "ai_image_api_key", "api-key"):
            with self.assertRaises(HTTPException) as img_exc:
                asyncio.run(main.ai_image_endpoint(
                    request=paused_req,
                    model="nano-banana-pro",
                    provider="",
                    prompt="poster",
                    display_prompt="",
                    size="1024x1024",
                    resolution="1K",
                    variant="flare",
                    quality="auto",
                    skill="",
                    planned_prompt="",
                    prompt_trace="",
                    chat_session_id="",
                    image=[],
                    ref_previews="",
                    batch_count=1,
                    client_request_id="",
                    character_ids="",
                ))
            self.assertEqual(img_exc.exception.status_code, 429)

            # /ai-image/retry: FLUX VTO job blocked with 429
            job_store.save_ai_image_job(
                job_id="flux-retry-1", user_id="paused", status="failed",
                model=main.FLUX_VTO_MODEL, provider=main.PROVIDER_BFL,
                prompt="vto", size="1024x1024",
            )
            async def _retry_json():
                return {"job_id": "flux-retry-1"}
            retry_req = SimpleNamespace(state=SimpleNamespace(user=paused_user), headers={}, json=_retry_json)
            with self.assertRaises(HTTPException) as retry_exc:
                asyncio.run(main.ai_image_retry(retry_req))
            self.assertEqual(retry_exc.exception.status_code, 429)

        # /inspiration/{id}/describe: cached describe is still FREE & allowed; uncached without Sub2API is 429
        cached_post = {"id": "p-cached", "vlm_prompt": "cached prompt", "vlm_description": "desc"}
        with patch.object(main, "get_inspiration_post", return_value=cached_post):
            res = asyncio.run(main.describe_inspiration(paused_req, "p-cached"))
            self.assertTrue(res["cached"])
            self.assertEqual(res["prompt"], "cached prompt")

        # Uncached describe without Sub2API VLM (using real get_model_routes, no mock!) must return 429, NOT 503
        uncached_post = {"id": "p-new", "vlm_prompt": "", "image_url": "/output/a.png", "job_id": ""}
        with patch.object(main, "get_inspiration_post", return_value=uncached_post), \
             patch.object(main, "find_inspiration_vlm_cache", return_value=None), \
             patch.object(settings, "cliproxy_base_url", ""), \
             patch.object(settings, "cliproxy_api_key", ""), \
             patch.object(settings, "ai_image_base_url", "https://apimart.example"), \
             patch.object(settings, "ai_image_api_key", "api-key"), \
             patch.object(settings, "current_vlm_config", return_value=("https://apimart.example", "api-key", "qwen-vl-max")):
            with self.assertRaises(HTTPException) as desc_exc:
                asyncio.run(main.describe_inspiration(paused_req, "p-new"))
            self.assertEqual(desc_exc.exception.status_code, 429)

        # /agent-skills/{name}/plan/stream blocked with 429 when no Sub2API
        with patch.object(main, "has_free_model_route", return_value=False):
            with self.assertRaises(HTTPException) as plan_exc:
                asyncio.run(main.agent_skill_plan_stream_endpoint(paused_req, "demo-skill", prompt="plan this"))
            self.assertEqual(plan_exc.exception.status_code, 429)

        # /agent2/turns/{id}/answer blocked with 429 when no Sub2API
        with patch.dict(os.environ, {"AGENT2_ALLOW_NEW_WORK": "1"}, clear=False), \
             patch.object(agent2_routes, "has_free_model_route", return_value=False), \
             patch.object(agent2_routes.store, "get_turn", return_value={"id": "t1", "session_id": "s1"}), \
             patch.object(agent2_routes.store, "get_session", return_value={"id": "s1", "user_id": "paused"}):
            with self.assertRaises(HTTPException) as ans_exc:
                asyncio.run(agent2_routes.answer(paused_req, "t1", answer="继续"))
            self.assertEqual(ans_exc.exception.status_code, 429)

        # Agent2 analyze_image & outfit_change_tool return quota_exceeded when no Sub2API
        ctx = SimpleNamespace(user=paused_user, state={})
        with patch.object(model_routing, "has_free_model_route", return_value=False):
            res_analyze = asyncio.run(agent2_tools.analyze_image(ctx, {"image_id": "img_1"}))
            self.assertEqual(res_analyze.get("code"), "quota_exceeded")

        with patch.object(settings, "cliproxy_base_url", ""), patch.object(settings, "cliproxy_api_key", ""):
            res_outfit = asyncio.run(agent2_image_ops.outfit_change_tool(ctx, {"person_image_id": "img_1"}))
            self.assertEqual(res_outfit.get("code"), "quota_exceeded")

        # routed_chat_completion mid-failover guard: Sub2API fails and user exhausts quota -> skips paid APIMart
        sub_route = model_routing.ModelRoute("sub2api", "https://sub2.example", "k1", "m1", "")
        paid_route = model_routing.ModelRoute("apimart", "https://api.example", "k2", "m2", "")
        called_providers: list[str] = []

        class _FakeClient:
            def __init__(self, **kwargs):
                pass
            async def __aenter__(self):
                return self
            async def __aexit__(self, *a):
                return False
            async def post(self, url, **kwargs):
                if "sub2.example" in url:
                    called_providers.append("sub2api")
                    # Exhaust alice's quota during sub2api failure
                    job_store.save_ai_image_job(
                        job_id="llm-midflight-exhaust", user_id="alice", status="done",
                        model="gpt-image-2.6", provider="apimart", prompt="p", size="1024x1024",
                        created_at=time.time(),
                    )
                    job_store.update_ai_image_job_cost("llm-midflight-exhaust", cost=5.0)
                    raise model_routing.ModelRoutingError("sub2api down")
                called_providers.append("apimart")
                raise AssertionError("Paid apimart route must not be called once quota is exhausted")

        model_routing.set_usage_user("alice")
        with patch.object(model_routing, "get_model_routes", return_value=[sub_route, paid_route]), \
             patch.object(model_routing.httpx, "AsyncClient", _FakeClient):
            with self.assertRaises(model_routing.ModelRoutingError) as llm_exc:
                asyncio.run(model_routing.routed_chat_completion("chat_llm", {"messages": [{"role": "user", "content": "hi"}]}))
            self.assertIn("今日付费额度已达上限", str(llm_exc.exception))
        self.assertEqual(called_providers, ["sub2api"])

    def test_review_regressions_self_blocking_gif_retry_and_agent2_stream_guard(self):
        from backend import ai_image, model_routing
        from backend.agent2 import engine as agent2_engine

        # Regression P0-1: A freshly persisted processing/auto job whose estimated cost exceeds
        # remaining limit must NOT self-block inside smart_generate_image_async.
        settings.save_login_users([
            *settings.allowed_login_users,
            {"id": "lowcap", "username": "LowCap", "role": "user", "password_hash": "", "daily_cost_limit_cny": 0.50},
        ])
        now = time.time()
        with patch.dict(os.environ, {"COST_CENTER_USD_TO_CNY": "7.2"}), \
             patch.object(settings, "cliproxy_base_url", ""), \
             patch.object(settings, "cliproxy_api_key", ""), \
             patch.object(settings, "ai_image_base_url", "https://apimart.example"), \
             patch.object(settings, "ai_image_api_key", "api-key"):
            job_store.save_ai_image_job(
                job_id="self-job-2k", user_id="lowcap", status="processing",
                model="gpt-image-2.6", provider="auto", prompt="2k poster",
                size="2048x2048", resolution="2K", created_at=now,
            )
            called = {"count": 0}

            async def fake_apimart(*args, **kwargs):
                called["count"] += 1
                return {"url": "/output/ok.png", "provider": "apimart"}

            with patch.object(ai_image, "generate_image_async", side_effect=fake_apimart):
                res = asyncio.run(ai_image.smart_generate_image_async(
                    model="gpt-image-2.6", prompt="2k poster", resolution="2K",
                    size="2048x2048", user_id="lowcap", routing_job_id="self-job-2k",
                ))
            self.assertEqual(called["count"], 1)
            self.assertEqual(res["url"], "/output/ok.png")

        # Regression P3-1: Retrying a GIF job when over quota must be blocked with 429 even if Sub2API is configured
        paused_user = {"id": "paused", "username": "Paused", "role": "user"}
        job_store.save_ai_image_job(
            job_id="gif-retry-1", user_id="paused", status="failed",
            model="gpt-image-2.6", provider="apimart", prompt="gif",
            size="1024x1024", resolution="1K", request_meta={"output_format": "gif"},
        )
        async def _gif_json():
            return {"job_id": "gif-retry-1"}
        gif_req = SimpleNamespace(state=SimpleNamespace(user=paused_user), headers={}, json=_gif_json)
        with patch.object(settings, "cliproxy_base_url", "https://sub2.example"), \
             patch.object(settings, "cliproxy_api_key", "sub-key"), \
             patch.object(settings, "ai_image_api_key", "api-key"):
            with self.assertRaises(HTTPException) as gif_exc:
                asyncio.run(main.ai_image_retry(gif_req))
            self.assertEqual(gif_exc.exception.status_code, 429)

        # Regression P1-1 & P2-1: Agent2 RoutedModelClient.stream() distinguishes quota-exhausted
        # from unconfigured AND re-checks quota before failing over from sub2api to paid apimart.
        client = agent2_engine.RoutedModelClient("agent_llm")
        model_routing.set_usage_user("paused")
        with patch.object(agent2_engine, "get_model_routes", return_value=[]):
            async def _drain_empty():
                async for _ in client.stream([], []):
                    pass
            with self.assertRaises(model_routing.ModelRoutingError) as empty_exc:
                asyncio.run(_drain_empty())
            self.assertIn("每日付费额度为", str(empty_exc.exception))

        sub_route = model_routing.ModelRoute("sub2api", "https://sub2.example", "k1", "m1", "")
        paid_route = model_routing.ModelRoute("apimart", "https://api.example", "k2", "m2", "")
        stream_calls: list[str] = []

        class _FakeStreamClient:
            def __init__(self, **kwargs):
                pass
            async def __aenter__(self):
                return self
            async def __aexit__(self, *a):
                return False
            def stream(self, method, url, **kwargs):
                if "sub2.example" in url:
                    stream_calls.append("sub2api")
                    job_store.save_ai_image_job(
                        job_id="agent-stream-exhaust", user_id="alice", status="done",
                        model="gpt-image-2.6", provider="apimart", prompt="p", size="1024x1024",
                        created_at=time.time(),
                    )
                    job_store.update_ai_image_job_cost("agent-stream-exhaust", cost=5.0)
                    raise model_routing.ModelRoutingError("sub2api stream down")
                stream_calls.append("apimart")
                raise AssertionError("Agent2 stream must not fail over to paid apimart after quota exhausted")

        model_routing.set_usage_user("alice")
        with patch.object(agent2_engine, "get_model_routes", return_value=[sub_route, paid_route]), \
             patch.object(agent2_engine.httpx, "AsyncClient", _FakeStreamClient):
            async def _drain_failover():
                async for _ in client.stream([{"role": "user", "content": "hi"}], []):
                    pass
            with self.assertRaises(model_routing.ModelRoutingError) as stream_exc:
                asyncio.run(_drain_failover())
            self.assertIn("今日付费费用已达上限", str(stream_exc.exception))
        self.assertEqual(stream_calls, ["sub2api"])


if __name__ == "__main__":
    unittest.main()
