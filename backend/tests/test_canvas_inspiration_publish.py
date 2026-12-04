import asyncio
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from PIL import Image

from backend import ai_image, job_store, main


class _FakeRequest:
    def __init__(self, body: dict, user: dict):
        self._body = body
        self.state = type("State", (), {"user": user})()

    async def json(self):
        return self._body


class CanvasInspirationPublishTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp_dir = Path(self._tmp.name)
        self.db_path = self.tmp_dir / "jobs.db"
        self.output_dir = self.tmp_dir / "output"
        self.ai_dir = self.output_dir / "ai-images"
        self.ai_dir.mkdir(parents=True, exist_ok=True)

        self._patches = [
            patch.object(job_store, "_DB_PATH", self.db_path),
            patch.object(main.settings, "output_path", self.output_dir),
            patch.object(ai_image, "_OUTPUT_DIR", self.ai_dir),
        ]
        for p in self._patches:
            p.start()
        job_store.init_db()

        self.alice = {"id": "alice", "username": "alice", "role": "user"}
        self.bob = {"id": "bob", "username": "bob", "role": "user"}

    def tearDown(self) -> None:
        for p in reversed(self._patches):
            p.stop()
        self._tmp.cleanup()

    def _write_png(self, path: Path, size=(120, 80)) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        img = Image.new("RGB", size, color=(64, 128, 220))
        img.save(path, format="PNG")

    def test_publish_canvas_editor_asset_and_deduplicate(self) -> None:
        asset_path = self.ai_dir / "alice" / "editor-assets" / "sample.png"
        self._write_png(asset_path, size=(240, 160))

        req = _FakeRequest(
            {
                "image_url": "/ai-images/alice/editor-assets/sample.png",
                "category": "poster",
                "tags": ["夏季", "鞋类"],
                "prompt": "画布测试图",
                "model": "画布上传",
            },
            self.alice,
        )
        first = asyncio.run(main.publish_inspiration(req))
        self.assertFalse(first["already_published"])
        post = first["post"]
        self.assertEqual(post["full_image_url"], "/ai-images/alice/editor-assets/sample.png")
        self.assertEqual(post["category"], "poster")
        self.assertEqual(post["tags"], ["夏季", "鞋类"])
        self.assertEqual(post["size"], "240x160")
        self.assertTrue(post["job_id"].startswith("canvas_"))
        self.assertNotIn(":", post["job_id"])
        self.assertTrue(job_store.is_inspiration_asset("/ai-images/alice/editor-assets/sample.png"))

        # Re-publishing the same canvas image deduplicates cleanly
        second = asyncio.run(main.publish_inspiration(req))
        self.assertTrue(second["already_published"])
        self.assertEqual(second["post"]["id"], post["id"])

    def test_publish_non_ai_output_asset_copies_to_ai_images(self) -> None:
        out_path = self.output_dir / "alice_composed.png"
        self._write_png(out_path, size=(100, 100))

        with patch.object(main, "_can_read_output_asset", return_value=True):
            req = _FakeRequest(
                {
                    "image_url": "/output/alice_composed.png",
                    "category": "main_image",
                    "tags": ["主图"],
                },
                self.alice,
            )
            res = asyncio.run(main.publish_inspiration(req))
        self.assertFalse(res["already_published"])
        self.assertTrue(res["post"]["full_image_url"].startswith("/ai-images/alice/inspiration/"))

    def test_other_user_cannot_publish_private_canvas_asset_or_spoof_job_id(self) -> None:
        alice_asset = self.ai_dir / "alice" / "editor-assets" / "private.png"
        self._write_png(alice_asset)
        bob_asset = self.ai_dir / "bob" / "editor-assets" / "own.png"
        self._write_png(bob_asset)

        # Bob cannot publish Alice's private editor asset
        req_private = _FakeRequest(
            {"image_url": "/ai-images/alice/editor-assets/private.png"},
            self.bob,
        )
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(main.publish_inspiration(req_private))
        self.assertEqual(ctx.exception.status_code, 404)

        # Bob cannot spoof Alice's job_id using Bob's own image_url
        alice_job = {
            "id": "job-alice-secret",
            "user_id": "alice",
            "status": "done",
            "image_url": "/ai-images/alice/editor-assets/private.png",
            "prompt": "secret prompt",
        }
        with patch.object(main, "load_ai_image_job", return_value=alice_job):
            req_spoof = _FakeRequest(
                {
                    "job_id": "job-alice-secret",
                    "image_url": "/ai-images/bob/editor-assets/own.png",
                },
                self.bob,
            )
            with self.assertRaises(HTTPException) as ctx2:
                asyncio.run(main.publish_inspiration(req_spoof))
            self.assertEqual(ctx2.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
