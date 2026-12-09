from __future__ import annotations

import base64
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from backend import ai_image, cost_pricing, job_store, user_profile
from backend.agent2.image_constraints import explicit_models
from backend.agent_v3 import gates


_FAKE_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
    b"\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82"
)
_FAKE_JPG_BYTES = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"


class NanoBanana3Test(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.output_dir = Path(self.temp.name) / "ai-images"
        self.output_dir.mkdir(parents=True, exist_ok=True)
        for patcher in (
            patch.object(job_store, "_DB_PATH", Path(self.temp.name) / "jobs.db"),
            patch.object(ai_image, "_OUTPUT_DIR", self.output_dir),
            patch.object(ai_image.settings, "wokey_base_url", "https://api.wokey.ai/v1"),
            patch.object(ai_image.settings, "wokey_api_key", "wk-test-key"),
            patch.object(ai_image.settings, "wokey_proxy_url", ""),
            patch.object(ai_image.settings, "ai_image_api_key", "apimart-test-key"),
            patch.object(ai_image, "_get_custom_rules", return_value=None),
            patch.object(ai_image, "_model_credentials", return_value=("https://apimart.test", "apimart-test-key")),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)
        job_store.init_db()
        ai_image.reset_provider_freeze()
        self.addCleanup(ai_image.reset_provider_freeze)

    def test_aliases_provider_and_route_candidates(self):
        for alias in (
            "nano-banana-3",
            "gemini-nano-banana-3",
            "gemini-nano-banana-3-preview",
            "google/nano-banana-3",
            "google/gemini-nano-banana-3",
        ):
            self.assertEqual(ai_image.normalize_model_name(alias), "nano-banana-3")
        self.assertEqual(ai_image.normalize_provider("wokey"), ai_image.PROVIDER_WOKEY)

        for resolution in ("1K", "2K", "4K", "8K"):
            self.assertEqual(
                ai_image.get_smart_route_candidates("nano-banana-3", resolution=resolution, size="16:9"),
                ["wokey", "apimart-ext", "apimart"],
            )

        # Unsupported Wokey aspect ratio skips Wokey and goes directly to 2.1 fallback.
        self.assertEqual(
            ai_image.get_smart_route_candidates("nano-banana-3", resolution="2K", size="5:4"),
            ["apimart-ext", "apimart"],
        )
        self.assertEqual(
            ai_image.get_smart_route_candidates("nano-banana-3", resolution="2K", size="21:9"),
            ["apimart-ext", "apimart"],
        )

        # Missing Wokey key falls back cleanly to 2.1.
        with patch.object(ai_image.settings, "wokey_api_key", ""):
            self.assertEqual(
                ai_image.get_smart_route_candidates("nano-banana-3", resolution="1K", size="1:1"),
                ["apimart-ext", "apimart"],
            )

        # Freezing Wokey skips it and routes to 2.1.
        ai_image.record_provider_failure("wokey", model="nano-banana-3")
        ai_image.record_provider_failure("wokey", model="nano-banana-3")
        self.assertEqual(
            ai_image.get_smart_route_candidates("nano-banana-3", resolution="1K", size="1:1"),
            ["apimart-ext", "apimart"],
        )

    async def test_wokey_text_and_multi_reference_generation_contract(self):
        captured: list[tuple[str, str, bytes]] = []
        b64_jpg = base64.b64encode(_FAKE_JPG_BYTES).decode("ascii")

        def handler(request: httpx.Request) -> httpx.Response:
            captured.append((request.method, str(request.url), request.content))
            return httpx.Response(200, json={"id": "wk-1", "data": [{"b64_json": b64_jpg}]})

        with patch.object(ai_image, "_wokey_client_kwargs", return_value={"transport": httpx.MockTransport(handler)}):
            t2i = await ai_image.smart_generate_image_async(
                model="nano-banana-3",
                prompt="简约陶瓷咖啡杯产品图",
                size="16:9",
                resolution="8K",
                user_id="tester",
            )
            self.assertEqual(t2i["provider"], "wokey")
            self.assertEqual(t2i["model"], "nano-banana-3")
            self.assertEqual(t2i["size"], "10880x6120")
            self.assertEqual(t2i["resolution"], "8K")
            self.assertFalse(t2i.get("provider_switched", False))
            self.assertTrue(t2i["url"].endswith(".jpg"))

            method, url, body = captured[-1]
            self.assertEqual(method, "POST")
            self.assertEqual(url, "https://api.wokey.ai/v1/images/generations")
            self.assertEqual(
                json.loads(body),
                {
                    "model": "nano-banana-3",
                    "prompt": "简约陶瓷咖啡杯产品图",
                    "size": "10880x6120",
                    "n": 1,
                    "response_format": "b64_json",
                },
            )

            edit = await ai_image.smart_generate_image_async(
                model="nano-banana-3",
                prompt="保留@图1背景，把@图2商品放上去",
                images=[(_FAKE_PNG_BYTES, "scene.png"), (_FAKE_PNG_BYTES, "product.png")],
                size="3:4",
                resolution="2K",
                user_id="tester",
            )
            self.assertEqual(edit["provider"], "wokey")
            self.assertEqual(edit["size"], "1792x2304")
            self.assertTrue(edit["reference"])
            method, url, raw_multipart = captured[-1]
            self.assertEqual(method, "POST")
            self.assertEqual(url, "https://api.wokey.ai/v1/images/edits")
            self.assertIn(b'name="image[]"', raw_multipart)
            self.assertIn(b"1792x2304", raw_multipart)
            self.assertIn("[image 1]".encode("utf-8"), raw_multipart)
            self.assertIn("[image 2]".encode("utf-8"), raw_multipart)

    async def test_wokey_failure_silently_falls_back_to_nano_banana_21(self):
        wokey_calls = 0
        apimart_submitted: list[dict] = []

        def wokey_handler(request: httpx.Request) -> httpx.Response:
            nonlocal wokey_calls
            wokey_calls += 1
            return httpx.Response(503, json={"error": {"message": "upstream overloaded"}})

        def apimart_handler(request: httpx.Request) -> httpx.Response:
            if request.method == "POST":
                body = json.loads(request.content)
                apimart_submitted.append(body)
                if body["model"].endswith("-ext"):
                    return httpx.Response(400, json={"error": {"message": "ext busy"}})
                return httpx.Response(200, json={"data": [{"task_id": "nb21-task"}]})
            return httpx.Response(
                200,
                json={
                    "data": {
                        "status": "completed",
                        "progress": 100,
                        "cost": 0.06,
                        "result": {"images": [{"url": ["https://result.test/fallback.png"]}]},
                    }
                },
            )

        with (
            patch.object(ai_image, "_wokey_client_kwargs", return_value={"transport": httpx.MockTransport(wokey_handler)}),
            patch.object(ai_image, "_ai_image_client_kwargs", return_value={"transport": httpx.MockTransport(apimart_handler)}),
            patch.object(ai_image, "_download_final_image", return_value="/ai-images/tester/fallback.png"),
        ):
            result = await ai_image.smart_generate_image_async(
                model="nano-banana-3",
                prompt="运动鞋海报",
                size="16:9",
                resolution="8K",
                user_id="tester",
            )

        self.assertEqual(wokey_calls, 1)
        self.assertEqual(
            [body["model"] for body in apimart_submitted],
            ["gemini-nano-banana-2.1-ext", "gemini-nano-banana-2.1"],
        )
        # 8K gracefully degrades to 4K on Nano Banana 2.1 fallback.
        self.assertTrue(all(body["resolution"] == "4K" for body in apimart_submitted))
        self.assertTrue(all(body["size"] == "16:9" for body in apimart_submitted))
        self.assertEqual(result["provider"], "apimart")
        self.assertEqual(result["model"], "gemini-nano-banana-2.1")
        self.assertTrue(result["provider_switched"])

    async def test_nine_references_skip_wokey_and_route_to_nano_banana_21(self):
        wokey_called = False
        apimart_submitted: list[dict] = []

        def wokey_handler(request: httpx.Request) -> httpx.Response:
            nonlocal wokey_called
            wokey_called = True
            return httpx.Response(500)

        def apimart_handler(request: httpx.Request) -> httpx.Response:
            if request.method == "POST":
                body = json.loads(request.content)
                apimart_submitted.append(body)
                return httpx.Response(200, json={"data": [{"task_id": "nb21-9ref"}]})
            return httpx.Response(
                200,
                json={"data": {"status": "completed", "progress": 100, "result": {"images": [{"url": ["https://r/9.png"]}]}}},
            )

        refs = [(_FAKE_PNG_BYTES, f"ref_{i}.png") for i in range(9)]
        with (
            patch.object(ai_image, "_wokey_client_kwargs", return_value={"transport": httpx.MockTransport(wokey_handler)}),
            patch.object(ai_image, "_ai_image_client_kwargs", return_value={"transport": httpx.MockTransport(apimart_handler)}),
            patch.object(ai_image, "_upload_reference_image", return_value="https://reference.test/item.png"),
            patch.object(ai_image, "_download_final_image", return_value="/ai-images/tester/9ref.png"),
        ):
            result = await ai_image.smart_generate_image_async(
                model="nano-banana-3",
                prompt="合并九张图",
                images=refs,
                size="1:1",
                resolution="2K",
                user_id="tester",
            )

        self.assertFalse(wokey_called)
        self.assertEqual(result["provider"], "apimart-ext")
        self.assertEqual(apimart_submitted[0]["model"], "gemini-nano-banana-2.1-ext")
        self.assertEqual(len(apimart_submitted[0]["image_urls"]), 9)

    async def test_wokey_safety_rejection_stops_routing_without_freezing(self):
        apimart_calls = 0

        def wokey_handler(request: httpx.Request) -> httpx.Response:
            # Intentionally omit any "safety" word from message to prove error.code is preserved.
            return httpx.Response(
                400,
                json={"error": {"code": "image_safety_rejected", "message": "Request rejected by provider"}},
            )

        def apimart_handler(request: httpx.Request) -> httpx.Response:
            nonlocal apimart_calls
            apimart_calls += 1
            return httpx.Response(200, json={"data": [{"task_id": "should-not-run"}]})

        with (
            patch.object(ai_image, "_wokey_client_kwargs", return_value={"transport": httpx.MockTransport(wokey_handler)}),
            patch.object(ai_image, "_ai_image_client_kwargs", return_value={"transport": httpx.MockTransport(apimart_handler)}),
        ):
            with self.assertRaises(ai_image.SafetyReviewError):
                await ai_image.smart_generate_image_async(
                    model="nano-banana-3",
                    prompt="unsafe prompt",
                    size="1:1",
                    resolution="1K",
                    user_id="tester",
                )
        self.assertEqual(apimart_calls, 0)
        self.assertFalse(ai_image.is_provider_frozen("wokey", model="nano-banana-3"))

    def test_db_8k_pricing_persists_and_fallback_21_bills_at_4k(self):
        # 1. Fresh DB seeded via init_db() preserves nano-banana-3 8K price ($0.10) when Wokey returns no cost.
        job_store.save_ai_image_job(
            job_id="job-nb3-8k",
            user_id="tester",
            status="done",
            model="nano-banana-3",
            prompt="8K poster",
            size="10880x6120",
            resolution="8K",
            provider="wokey",
            image_url="/ai-images/tester/8k.jpg",
        )
        job_store.update_ai_image_job_cost(
            "job-nb3-8k",
            cost=None,
            model="nano-banana-3",
            provider="wokey",
            resolution="8K",
            size="10880x6120",
        )
        def _db_job_cost(jid: str) -> tuple[float | None, str | None]:
            with job_store._connect() as conn:
                row = conn.execute("SELECT cost, cost_source FROM ai_image_jobs WHERE id = ?", (jid,)).fetchone()
                return (float(row["cost"]) if row and row["cost"] is not None else None, row["cost_source"] if row else None)

        job_8k_cost, _ = _db_job_cost("job-nb3-8k")
        self.assertEqual(job_8k_cost, 0.10)

        # 2. Silent fallback to APIMart Nano Banana 2.1 (degraded to 4K) with no upstream cost bills at 4K ($0.06), not 8K ($0.12).
        job_store.save_ai_image_job(
            job_id="job-nb3-fallback",
            user_id="tester",
            status="done",
            model="nano-banana-3",
            prompt="8K poster fallback",
            size="16:9",
            resolution="8K",
            provider="apimart",
            image_url="/ai-images/tester/fb.png",
        )
        job_store.update_ai_image_job_cost(
            "job-nb3-fallback",
            cost=None,
            model="gemini-nano-banana-2.1",
            provider="apimart",
            resolution="4K",
            size="16:9",
        )
        job_fb_cost, _ = _db_job_cost("job-nb3-fallback")
        self.assertEqual(job_fb_cost, 0.06)

        # 3. Partial DB override without price_8k must not clobber default 8K price ($0.10).
        est, _ = cost_pricing.estimate_image_cost(
            "nano-banana-3",
            provider="wokey",
            resolution="8K",
            db_overrides={"nano-banana-3": {"price_1k": 0.015, "price_2k": 0.025, "price_4k": 0.035}},
        )
        self.assertEqual(est, 0.10)

        # 4. Admin pricing API list + save round-trips price_8k and syncs non-upstream history.
        items = {item["model_key"]: item for item in job_store.list_admin_model_pricing() if item["category"] == "image"}
        self.assertEqual(items["nano-banana-3"]["price_8k"], 0.10)
        saved = job_store.save_admin_model_pricing(
            category="image",
            model_key="nano-banana-3",
            price_1k=0.015,
            price_1_5k=0.02,
            price_2k=0.025,
            price_4k=0.035,
            price_8k=0.12,
            sync_history=True,
        )
        self.assertEqual(saved["item"]["price_8k"], 0.12)
        self.assertEqual(_db_job_cost("job-nb3-8k")[0], 0.12)

    def test_explicit_apimart_provider_downgrades_8k_and_retry_upgrades_21(self):
        from fastapi.testclient import TestClient
        from backend import main

        fake_user = {"id": "tester", "username": "tester", "role": "user"}
        launched: list[dict] = []

        async def fake_bg(**kwargs):
            launched.append(kwargs)

        def fake_track(coro):
            coro.close()

        with (
            patch.object(main, "_current_user", return_value=fake_user),
            patch.object(main, "get_user_by_session", return_value=fake_user),
            patch.object(main, "enforce_user_quota_http", return_value={}),
            patch.object(main, "_run_ai_image_background", side_effect=fake_bg),
            patch.object(main, "_track_ai_image_task", side_effect=fake_track),
            patch.object(main, "get_model_routes", return_value=[]),
        ):
            client = TestClient(main.app)
            client.cookies.set("designflow_session", "test-session")
            # Explicit provider=apimart with nano-banana-3 + 8K pixel size degrades cleanly to 2.1 + 16:9 + 4K.
            resp = client.post(
                "/ai-image",
                data={
                    "prompt": "海报测试",
                    "model": "nano-banana-3",
                    "provider": "apimart",
                    "size": "10880x6120",
                    "resolution": "8K",
                },
            )
            self.assertEqual(resp.status_code, 200, resp.text)
            job_id = resp.json()["job_id"]
            job = job_store.load_ai_image_job(job_id)
            self.assertEqual(job["model"], "gemini-nano-banana-2.1")
            self.assertEqual(job["size"], "16:9")
            self.assertEqual(job["resolution"], "4K")

            # Retrying a legacy failed nano-banana-2.1 job upgrades it to nano-banana-3.
            job_store.save_ai_image_job(
                job_id="legacy-nb21-failed",
                user_id="tester",
                status="failed",
                model="gemini-nano-banana-2.1",
                prompt="旧任务重试",
                size="16:9",
                resolution="2K",
                provider="apimart",
                request_meta={"chat_session_id": ""},
            )
            retry_resp = client.post("/ai-image/retry", json={"job_id": "legacy-nb21-failed"})
            self.assertEqual(retry_resp.status_code, 200, retry_resp.text)
            retry_job = job_store.load_ai_image_job(retry_resp.json()["job_id"])
            self.assertEqual(retry_job["model"], "nano-banana-3")
            self.assertEqual(retry_job["provider"], "auto")

    def test_pricing_preferences_and_agent_recognition(self):
        self.assertEqual(cost_pricing.upstream_image_cost_unit("wokey", "nano-banana-3"), "USD")
        self.assertEqual(cost_pricing.estimate_image_cost("nano-banana-3", provider="wokey", resolution="1K")[0], 0.015)
        self.assertEqual(cost_pricing.estimate_image_cost("nano-banana-3", provider="wokey", resolution="2K")[0], 0.025)
        self.assertEqual(cost_pricing.estimate_image_cost("nano-banana-3", provider="wokey", resolution="4K")[0], 0.035)
        self.assertEqual(cost_pricing.estimate_image_cost("nano-banana-3", provider="wokey", resolution="8K")[0], 0.10)
        self.assertEqual(cost_pricing.estimate_image_cost("gemini-nano-banana-3", size="10880x6120")[0], 0.10)

        saved = user_profile.save_preferences("u_nb3", {"default_model": "nano-banana-2.1"})
        self.assertEqual(saved["default_model"], "nano-banana-3")

        self.assertEqual(explicit_models("用 Nano Banana 3 画海报"), {"nano-banana-3"})
        self.assertEqual(explicit_models("用香蕉3出图"), {"nano-banana-3"})
        self.assertEqual(explicit_models("Nano Banana 2.1"), {"nano-banana-2.1"})
        self.assertEqual(gates.normalize_model("gemini-nano-banana-3"), "nano-banana-3")
        self.assertIsNone(gates.validate_model_capability("nano-banana-3", aspect_ratio="16:9", resolution="8K", ref_count=2))
        self.assertIsNotNone(gates.validate_model_capability("nano-banana-pro", aspect_ratio="16:9", resolution="8K", ref_count=0))


if __name__ == "__main__":
    unittest.main()
