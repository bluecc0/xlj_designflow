from __future__ import annotations

import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.config import settings
from backend.main import app
from backend.special_compose import detect_special_materials


class SpecialComposeDetectTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = Path(tempfile.mkdtemp())
        self.banner_dir = self.temp_dir / "场景图" / "Banner"
        self.poster_dir = self.temp_dir / "场景图" / "Poster"
        self.banner_dir.mkdir(parents=True, exist_ok=True)
        self.poster_dir.mkdir(parents=True, exist_ok=True)

    def tearDown(self) -> None:
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_empty_sku(self) -> None:
        res = detect_special_materials("")
        self.assertFalse(res["has_scene"])
        self.assertEqual(res["recommended_flow"], "special")

    def test_no_scene_materials(self) -> None:
        with patch.object(settings, "product_library_path", self.temp_dir):
            res = detect_special_materials("TEST-SKU-001")
            self.assertFalse(res["has_scene"])
            self.assertFalse(res["banner_found"])
            self.assertFalse(res["poster_found"])
            self.assertFalse(res["has_product_image"])
            self.assertFalse(res["has_any_material"])
            self.assertIn("素材库中未找到货号「TEST-SKU-001」", res["missing_message"])
            self.assertEqual(res["recommended_flow"], "special")

    def test_white_base_product_image_detected(self) -> None:
        white_dir = self.temp_dir / "White_Base"
        white_dir.mkdir(parents=True, exist_ok=True)
        (white_dir / "TEST-WHITE-001.png").write_bytes(b"dummy")
        with patch.object(settings, "product_library_path", self.temp_dir):
            res = detect_special_materials("TEST-WHITE-001")
            self.assertFalse(res["has_scene"])
            self.assertTrue(res["has_product_image"])
            self.assertTrue(res["has_any_material"])
            self.assertEqual(res["missing_message"], "")
            self.assertEqual(res["recommended_flow"], "special")

    def test_create_endpoints_reject_missing_sku_materials(self) -> None:
        client = TestClient(app)
        mock_user = {"id": "test-user", "username": "tester", "role": "user"}
        payload = {
            "file_id": "tpl-file",
            "page_id": "tpl-page",
            "frame_ids": ["frame-1"],
            "sku": "NO-SUCH-SKU-999",
            "fields": {"name": "测试商品", "time": "7月8日 10点发售"},
            "export_scale": 2.0,
        }
        with patch.object(settings, "product_library_path", self.temp_dir), \
             patch("backend.main._get_session_user", return_value=mock_user), \
             patch("backend.main.run_special_compose") as plain_runner, \
             patch("backend.main.run_special_full_compose") as full_runner:
            for endpoint in ("/special-compose", "/special-compose-full"):
                with self.subTest(endpoint=endpoint):
                    resp = client.post(endpoint, json=payload)
                    self.assertEqual(resp.status_code, 400)
                    detail = resp.json().get("detail", "")
                    self.assertIn("素材库中未找到货号「NO-SUCH-SKU-999」", detail)
                    self.assertIn("避免输出空白图", detail)
            plain_runner.assert_not_called()
            full_runner.assert_not_called()

    def test_engines_abort_before_duplicate_when_no_materials_exist(self) -> None:
        from unittest.mock import Mock
        from backend import special_compose, special_compose_full
        from backend.models import (
            ComposeStatus,
            SpecialComposeJob,
            SpecialComposeRequest,
            SpecialFullComposeJob,
            SpecialFullComposeRequest,
        )

        for full in (False, True):
            with self.subTest(full=full):
                mod = special_compose_full if full else special_compose
                req_cls = SpecialFullComposeRequest if full else SpecialComposeRequest
                job_cls = SpecialFullComposeJob if full else SpecialComposeJob
                job = job_cls(
                    id=f"missing-{int(full)}",
                    user_id="u1",
                    request=req_cls(
                        file_id="tpl",
                        page_id="page",
                        frame_ids=["f1"],
                        sku="MISSING-SKU",
                        fields={"name": "测试"},
                    ),
                )
                mock_client = Mock()
                with patch.object(settings, "product_library_path", self.temp_dir), \
                     patch.object(mod, "get_client", return_value=mock_client), \
                     patch.object(mod, "save_special_job"), \
                     patch("backend.compose_recovery.save_special_job"):
                    mod._run_inner(job)
                self.assertEqual(job.status, ComposeStatus.failed)
                self.assertIn("素材库中未找到货号「MISSING-SKU」", job.error or "")
                mock_client.duplicate_file.assert_not_called()

    def test_engines_abort_before_export_when_all_template_image_slots_miss(self) -> None:
        from unittest.mock import Mock
        from backend import special_compose, special_compose_full
        from backend.models import (
            ComposeStatus,
            SpecialComposeJob,
            SpecialComposeRequest,
            SpecialFullComposeJob,
            SpecialFullComposeRequest,
        )

        # 仅在 Model_Images 放一张图，绕过预检；模板只要求 white 槽位 → 所有模板图片位均未命中
        model_dir = self.temp_dir / "Model_Images"
        model_dir.mkdir(parents=True, exist_ok=True)
        (model_dir / "ONLY-MODEL-SKU.png").write_bytes(b"dummy")

        for full in (False, True):
            with self.subTest(full=full):
                mod = special_compose_full if full else special_compose
                req_cls = SpecialFullComposeRequest if full else SpecialComposeRequest
                job_cls = SpecialFullComposeJob if full else SpecialComposeJob
                job = job_cls(
                    id=f"slot-miss-{int(full)}",
                    user_id="u1",
                    request=req_cls(
                        file_id="tpl",
                        page_id="page",
                        frame_ids=["f1"],
                        sku="ONLY-MODEL-SKU",
                        fields={"name": "测试"},
                    ),
                )
                mock_client = Mock()
                mock_client.duplicate_file.return_value = {"id": "copy-1", "teamId": "t1"}
                mock_client.get_file.return_value = {"data": {"pagesIndex": {}}}
                mock_client.parse_frames.return_value = [{"id": "f1", "name": "主图", "x": 0, "width": 800}]
                mock_client.parse_slots.return_value = [
                    {
                        "id": "s1",
                        "frame_id": "f1",
                        "page_id": "page",
                        "name": "slot/product_1/image_white",
                        "image_type": "white",
                        "type": "rect",
                    }
                ]
                with patch.object(settings, "product_library_path", self.temp_dir), \
                     patch.object(mod, "get_client", return_value=mock_client), \
                     patch.object(mod, "save_special_job"), \
                     patch("backend.compose_recovery.save_special_job"):
                    mod._run_inner(job)
                self.assertEqual(job.status, ComposeStatus.failed)
                self.assertIn("缺少：白底图", job.error or "")
                self.assertIn("避免输出空白图", job.error or "")
                mock_client.update_file.assert_not_called()

    def test_banner_found(self) -> None:
        (self.banner_dir / "TEST-SKU-001.png").write_bytes(b"dummy")
        with patch.object(settings, "product_library_path", self.temp_dir):
            res = detect_special_materials("TEST-SKU-001")
            self.assertTrue(res["has_scene"])
            self.assertTrue(res["banner_found"])
            self.assertFalse(res["poster_found"])
            self.assertEqual(res["recommended_flow"], "special_full")

    def test_poster_found(self) -> None:
        (self.poster_dir / "TEST-SKU-002.jpg").write_bytes(b"dummy")
        with patch.object(settings, "product_library_path", self.temp_dir):
            res = detect_special_materials("TEST-SKU-002")
            self.assertTrue(res["has_scene"])
            self.assertFalse(res["banner_found"])
            self.assertTrue(res["poster_found"])
            self.assertEqual(res["recommended_flow"], "special_full")

    def test_both_found(self) -> None:
        (self.banner_dir / "TEST-SKU-003.webp").write_bytes(b"dummy")
        (self.poster_dir / "TEST-SKU-003.png").write_bytes(b"dummy")
        with patch.object(settings, "product_library_path", self.temp_dir):
            res = detect_special_materials("TEST-SKU-003")
            self.assertTrue(res["has_scene"])
            self.assertTrue(res["banner_found"])
            self.assertTrue(res["poster_found"])
            self.assertEqual(res["recommended_flow"], "special_full")

    def test_endpoint_routing(self) -> None:
        client = TestClient(app)
        (self.banner_dir / "TEST-SKU-API.png").write_bytes(b"dummy")
        mock_user = {"id": "test-user", "username": "tester", "role": "user"}
        with patch.object(settings, "product_library_path", self.temp_dir), \
             patch("backend.main._get_session_user", return_value=mock_user):
            resp = client.get("/special-compose/detect?sku=TEST-SKU-API")
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertTrue(data["has_scene"])
            self.assertEqual(data["recommended_flow"], "special_full")

    def test_time_4_expansion(self) -> None:
        from backend.special_compose import expand_time_fields
        res = expand_time_fields("9月19日10点发售")
        self.assertEqual(res["time_4"], "09/19 火爆发售")
        self.assertEqual(res["time_month"], "09/19")
        self.assertEqual(res["time_hour_c"], "10点发售")
        self.assertEqual(res["time_hour"], "10:00发售")
        self.assertEqual(res["time_cn"], "09月19日 10:00")

        res2 = expand_time_fields("9月19日 10点发售")
        self.assertEqual(res2["time_4"], "09/19 火爆发售")
        self.assertEqual(res2["time_hour_c"], "10点发售")
        self.assertEqual(res2["time_cn"], "09月19日 10:00")

        res3 = expand_time_fields("09/19 10:00发售")
        self.assertEqual(res3["time_4"], "09/19 火爆发售")
        self.assertEqual(res3["time_hour_c"], "10点发售")
        self.assertEqual(res3["time_cn"], "09月19日 10:00")

        res4 = expand_time_fields("9月19日 10点")
        self.assertEqual(res4["time_hour_c"], "10点发售")
        self.assertEqual(res4["time_cn"], "09月19日 10:00")

        res5 = expand_time_fields("9月19日")
        self.assertEqual(res5["time_4"], "09/19 火爆发售")
        self.assertEqual(res5["time_hour_c"], "")
        self.assertEqual(res5["time_cn"], "09月19日")

        res6 = expand_time_fields("")
        self.assertEqual(res6["time_4"], "")
        self.assertEqual(res6["time_hour_c"], "")
        self.assertEqual(res6["time_cn"], "")

    def test_date_components_are_zero_padded(self) -> None:
        from backend.special_compose import expand_time_fields
        for raw in ("7月8日", "07月08日", "7/8", "07/08"):
            with self.subTest(raw=raw):
                result = expand_time_fields(raw)
                self.assertEqual(result["time"], "07/08")
                self.assertEqual(result["time_month"], "07/08")
                self.assertEqual(result["time_c"], "07月08日")
                self.assertEqual(result["time_cn"], "07月08日")
                self.assertEqual(result["time_4"], "07/08 火爆发售")
        result = expand_time_fields("7月8日9点发售")
        self.assertEqual(result["time"], "07/08 09:00发售")
        self.assertEqual(result["time_c"], "07月08日 09:00发售")
        self.assertEqual(result["time_cn"], "07月08日 09:00")
        self.assertEqual(expand_time_fields("8日")["time_cn"], "08日")
        self.assertEqual(expand_time_fields("12月28日")["time_cn"], "12月28日")
        self.assertEqual(expand_time_fields("待定")["time"], "待定")

    def test_time_cn_various_formats(self) -> None:
        from backend.special_compose import expand_time_fields
        # 测试用户示例：8月15日10点发售 / 8月15日 10:00
        self.assertEqual(expand_time_fields("8月15日10点发售")["time_cn"], "08月15日 10:00")
        self.assertEqual(expand_time_fields("8月15日 10:00发售")["time_cn"], "08月15日 10:00")
        self.assertEqual(expand_time_fields("8/15 10:30")["time_cn"], "08月15日 10:30")
        self.assertEqual(expand_time_fields("8/15")["time_cn"], "08月15日")


if __name__ == "__main__":
    unittest.main()
