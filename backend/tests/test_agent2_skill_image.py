from __future__ import annotations

import asyncio
import io
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from PIL import Image

from backend import job_store
from backend.agent2 import store
from backend.agent2 import tools as a2tools
from backend.agent2.engine import ToolContext


def _png() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (20, 30), "white").save(buf, format="PNG")
    return buf.getvalue()


class UseSkillImageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.db_patch = patch.object(job_store, "_DB_PATH", root / "a2.db")
        self.db_patch.start()
        job_store.init_db()
        store.init_tables()
        self.skill_dir = root / "skill"
        (self.skill_dir / "assets").mkdir(parents=True)
        (self.skill_dir / "assets" / "0007.jpg").write_bytes(_png())
        (self.skill_dir / "SKILL.md").write_text("x", encoding="utf-8")
        (root / "outside.png").write_bytes(_png())
        skill = SimpleNamespace(name="kids-lookbook", source_path=self.skill_dir)
        self.patches = [
            patch.object(a2tools, "_load_skill", lambda ctx, name: skill),
            patch.object(a2tools.settings, "output_path", root / "output"),
        ]
        for p in self.patches:
            p.start()
        session = store.create_session("u1")
        self.events = []

        async def emit(*args):
            self.events.append(args)

        self.ctx = ToolContext(user={"id": "u1"}, session_id=session["id"], turn_id="t1", call_id="c1",
                               emit=emit, state={}, publish=emit)

    def tearDown(self):
        for p in self.patches:
            p.stop()
        self.db_patch.stop()
        self.tmp.cleanup()

    def test_registers_skill_images_without_publishing(self):
        result = asyncio.run(a2tools.use_skill_image(self.ctx, {
            "name": "kids-lookbook", "paths": ["assets/0007.jpg", "../outside.png", "SKILL.md", "assets/none.png"]}))
        self.assertEqual([i["path"] for i in result["images"]], ["assets/0007.jpg"])
        self.assertEqual(len(result["failed"]), 3)
        self.assertEqual(result["failed"][2]["nearby"], ["assets/0007.jpg"])
        self.assertEqual(self.events, [])
        image_id = result["images"][0]["id"]
        data, _name = a2tools._artifact_bytes(self.ctx, image_id)
        self.assertEqual(data, (self.skill_dir / "assets" / "0007.jpg").read_bytes())
        self.assertEqual(store.get_artifact(image_id, "u1")["kind"], "skill_ref")
        # 另一个用户拿不到
        other = ToolContext(user={"id": "u2"}, session_id="s", turn_id="t", call_id="c", emit=self.ctx.emit, state={})
        with self.assertRaises(ValueError):
            a2tools._artifact_bytes(other, image_id)

    def test_generate_requires_skill_refs_per_image(self):
        ref = asyncio.run(a2tools.use_skill_image(self.ctx, {"name": "kids-lookbook", "paths": ["assets/0007.jpg"]}))
        ref_id = ref["images"][0]["id"]
        two = [{"prompt": "a"}, {"prompt": "b"}]
        shared = asyncio.run(a2tools.generate_image(self.ctx, {"images": two, "reference_image_ids": [ref_id]}))
        self.assertIn("每一项自己的", shared["error"])
        unused = asyncio.run(a2tools.generate_image(self.ctx, {"images": two}))
        self.assertIn("第 1、2 张", unused["error"])
        partial = asyncio.run(a2tools.generate_image(self.ctx, {"images": [
            {"prompt": "a", "reference_image_ids": [ref_id]}, {"prompt": "b"}]}))
        self.assertIn("第 2 张", partial["error"])
        self.assertEqual(self.ctx.state["images"], 0)
        fresh = ToolContext(user={"id": "u1"}, session_id=self.ctx.session_id, turn_id="t2", call_id="c2",
                            emit=self.ctx.emit, state={})
        asyncio.run(a2tools.use_skill_image(fresh, {"name": "kids-lookbook", "paths": ["assets/missing/"]}))
        self.assertIn("还没有登记成功", asyncio.run(a2tools.generate_image(fresh, {"images": two}))["error"])

        async def fake_one(ctx, index, item, **kw):
            return {"index": index, "id": f"img_{index}", "url": "/x"}

        per_item = [{"prompt": "a", "reference_image_ids": [ref_id]}, {"prompt": "b", "reference_image_ids": [ref_id]}]
        with patch.object(a2tools, "_generate_one", fake_one), \
             patch.object(a2tools, "check_submission", AsyncMock(return_value=None)):
            ok = asyncio.run(a2tools.generate_image(self.ctx, {"images": per_item}))
        self.assertEqual(len(ok["images"]), 2)

    def test_inspect_purpose_does_not_force_generation_reference(self):
        ref = asyncio.run(a2tools.use_skill_image(self.ctx, {
            "name": "kids-lookbook", "paths": ["assets/0007.jpg"], "purpose": "inspect"}))
        ref_id = ref["images"][0]["id"]
        self.assertEqual(store.get_artifact(ref_id, "u1")["kind"], "skill_inspect")
        self.assertFalse(self.ctx.state.get("skill_ref_attempted"))
        self.assertEqual(self.ctx.state.get("skill_refs") or [], [])

        async def fake_one(ctx, index, item, **kw):
            return {"index": index, "id": f"img_{index}", "url": "/x"}

        with patch.object(a2tools, "_generate_one", fake_one):
            ok = asyncio.run(a2tools.generate_image(self.ctx, {"images": [{"prompt": "单格人像"}]}))
        self.assertEqual(len(ok["images"]), 1)

    def test_model_card_set_assemble_script_end_to_end(self):
        repo_root = Path(__file__).resolve().parents[2]
        # 普通用户不可加载隐藏中的 model-card-set，仅管理员可加载测试
        self.assertIsNone(a2tools.load_agent_skill(str(repo_root / "skills"), repo_root, "model-card-set"))
        skill = a2tools.load_agent_skill(
            str(repo_root / "skills"), repo_root, "model-card-set", include_hidden=True,
        )
        self.assertIsNotNone(skill)
        img_ids = []
        for idx, (w, h, color) in enumerate([(80, 120, "gray"), (60, 80, "silver"), (90, 160, "lightgray")]):
            p = Path(self.tmp.name) / f"src_{idx}.png"
            Image.new("RGB", (w, h), color).save(p, format="PNG")
            art = store.create_artifact(
                session_id=self.ctx.session_id, user_id="u1", kind="generated",
                url=f"/ai-images/u1/{p.name}", path=str(p), label=f"图{idx}",
            )
            img_ids.append(art["id"])
        with patch.object(a2tools, "_load_skill", lambda ctx, name: skill):
            # 默认纯图拼合（无底部信息栏、无水印）：2687x1200
            clean_res = asyncio.run(a2tools.run_skill_script(self.ctx, {
                "name": "model-card-set",
                "script": "scripts/assemble_card.py",
                "args": [
                    "--layout", "card",
                    "--hero", img_ids[0], "--head-front", img_ids[1], "--full-front", img_ids[2],
                    "--out", "{output_file}",
                ],
                "output_label": "A 版模卡总览",
            }))
            # 显式传入 --name 时仍支持带底部信息栏：2687x1396
            res = asyncio.run(a2tools.run_skill_script(self.ctx, {
                "name": "model-card-set",
                "script": "scripts/assemble_card.py",
                "args": [
                    "--layout", "card", "--name", "小葵", "--age", "20岁",
                    "--height", "175cm", "--bwh", "74-59-82",
                    "--hero", img_ids[0], "--head-front", img_ids[1], "--full-front", img_ids[2],
                    "--ai-label", "--out", "{output_file}",
                ],
                "output_label": "小葵 A 版模卡总览",
            }))
        self.assertEqual(clean_res.get("exit_code"), 0, clean_res)
        self.assertEqual(len(clean_res.get("images") or []), 1)
        clean_art = store.get_artifact(clean_res["images"][0]["id"], "u1")
        with Image.open(clean_art["path"]) as im:
            self.assertEqual(im.size, (2687, 1200))
        self.assertEqual(res.get("exit_code"), 0, res)
        self.assertEqual(len(res.get("images") or []), 1)
        out_id = res["images"][0]["id"]
        self.assertEqual(res["images"][0]["label"], "小葵 A 版模卡总览")
        out_art = store.get_artifact(out_id, "u1")
        self.assertTrue(Path(out_art["path"]).is_file())
        with Image.open(out_art["path"]) as im:
            self.assertEqual(im.size, (2687, 1396))
        self.assertTrue(any(ev and ev[0].get("type") == "artifact.created" for ev in self.events))

        # 校验 user_facing 保留 run_skill_script 的成品图（带 url），同时剥离 use_skill_image 的内部参考图（无 url）
        from backend.agent2.user_facing import sanitize_event_for_client
        sanitized_script = sanitize_event_for_client({
            "type": "tool.finished",
            "payload": {"call_id": "c1", "tool": "run_skill_script", "ok": True, "result": res},
        })
        self.assertEqual(len(sanitized_script["payload"]["result"].get("images") or []), 1)
        self.assertEqual(sanitized_script["payload"]["result"]["images"][0]["id"], out_id)
        sanitized_ref = sanitize_event_for_client({
            "type": "tool.finished",
            "payload": {"call_id": "c2", "tool": "use_skill_image", "ok": True,
                        "result": {"images": [{"id": "img_ref", "path": "assets/0007.jpg"}]}},
        })
        self.assertNotIn("images", sanitized_ref["payload"]["result"])

    def test_in_place_repair_of_succeeds_with_failed_output_image(self):
        # 模拟本轮用户上传了 1 张图，已生成 A1 输出 out_a1 且验收 fail（仅发丝问题），现基于 out_a1 原位精修
        upload_p = Path(self.tmp.name) / "upload.png"
        Image.new("RGB", (40, 40), "white").save(upload_p, format="PNG")
        upload_art = store.create_artifact(
            session_id=self.ctx.session_id, user_id="u1", kind="upload",
            url="/ai-images/u1/upload.png", path=str(upload_p), label="模特正面图",
        )
        out_p = Path(self.tmp.name) / "out_a1.png"
        Image.new("RGB", (40, 40), "gray").save(out_p, format="PNG")
        out_art = store.create_artifact(
            session_id=self.ctx.session_id, user_id="u1", kind="generated",
            url="/ai-images/u1/out_a1.png", path=str(out_p), label="A1 正面头像",
        )
        store.append_event(self.ctx.session_id, self.ctx.turn_id, "turn.started", {
            "text": "按图1出模卡", "uploads": [{"id": upload_art["id"], "kind": "image"}],
        })
        self.ctx.state.update(
            images=1,
            skill_repair_limit=2,
            outputs={out_art["id"]: {
                "label": "A1 正面头像",
                "reference_image_ids": [upload_art["id"]],
                "submission_contract": {"reference_roles": {upload_art["id"]: "模特身份"}},
            }},
            inspections={out_art["id"]: {
                "status": "fail",
                "issues": [{"requirement": "发丝整洁无飞丝", "evidence": "左侧有明显飞丝"}],
            }},
        )

        async def fake_one(ctx, index, item, **kw):
            return {"index": index, "id": "img_repaired_1", "url": "/x"}

        store.append_event(self.ctx.session_id, self.ctx.turn_id, 'input.answered', {'answer': '返修A1 正面头像，整理发丝'})
        with patch.object(a2tools, "_generate_one", fake_one):
            res_only_parent = asyncio.run(a2tools.generate_image(self.ctx, {"images": [{
                "prompt": "仅整理发丝，保持人物五官与光线不变",
                "repair_of": out_art["id"],
                "reference_image_ids": [out_art["id"]],
            }]}))
        self.assertNotIn("error", res_only_parent, res_only_parent)
        self.assertEqual(len(res_only_parent.get("images") or []), 1)

        store.append_event(self.ctx.session_id, self.ctx.turn_id, 'input.answered', {'answer': '再返修A1 正面头像，整理发丝'})
        with patch.object(a2tools, "_generate_one", fake_one):
            res_with_orig = asyncio.run(a2tools.generate_image(self.ctx, {"images": [{
                "prompt": "仅整理发丝，保持人物五官与光线不变",
                "repair_of": out_art["id"],
                "reference_image_ids": [upload_art["id"], out_art["id"]],
            }]}))
        self.assertNotIn("error", res_with_orig, res_with_orig)
        self.assertEqual(len(res_with_orig.get("images") or []), 1)

    def test_tool_and_platform_note_registered(self):
        self.assertIn("use_skill_image", a2tools.build_tools())
        self.assertIn("use_skill_image", a2tools.SKILL_PLATFORM_NOTE)


if __name__ == "__main__":
    unittest.main()
