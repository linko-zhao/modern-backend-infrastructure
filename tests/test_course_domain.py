"""MBI adapter tests. All mutations are inside synthetic temporary repositories."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import course
import course_domain as domain
import course_engine


class StatusTests(unittest.TestCase):
    def test_exact_bytes_and_nested_status(self):
        data = (b'{\r\n  "array": [{"status":"draft"}], "status" :  "draft" ,\r\n'
                b' "nested":{"status":"draft"},"other":"status"}\r\n')
        reviewed = domain.status_bytes(data, "Reviewed")
        self.assertEqual(reviewed, data.replace(b'  "draft"', b'  "reviewed"'))
        self.assertEqual(domain.status_bytes(reviewed), domain.status_bytes(data))
        self.assertEqual(domain.status_bytes(reviewed, "Draft"), data)

    def test_missing_duplicate_and_nonfinite_values(self):
        for raw in (b'{"nested":{"status":"draft"}}', b'{"status":"draft","status":"draft"}',
                    b'{"status":"verified"}', b'{"status":"draft","value":1e999}'):
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                domain.status_bytes(raw)


class AdapterTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.repo = Path(work.name).resolve() / "checkout"
        self.repo.mkdir()
        for name in ("index.html", "knowledge-map.md", "curriculum-spec.md", "curriculum-roadmap.md"):
            shutil.copyfile(ROOT / name, self.repo / name)
        self.folder = self.repo / "content/01A"
        self.folder.mkdir(parents=True)
        (self.folder.parent / "STATUS.md").write_text("| 01A | Reviewed | 未构建 |")
        (self.folder / "review.md").write_text("index")
        (self.folder / "content.md").write_text("# fixture")
        (self.folder / "order.svg").write_text("<svg/>")
        (self.repo / "labs").mkdir()
        (self.repo / "labs/cfg").write_bytes(b"original")
        self.git("init", "-q")
        self.git("add", ".")
        self.git("-c", "user.name=Fixture", "-c", "user.email=test@example.org", "commit", "-qm", "base")
        self.base = self.git("rev-parse", "HEAD")
        self.auth = dict(lessons=["01A", "01B"], baseline=self.base, target="preview")
        self.meta = dict(id="01A", type="A", schema_version="1.0", project=domain.PROJECT, title="fixture",
                         status="draft", body="content.md", sources="sources.json", objectives=["test"],
                         prerequisites=[], sections=[dict(id="check", kind="acceptance")], acceptance=["check"],
                         extensions=dict(mbi=dict(knowledge_nodes=["K01"], evidence_levels=["L1"])),
                         resources=[dict(id="order-topology", path="content/01A/order.svg", source_ids=["cfg"])])
        self.save_meta()
        source = dict(id="cfg", title="config", repository=domain.REPOSITORY, path="labs/cfg",
                      url=f"{domain.REPOSITORY}/blob/{self.base}/labs/cfg#L1", revision=self.base,
                      retrieved_at="2026-12-14", verification="source-confirmed",
                      sha256=hashlib.sha256(b"original").hexdigest())
        (self.folder / "sources.json").write_text(json.dumps(dict(schema_version="1.0", sources=[source])))
        (self.folder / "render.json").write_text(json.dumps(dict(
            contract="1.0", bindings=[dict(kind=k, target="#" + k) for k in ("handout", "answers")])))

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.repo, text=True).strip()

    def save_meta(self):
        (self.folder / "lesson-source.json").write_text(json.dumps(self.meta))

    def files(self):
        return domain.candidate_files(self.repo, "01A")

    def test_legacy_reviewed_is_not_handoff(self):
        selected = domain.select(self.repo, "next", self.auth)
        self.assertTrue(selected["eligible"], selected["reason"])
        self.assertEqual(selected["lessonId"], "01A")
        self.assertFalse(domain.select(self.repo, "01B", self.auth)["eligible"])
        self.assertFalse(domain.select(self.repo, "01A", dict(self.auth, target="publish"))["eligible"])
        self.assertFalse(domain.select(self.repo, "01A", dict(self.auth, lessons=["01B"]))["eligible"])

    def test_local_sources_beyond_attachments_are_bound(self):
        files = self.files()
        self.assertIn("labs/cfg", files)
        self.assertNotIn("content/01A/review.md", files)
        self.assertNotIn("content/STATUS.md", files)
        (self.repo / "labs/cfg").write_text("changed")
        with self.assertRaisesRegex(ValueError, "citation"):
            self.files()

    def test_resource_path_boundaries(self):
        (self.folder / "alias").symlink_to("order.svg")
        for name in ("content/01A/alias", "content/01A/../01A/order.svg", "content/01A/review.md",
                     "content/01A//order.svg", "labs-other/cfg", "labs/missing", "/tmp/file"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.meta["resources"][0]["path"] = name
                self.save_meta()
                self.files()

    def test_unknown_node_or_level(self):
        for key, values in (("evidence_levels", ["L1", "L1"]), ("evidence_levels", ["L4"]),
                            ("knowledge_nodes", ["K99"])):
            with self.subTest(key=key, values=values), self.assertRaises(ValueError):
                self.meta["extensions"]["mbi"] = dict(knowledge_nodes=["K01"], evidence_levels=["L1"])
                self.meta["extensions"]["mbi"][key] = values
                self.save_meta()
                self.files()

    def test_build_inputs_and_controlled_commands(self):
        inputs = domain.build_inputs(ROOT, "01A")
        for name in ("package-lock.json", domain.LOCK, domain.ZIP, "content/01A/review.md",
                     "content/01A/lesson-source.json", "templates/lesson/components/markdown-domain.mjs"):
            self.assertIn(name, inputs)
        out = self.repo.parent / "preview"
        with self.assertRaises(ValueError):
            domain.build_commands(self.repo, "01A", out)
        self.meta["status"] = "content-ready"
        self.save_meta()
        with self.assertRaises(ValueError):
            domain.build_commands(self.repo, "01A", self.repo / "lessons")
        commands = domain.build_commands(self.repo, "01A", out)
        builds = [cmd for cmd in commands if "--source" in cmd]
        self.assertEqual([cmd[-1] for cmd in builds], [str(out / f) for f in ("preview.html", "repeat.html")])
        self.assertIn(["cmp", builds[0][-1], builds[1][-1]], commands)
        self.assertFalse(any("--formal" in cmd or "--replace" in cmd for cmd in commands))

    def test_page_fix_inputs_are_only_markdown_preview_sources(self):
        inputs = set(domain.build_inputs(ROOT, "01A"))
        writable = domain.page_fix_inputs(ROOT, "01A")
        self.assertEqual(writable, sorted([
            "scripts/build-lesson.mjs",
            "templates/lesson/components/build-markdown.mjs",
            "templates/lesson/components/markdown.mjs",
            "templates/lesson/components/markdown-domain.mjs",
            "templates/lesson/components/render.mjs",
            "templates/lesson/scripts/markdown-fragments.js",
            "templates/lesson/scripts/markdown-workbench.js",
        ]))
        self.assertTrue(set(writable) <= inputs)
        self.assertTrue({"scripts/test-markdown.mjs", "scripts/test-release-index.py",
                         "scripts/course_domain.py", "scripts/validate-lesson.py", "package-lock.json",
                         domain.LOCK, domain.ZIP, "content/01A/review.md", "content/01A/lesson-source.json",
                         "templates/lesson/scripts/runtime.js", "templates/lesson/components/navigation.mjs"}
                        <= inputs.difference(writable))

    def test_page_fix_dispatch_and_out_of_scope_diff(self):
        for name in domain.build_inputs(ROOT, "01A"):
            target = self.repo / name
            if not target.exists():
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / name, target)
        (self.repo / "templates/lesson/scripts/markdown-test.js").write_text("// fixture")
        self.git("add", ".")
        self.git("-c", "user.name=Fixture", "-c", "user.email=test@example.org", "commit", "-qm", "inputs")
        session = course.Session(self.repo.parent / "run", SimpleNamespace(verb="resume"))
        auth = dict(self.auth, writeRoots=["scripts", "templates/lesson/scripts", "content", "vendor"])
        session.run = dict(lessonId="01A", authorization=auth, mainCommit=self.git("rev-parse", "HEAD"),
                           candidateId="candidate", pageId=None, tasks=[], decisions=[],
                           candidates=[dict(candidateId="candidate", files=[dict(path=p) for p in self.files()])],
                           budgets=dict(page=dict(used=0, limit=3)), **dict.fromkeys(course.AXES))
        session.state = dict(packets={}, valid=[], issues=[], rules=[], matrix={"page-fix": ["page-fix"]})
        with patch.object(course, "REPO", self.repo), patch.object(course_engine, "REPO", self.repo):
            session.remediate("page", [])
            task, = session.current()
            directory = session.root / "tasks" / task["taskId"]
            packet = course.load(directory / "packet.json")
            self.assertEqual(packet["writeRoots"], ["scripts/build-lesson.mjs",
                                                    "templates/lesson/scripts/markdown-fragments.js",
                                                    "templates/lesson/scripts/markdown-workbench.js"])
            fixes = directory / "artifacts/fixes.json"
            fixes.write_text("[]")
            for name in ("templates/lesson/scripts/markdown-fragments.js", "scripts/validate-lesson.py"):
                with (self.repo / name).open("a") as file:
                    file.write("\n")
            with self.assertRaisesRegex(ValueError, r"out-of-scope fix: .*scripts/validate-lesson\.py"):
                session.repaired(task, dict(artifacts=[course.ref(session.root, fixes)]))

    def test_report_matrix(self):
        checks = lambda role: domain.required_checks(role, "01A")
        for role in ("teaching", "technical", "functional", "visual", "delivery", "build"):
            self.assertEqual(len(checks(role)), len(set(checks(role))))
        self.assertIn("T14", checks("technical"))
        self.assertNotIn("T12", domain.required_checks("delivery", "01A", "content"))
        self.assertIn("T12", checks("delivery"))
        for role in ("functional", "visual"):
            self.assertTrue({"C07", "C08", "T12", "zoom-200", "no-js"} <= set(checks(role)))
        self.assertEqual({item for item in checks("functional") + checks("visual") if item.startswith("D")},
                         {f"D{i:02}" for i in range(1, 11)})


if __name__ == "__main__":
    unittest.main()
