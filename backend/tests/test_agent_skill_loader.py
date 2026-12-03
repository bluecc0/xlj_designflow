from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from backend.agent_skill_loader import list_agent_skills, load_agent_skill


def _write_skill(root: Path, folder: str, frontmatter: str) -> None:
    skill_dir = root / folder
    skill_dir.mkdir(parents=True)
    (skill_dir / "SKILL.md").write_text("---\n" + frontmatter + "\n---\n\n# Body\n", encoding="utf-8")


class AgentSkillListTest(unittest.TestCase):
    def test_lists_display_title_and_summary(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _write_skill(root, "text-art", "name: text-art\ntitle: 中文艺术字\nsummary: 标题字与海报字效\ndescription: Long model-facing text")
            skills = list_agent_skills(str(root), root)
        self.assertEqual(len(skills), 1)
        self.assertEqual(skills[0]["title"], "中文艺术字")
        self.assertEqual(skills[0]["summary"], "标题字与海报字效")

    def test_summary_defaults_to_empty_and_title_to_name(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _write_skill(root, "plain", "name: plain\ndescription: Only a description")
            skills = list_agent_skills(str(root), root)
        self.assertEqual(skills[0]["title"], "plain")
        self.assertEqual(skills[0]["summary"], "")

    def test_hidden_system_skill_is_filtered_unless_include_hidden(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _write_skill(root, "public-skill", "name: public-skill\ndescription: Public")
            _write_skill(root, "beta-skill", "name: beta-skill\nhidden: true\ndescription: Admin only")
            public_list = list_agent_skills(str(root), root)
            admin_list = list_agent_skills(str(root), root, include_hidden=True)
            self.assertEqual([s["name"] for s in public_list], ["public-skill"])
            self.assertEqual([s["name"] for s in admin_list], ["beta-skill", "public-skill"])
            self.assertTrue(admin_list[0].get("hidden"))
            self.assertIsNone(load_agent_skill(str(root), root, "beta-skill"))
            self.assertIsNotNone(load_agent_skill(str(root), root, "beta-skill", include_hidden=True))

    def test_repo_model_card_set_is_hidden_from_regular_users(self) -> None:
        repo_root = Path(__file__).resolve().parents[2]
        public_names = [s["name"] for s in list_agent_skills(str(repo_root / "skills"), repo_root)]
        admin_names = [s["name"] for s in list_agent_skills(str(repo_root / "skills"), repo_root, include_hidden=True)]
        self.assertNotIn("model-card-set", public_names)
        self.assertIn("model-card-set", admin_names)
        self.assertIsNone(load_agent_skill(str(repo_root / "skills"), repo_root, "model-card-set"))
        self.assertIsNotNone(load_agent_skill(str(repo_root / "skills"), repo_root, "model-card-set", include_hidden=True))

    def test_agent2_prompt_and_load_skill_respect_admin_role(self) -> None:
        from types import SimpleNamespace
        from unittest.mock import patch
        from backend.agent2 import prompts, tools

        repo_root = Path(__file__).resolve().parents[2]
        with patch.object(prompts.settings, "agent_skill_paths", str(repo_root / "skills")), \
             patch.object(prompts.settings, "root_dir", repo_root), \
             patch.object(tools.settings, "agent_skill_paths", str(repo_root / "skills")), \
             patch.object(tools.settings, "root_dir", repo_root), \
             patch.object(tools, "_main", return_value=SimpleNamespace(_user_skill_dir=lambda _u: None)):
            user_prompt = prompts.build_system_prompt(None, include_hidden_skills=False)
            admin_prompt = prompts.build_system_prompt(None, include_hidden_skills=True)
            self.assertNotIn("model-card-set", user_prompt)
            self.assertIn("model-card-set", admin_prompt)
            with self.assertRaises(ValueError):
                tools._load_skill(SimpleNamespace(user={"id": "u1", "role": "user"}), "model-card-set")
            loaded = tools._load_skill(SimpleNamespace(user={"id": "a1", "role": "admin"}), "model-card-set")
            self.assertEqual(loaded.name, "model-card-set")


if __name__ == "__main__":
    unittest.main()
