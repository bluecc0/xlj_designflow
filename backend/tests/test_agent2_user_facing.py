from __future__ import annotations

import asyncio
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from backend import job_store
from backend.agent2 import routes, service, store, user_facing


class Agent2UserFacingSanitizationTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db_patch = patch.object(job_store, "_DB_PATH", Path(self.tmp.name) / "jobs.db")
        self.db_patch.start()
        job_store.init_db()
        store.init_tables()

    def tearDown(self):
        self.db_patch.stop()
        self.tmp.cleanup()

    def test_submission_preflight_and_all_internal_guardrail_errors_are_hidden(self):
        internal_cases = [
            # 截图原句：提交前内容核对未通过
            (
                "generate_image",
                {
                    "error": "提交内容与用户要求不一致，尚未付费提交。只修正明确偏差，不要追问已明确要求。",
                    "submission_conflicts": [{"index": 0, "reason": "缺少滑板"}],
                    "code": "submission_rejected",
                    "submitted": False,
                    "retryable": True,
                },
            ),
            # 历史旧事件（没有 code/submitted 字段时也能靠文案特征过滤）
            (
                "generate_image",
                {"error": "提交内容与用户要求不一致，尚未付费提交。只修正明确偏差，不要追问已明确要求。"},
            ),
            (
                "generate_image",
                {"error": "提交内容核对未得到有效结果，尚未付费提交。请重新核对，不得跳过。"},
            ),
            (
                "generate_image",
                {
                    "error": "参考图用途需要用户确认，尚未提交生图。",
                    "clarification": {"question": "请确认", "options": ["A", "B"]},
                },
            ),
            (
                "load_skill",
                {
                    "error": "用户未授权本轮使用该技能。不要加载技能、读取技能文件或脚本、引入技能参考图；直接按用户原始要求使用普通工具完成，不要反复请求技能授权。",
                    "code": "skill_not_authorized",
                },
            ),
            (
                "generate_image",
                {"error": "带编号的参考图必须保持本轮用户上传顺序，技能动作图追加在后面。请同时重写 reference_image_ids、prompt 中的编号和 reference_roles 后重试；尚未提交生图。"},
            ),
            (
                "generate_image",
                {"error": "默认生图模型已被用户记忆禁用（禁用：gpt-image-2.6），请显式指定未禁用的 model（可选：nano-banana-pro）后重试；尚未提交生图。"},
            ),
            (
                "remember",
                {"error": "记忆中的模型与用户本轮明确指定的模型冲突，不得保存错误偏好。请按用户原话修正。"},
            ),
            (
                "check_prices",
                {"error": "用户还没有提出核对要求，先不要核对。回复一句已收到，问他要做什么（例如核对价格和文案）"},
            ),
            (
                "check_prices",
                {"error": "ValueError: 没有 Excel/CSV 表格，用户上传了几张图：img_1、img_2。问用户哪张是表格截图，把它的 ID 填进 table"},
            ),
            (
                "fill_background",
                {"error": "这张图没有透明背景，请先抠图（remove_background）再换底色"},
            ),
            (
                "outpaint_image",
                {"error": "aspect_ratio 只能是 auto, 1:1, 3:4"},
            ),
            (
                "special_compose",
                {"error": "缺少 SKU，请向用户询问货号"},
            ),
            (
                "read_skill_file",
                {"error": "文件不存在或不在技能目录内"},
            ),
            (
                "upscale_image",
                {"error": "ValueError: 找不到图片 img_missing，请使用对话里出现过的图片 ID"},
            ),
        ]
        for tool, result in internal_cases:
            with self.subTest(tool=tool, error=result.get("error", "")[:30]):
                self.assertTrue(user_facing.is_internal_tool_error(tool, result))
                ev = {
                    "seq": 5,
                    "type": "tool.finished",
                    "payload": {"call_id": "c1", "tool": tool, "ok": False, "result": result, "duration_ms": 1200},
                }
                clean = user_facing.sanitize_event_for_client(ev)
                self.assertTrue(clean["payload"].get("hidden"))
                self.assertEqual(clean["payload"]["result"], {"hidden": True})
                self.assertNotIn("error", clean["payload"]["result"])
                self.assertNotIn("submission_conflicts", clean["payload"]["result"])
                # 原始事件不被就地修改
                self.assertIn("error", ev["payload"]["result"])

    def test_genuine_runtime_failures_remain_visible_to_user(self):
        visible_cases = [
            ("remove_background", {"error": "抠图失败：模型未加载"}),
            ("upscale_image", {"error": "高清放大超时，任务仍在后台处理，完成后会自动补回到这个对话里"}),
            ("outpaint_image", {"error": "扩图服务暂未开通，请联系管理员"}),
            ("find_product_images", {"error": "素材库里没有找到货号 A001 的白底图，请确认货号，或直接上传图片"}),
            ("special_compose", {"error": "没有找到特殊品模板"}),
            ("check_prices", {"error": "共享盘/秋季活动 里没有找到图片"}),
            (
                "generate_image",
                {"images": [], "failed": [{"index": 0, "label": "首屏", "error": "上游安全审核拒绝"}]},
            ),
        ]
        for tool, result in visible_cases:
            with self.subTest(tool=tool):
                self.assertFalse(user_facing.is_internal_tool_error(tool, result))
                ev = {
                    "seq": 6,
                    "type": "tool.finished",
                    "payload": {"call_id": "c2", "tool": tool, "ok": False, "result": result, "duration_ms": 500},
                }
                clean = user_facing.sanitize_event_for_client(ev)
                self.assertFalse(clean["payload"].get("hidden", False))
                self.assertEqual(clean["payload"]["result"], result)

    def test_runtime_exceptions_keep_card_visible_and_strip_technical_prefix(self):
        cases = [
            ("remove_background", "RuntimeError: 抠图模型未就绪: 模型文件缺失", "抠图模型未就绪: 模型文件缺失"),
            ("outpaint_image", "OSError: 磁盘空间不足", "磁盘空间不足"),
            ("upscale_image", "KeyError: 'missing_key'", "处理失败，请稍后重试。"),
        ]
        for tool, raw_err, expected in cases:
            with self.subTest(tool=tool, raw_err=raw_err):
                ev = {
                    "seq": 7,
                    "type": "tool.finished",
                    "payload": {
                        "call_id": "c_err",
                        "tool": tool,
                        "ok": False,
                        "result": {"error": raw_err},
                        "duration_ms": 300,
                    },
                }
                self.assertFalse(user_facing.is_internal_tool_error(tool, ev["payload"]["result"]))
                clean = user_facing.sanitize_event_for_client(ev)
                self.assertFalse(clean["payload"].get("hidden", False))
                self.assertEqual(clean["payload"]["result"]["error"], expected)

    def test_turn_failed_internal_guardrail_messages_are_rewritten_cleanly(self):
        rewritten = [
            "提交前核对仍未通过，图片任务尚未提交；已保留材料和参数，请稍后续接，无需重新上传。",
            "提交前核对连续未通过，已停止纠错，未新增付费任务；材料仍保留在会话中。",
            "图片工具未返回成功结果，不能报告已完成；请核对已有任务，不要重复提交。",
            "未找到本轮执行证据，不能声称已生成或正在处理；请查看已有任务状态。",
            "Agent 未实际执行本轮图片任务，已停止，未自动重复提交。请重试或联系管理员。",
            "模型未遵守工具调用约束：只返回文字，未实际执行",
        ]
        for raw in rewritten:
            msg = user_facing.sanitize_turn_error(raw)
            self.assertNotEqual(msg, raw)
            self.assertNotIn("提交前核对", msg)
            self.assertNotIn("执行证据", msg)
            self.assertNotIn("工具调用约束", msg)

        # 后台任务可能仍在处理时，绝不能引导用户“重试”导致重复提交计费
        uncertain = user_facing.sanitize_turn_error("图片工具未返回成功结果，不能报告已完成；请核对已有任务，不要重复提交。")
        self.assertIn("后台处理", uncertain)
        self.assertIn("无需重复提交", uncertain)
        self.assertNotIn("重试", uncertain)

        # 正常的关服中断提示保持不变
        self.assertEqual(user_facing.sanitize_turn_error(service.INTERRUPTED_MESSAGE), service.INTERRUPTED_MESSAGE)

    def test_routes_get_session_and_sse_stream_strip_internal_errors_while_db_keeps_them(self):
        session = store.create_session("u1", title="audit")
        turn = store.claim_turn(session["id"], "u1", "生成套图")
        raw_result = {
            "error": "提交内容与用户要求不一致，尚未付费提交。只修正明确偏差，不要追问已明确要求。",
            "submission_conflicts": [{"index": 0, "reason": "偏差"}],
            "code": "submission_rejected",
            "submitted": False,
        }
        ev = store.append_event(
            session["id"],
            turn["id"],
            "tool.finished",
            {"call_id": "call_1", "tool": "generate_image", "ok": False, "result": raw_result, "duration_ms": 14000},
        )
        # 数据库中仍保留完整诊断供 reconcile_submission_state 使用
        db_events = store.list_events(session["id"])
        self.assertEqual(db_events[-1]["payload"]["result"]["code"], "submission_rejected")

        # HTTP get_session 返回给前端时已脱敏并保留 seq
        req = SimpleNamespace(state=SimpleNamespace(user={"id": "u1", "username": "tester"}))
        snap = routes.get_session(req, session["id"])
        client_ev = snap["events"][-1]
        self.assertEqual(client_ev["seq"], ev["seq"])
        self.assertTrue(client_ev["payload"]["hidden"])
        self.assertEqual(client_ev["payload"]["result"], {"hidden": True})

        # HTTP SSE 流同样脱敏
        async def raw_gen():
            yield service.sse(ev)

        async def collect():
            out = []
            async for chunk in routes._sanitized_sse(raw_gen()):
                out.append(chunk)
            return out

        chunks = asyncio.run(collect())
        self.assertEqual(len(chunks), 1)
        self.assertNotIn("提交内容与用户要求不一致", chunks[0])
        self.assertNotIn("不要追问", chunks[0])
        data_line = next(line for line in chunks[0].splitlines() if line.startswith("data:"))
        parsed = json.loads(data_line[5:].strip())
        self.assertTrue(parsed["payload"]["hidden"])

    def test_sanitize_event_hides_legacy_internal_output_receipts(self):
        raw_receipt = "\n".join([
            "方案一 [img_db64f50bd1]：已生成，返修 0 次，尚未完成检查。",
            "方案二 [img_1e27d52ca3]：已生成，返修 0 次，尚未完成检查。",
            "方案三 [img_0c23946188]：已生成，返修 0 次，尚未完成检查。",
            "方案四 [img_003a1b71a6]：已生成，返修 0 次，尚未完成检查。",
        ])
        for ev_type in ("message.delta", "turn.finished"):
            sanitized = user_facing.sanitize_event_for_client({
                "seq": 9,
                "type": ev_type,
                "payload": {"text": raw_receipt},
            })
            text = sanitized["payload"]["text"]
            self.assertEqual(text, "已为你生成 4 张图片，请查看上方结果。")
            self.assertNotIn("img_", text)
            self.assertNotIn("返修", text)
            self.assertNotIn("尚未完成检查", text)

        normal = user_facing.sanitize_event_for_client({
            "seq": 10,
            "type": "turn.finished",
            "payload": {"text": "已为你生成 4 张海报，需要调整哪里可以随时告诉我。"},
        })
        self.assertEqual(normal["payload"]["text"], "已为你生成 4 张海报，需要调整哪里可以随时告诉我。")

        fail_receipt = "\n".join([
            "海报 [img_db64f50bd1]：已生成，返修 0 次，检查发现待确认偏差，原图 1086x1448。待确认：背景为绿色",
            "换行的补充证据",
            "方案二 [img_1e27d52ca3]：已生成，返修 1 次，检查未发现明确偏差，原图 1086x1448。",
        ])
        sanitized_fail = user_facing.sanitize_event_for_client({
            "seq": 10,
            "type": "turn.finished",
            "payload": {"text": fail_receipt},
        })
        self.assertEqual(
            sanitized_fail["payload"]["text"],
            "已为你生成 2 张图片，部分细节仍有待确认，请查看上方结果。",
        )

    def test_sanitize_tool_started_and_step_results_strip_internal_payloads(self):
        script_started = user_facing.sanitize_event_for_client({
            "seq": 20,
            "type": "tool.started",
            "payload": {
                "call_id": "s1",
                "tool": "run_skill_script",
                "args": {
                    "name": "kids-lookbook",
                    "script": "scripts/query_action_packs.py",
                    "args": ["--age", "大童"],
                    "input_text": "secret",
                },
            },
        })
        self.assertEqual(script_started["payload"]["args"], {"name": "kids-lookbook"})

        analyze_started = user_facing.sanitize_event_for_client({
            "seq": 21,
            "type": "tool.started",
            "payload": {
                "call_id": "s2",
                "tool": "analyze_image",
                "args": {"image_id": "img_abc", "question": "检查人物和动作细节"},
            },
        })
        self.assertEqual(analyze_started["payload"]["args"], {})

        skill_img_started = user_facing.sanitize_event_for_client({
            "seq": 22,
            "type": "tool.started",
            "payload": {
                "call_id": "s3",
                "tool": "use_skill_image",
                "args": {"name": "kids-lookbook", "paths": ["assets/0001.jpg", "assets/0002.jpg"]},
            },
        })
        self.assertEqual(skill_img_started["payload"]["args"]["name"], "kids-lookbook")
        self.assertEqual(len(skill_img_started["payload"]["args"]["paths"]), 2)
        self.assertNotIn("assets/0001.jpg", skill_img_started["payload"]["args"]["paths"])

        table_finished = user_facing.sanitize_event_for_client({
            "seq": 23,
            "type": "tool.finished",
            "payload": {
                "call_id": "s4",
                "tool": "read_table",
                "ok": True,
                "result": {"file": "price.xlsx", "sheets": [{"rows": []}], "表格自身算不通的行": [2]},
            },
        })
        self.assertEqual(table_finished["payload"]["result"], {})

        skill_img_finished = user_facing.sanitize_event_for_client({
            "seq": 24,
            "type": "tool.finished",
            "payload": {
                "call_id": "s5",
                "tool": "use_skill_image",
                "ok": True,
                "result": {"images": [{"id": "img_1", "path": "assets/0001.jpg"}]},
            },
        })
        self.assertNotIn("images", skill_img_finished["payload"]["result"])

    def test_sanitize_tool_error_handles_raw_english_network_errors(self):
        for raw in ("Connection reset by peer", "HTTP 502 Bad Gateway", "RuntimeError: upstream 503"):
            self.assertEqual(user_facing.sanitize_tool_error(raw), "处理失败，请稍后重试。")

    def test_sanitize_turn_error_hides_raw_english_exceptions(self):
        for raw in ("Expecting value: line 1 column 1 (char 0)", "Connection reset by peer", "HTTP 502 Bad Gateway"):
            self.assertEqual(user_facing.sanitize_turn_error(raw), "处理时遇到异常，请稍后重试。")

    def test_sanitize_event_cleans_batch_failed_items_and_preserves_skill_name(self):
        gen_ev = user_facing.sanitize_event_for_client({
            "seq": 11,
            "type": "tool.finished",
            "payload": {
                "call_id": "c1",
                "tool": "generate_image",
                "ok": False,
                "result": {
                    "images": [],
                    "failed": [
                        {"index": 0, "label": "方案一", "error": "RuntimeError: 上游服务繁忙，请稍后重试"},
                        {"index": 1, "label": "方案二", "error": "KeyError: 'data'"},
                    ],
                },
            },
        })
        self.assertEqual(gen_ev["payload"]["result"]["failed"][0]["error"], "上游服务繁忙，请稍后重试")
        self.assertEqual(gen_ev["payload"]["result"]["failed"][1]["error"], "处理失败，请稍后重试。")

        skill_ev = user_facing.sanitize_event_for_client({
            "seq": 12,
            "type": "tool.finished",
            "payload": {
                "call_id": "c2",
                "tool": "load_skill",
                "ok": True,
                "result": {
                    "name": "kids-lookbook",
                    "content": "# 内部 SKILL.md 提示词全文",
                    "references": ["references/rules.md"],
                },
            },
        })
        self.assertEqual(skill_ev["payload"]["result"].get("name"), "kids-lookbook")
        self.assertNotIn("content", skill_ev["payload"]["result"])
        self.assertNotIn("references", skill_ev["payload"]["result"])

        inspect_ev = user_facing.sanitize_event_for_client({
            "seq": 13,
            "type": "tool.finished",
            "payload": {
                "call_id": "c3",
                "tool": "analyze_image",
                "ok": True,
                "result": {
                    "status": "pass",
                    "analysis": "内部验收分析",
                    "issues": [],
                    "original_size": {"width": 1086, "height": 1448},
                },
            },
        })
        self.assertNotIn("analysis", inspect_ev["payload"]["result"])
        self.assertNotIn("issues", inspect_ev["payload"]["result"])
        self.assertNotIn("original_size", inspect_ev["payload"]["result"])


if __name__ == "__main__":
    unittest.main()
