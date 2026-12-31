"""Pure S1 examples. No controller, selection CLI, renderer or course writes."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from uuid import uuid4

import course_domain as D
from course_engine import ROLES

ROOT = Path(__file__).resolve().parents[1]
SHA = "a" * 64
PROOF = "e" * 64


def fixture(roots, main, *, lesson="B", target="plain", resource="src"):
    units, lessons = [], []
    for uid, name, before in (("Prior", "Start", []), ("U", lesson, ["Prior"]), ("V", "C2", ["U"])):
        units.append(dict(unitId=uid, stageId="G", level="base", kind="theory", knowledge=["K"],
                          legacyIds=[dict(id="old", version="v1", first=1, last=1)], segments=1,
                          scenarioIds=[], prerequisites=dict(knowledge=["K"], handoff=before, publish=before)))
        lessons.append(dict(lessonId=name, version="1", parts=[[uid, 1]], capacity=1))
    graph = dict(courseId="C", version="g1", units=units, lessons=lessons, knowledge={"K": []},
                 stages=["G"], retired=[])
    page = target != "content"
    auth = dict(contract="m2.v1", main=main, baseline=main, roots=roots, lessons=[lesson, "C2"],
                resources={lesson: resource, "C2": "second"}, target=target, build=page,
                builder="toolkit" if page else None, mode="single" if page else None, render=None,
                mappingDigest=D._digest(graph), courseId="C")
    ctx = dict(graph=graph, main=main, lock=None, runId=str(uuid4()), gateVersion="1", builder="toolkit",
               engineering={"G": dict(sourceSha=main, kind="theory", approval=PROOF, units=["Prior", "U", "V"])},
               facts=dict(knowledge={"K": PROOF}, handoff={"Prior": PROOF}),
               toolLock=PROOF, environment=PROOF,
               states={lesson: dict(version="1", courseId="C", target=target, content="Draft", candidateId=PROOF)})
    return auth, ctx


class Selection(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name) / "main"
        self.roots = {k: str(self.repo.parent / k) for k in ("main", "git", "log", "temp", "out")}
        for root in self.roots.values():
            Path(root).mkdir()
        self.reset()

    def reset(self, target="plain"):
        self.auth, self.ctx = fixture(self.roots, SHA, target=target)
        self.graph = self.ctx["graph"]
        self.state = self.ctx["states"]["B"]

    def bind(self):
        self.auth["mappingDigest"] = D._digest(self.graph)

    def choose(self, lesson="next", fixed=None):
        return D.select(self.repo, lesson, self.auth, context=self.ctx, selection=fixed)

    def test_fixed_recheck(self):
        first = self.choose()
        self.assertEqual(first, self.choose("B"))
        self.assertEqual([q["ok"] for q in first["qualifications"].values()], [True, False, False, False])
        fixed = first["selection"]
        for role in ROLES:
            self.assertTrue(D.required_checks(role, "B", selection=fixed))
        self.assertRaises(ValueError, D.required_checks, "author", "C2", selection=fixed)
        self.assertEqual(fixed["runId"], self.ctx["runId"])
        self.ctx["runId"] = self.ctx["lock"] = str(uuid4())
        self.assertRaisesRegex(ValueError, "S1", self.choose, "B", fixed)
        self.ctx["runId"] = fixed["runId"]
        self.ctx["lock"] = "another"
        self.assertRaises(ValueError, self.choose, "next", fixed)
        self.ctx["lock"] = self.ctx["runId"]
        self.assertRaises(ValueError, self.choose)
        self.assertRaises(ValueError, self.choose, "C2", fixed)
        self.state.update(content="Content Ready", approval=PROOF)
        second = self.choose(fixed=fixed)
        self.assertEqual(fixed, second["selection"])
        self.assertEqual([q["ok"] for q in second["qualifications"].values()], [True, True, False, False])
        self.state.update(page="Verified", pageId=PROOF)
        self.ctx["facts"]["handoff"]["U"] = PROOF
        self.assertEqual(self.choose(fixed=fixed)["selection"], fixed)
        self.ctx["lock"] = None
        self.assertEqual(self.choose()["selection"]["lessonId"], "C2")
        self.ctx["lock"] = self.ctx["runId"]
        self.ctx["facts"]["handoff"].pop("Prior")
        self.assertRaisesRegex(ValueError, "S1.*handoff:Prior", self.choose, "B", fixed)
        self.ctx["facts"]["handoff"]["Prior"] = "d" * 64
        self.assertRaisesRegex(ValueError, "S1.*handoff:Prior", self.choose, "next", fixed)
        self.ctx["facts"]["handoff"]["Prior"] = PROOF
        self.graph["version"] = "g2"
        self.bind()
        self.assertRaisesRegex(ValueError, "S1", self.choose, "B", fixed)

    def test_guard_binds_lesson_parts(self):
        fixed = self.choose()["selection"]
        forged = dict(fixed, lessonId="C2", resourceRoot="second")
        for role in ROLES:
            self.assertRaisesRegex(ValueError, "S1", D.required_checks, role, "C2", selection=forged)
            self.assertRaisesRegex(ValueError, "S1", D.required_checks, role, "B",
                                   selection=dict(fixed, parts=[["V", 1]]))
        self.ctx["facts"]["handoff"]["U"] = PROOF
        self.assertEqual(self.choose()["selection"]["lessonId"], "B")
        self.auth["enter"] = "C2"
        self.assertRaisesRegex(ValueError, "S1", self.choose)
        self.assertRaisesRegex(ValueError, "S1", self.choose, "C2")
        self.auth.pop("enter")
        for invalid in ("outer", "AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA", "0"*32):
            self.ctx["runId"] = invalid
            self.assertRaisesRegex(ValueError, "S1", self.choose)

    def test_only_progressable_page(self):
        self.ctx["facts"]["handoff"]["U"] = PROOF
        fixed = self.choose()["selection"]
        for source, key in ((self.auth, "build"), (self.ctx, "toolLock"), (self.ctx, "environment")):
            old = source.pop(key)
            self.state["content"] = "Draft"
            self.assertEqual(self.choose()["selection"]["lessonId"], "B")
            self.state.update(content="Content Ready", approval=PROOF)
            self.assertIsNone(self.choose("B")["selection"])
            self.assertEqual(self.choose()["selection"]["lessonId"], "C2")
            if source is self.ctx:
                self.ctx["lock"] = self.ctx["runId"]
                self.assertEqual(self.choose(fixed=fixed)["selection"], fixed)
                self.ctx["lock"] = None
            source[key] = old

    def test_four_qualifications(self):
        self.reset("domain")
        self.auth["publish"] = dict(B=PROOF)
        self.ctx["transaction"] = PROOF
        self.ctx["facts"]["publish"] = dict(Prior=PROOF)
        fixed = self.choose()["selection"]
        self.ctx["lock"] = self.ctx["runId"]
        self.state.update(content="Content Ready", approval=PROOF, materials=PROOF, professional=PROOF,
                          practice=PROOF, transfer=PROOF, page="Verified", pageId=PROOF,
                          delivery="Delivered", deliveryId=PROOF)
        self.assertTrue(all(q["ok"] for q in self.choose(fixed=fixed)["qualifications"].values()))
        for obj, keys, axis in ((self.ctx, "builder environment toolLock", "build"),
                                (self.state, "approval candidateId version", "build"),
                                (self.state, "professional practice transfer materials page pageId", "handoff"),
                                (self.ctx, "transaction", "publish"), (self.state, "delivery deliveryId", "publish"),
                                (self.ctx["facts"]["publish"], "Prior", "publish")):
            for key in keys.split():
                with self.subTest(key=key):
                    prior = obj.pop(key)
                    q = self.choose(fixed=fixed)["qualifications"][axis]
                    self.assertFalse(q["ok"])
                    self.assertTrue(q["missing"] and q["resume"])
                    obj[key] = prior
        self.ctx["lock"] = None
        for key, axis in (("build", "build"), ("publish", "publish")):
            self.auth.pop(key)
            self.assertFalse(self.choose("B")["qualifications"][axis]["ok"])
        self.reset("content")
        self.state.update(content="Content Ready", approval=PROOF, materials=PROOF, professional=PROOF,
                          practice=PROOF, transfer=PROOF)
        q = self.choose("B")["qualifications"]
        self.assertTrue(q["handoff"]["ok"])
        self.assertFalse(q["build"]["ok"])

    def test_missing_evidence(self):
        self.graph["units"][1]["prerequisites"]["practice"] = ["Prior"]
        self.bind()
        self.ctx["facts"]["practice"] = dict(Prior=PROOF)
        self.assertTrue(self.choose("B")["selection"])
        for obj, key in ((self.ctx["facts"], "knowledge"), (self.ctx["facts"], "handoff"),
                         (self.ctx["facts"], "practice"), (self.ctx["engineering"], "G")):
            value = obj.pop(key)
            for name in ("B", "next"):
                result = self.choose(name)
                self.assertIsNone(result["selection"])
                self.assertEqual(result["rejected"]["B"]["qualifications"]["content"]["resume"], "S1")
            obj[key] = value

    def test_levels(self):
        for level in ("advanced", "expert"):
            self.reset()
            self.graph["units"][2].update(level=level, checkpoint="U")
            self.bind()
            self.ctx["facts"]["handoff"]["U"] = PROOF
            self.assertEqual(self.choose()["selection"]["lessonId"], "B")
            self.assertIsNone(self.choose("C2")["selection"])
            self.auth["enter"] = "C2"
            self.ctx["checkpoint"] = dict(unitId="U", snapshot=PROOF, isolation=PROOF)
            self.auth["checkpoint"] = dict(self.ctx["checkpoint"], snapshot="b" * 64)
            self.assertIsNone(self.choose("C2")["selection"])
            self.auth["checkpoint"] = self.ctx["checkpoint"].copy()
            self.ctx["facts"]["handoff"].pop("U")
            self.assertIsNone(self.choose("C2")["selection"])
            self.ctx["facts"]["handoff"]["U"] = PROOF
            fixed = self.choose("C2")["selection"]
            current = dict(checkpoint=self.ctx["checkpoint"], quarantine=PROOF, normal=PROOF, fault=PROOF)
            for outcome in ("completed", "aborted", "failed"):
                self.assertEqual(D.return_to_base(fixed, current, outcome), self.auth["checkpoint"])
            for key in ("normal", "fault", "quarantine"):
                self.assertRaisesRegex(ValueError, "S1", D.return_to_base, fixed, dict(current, **{key: None}), "failed")
            current["checkpoint"]["snapshot"] = "0" * 64
            self.assertRaisesRegex(ValueError, "S1", D.return_to_base, fixed, current, "failed")

    def test_composition_and_authority(self):
        units, lessons = self.graph["units"], self.graph["lessons"]
        units[1]["segments"] = units[1]["legacyIds"][0]["last"] = 2
        lessons[2].update(parts=[["U", 2], ["V", 1]], capacity=2)
        self.assertIn(("C2", "U", 2), D.legacy_lookup(self.graph, "v1", "old"))
        for obj, key, value in ((lessons[2], "parts", [["V", 1]]), (lessons[2], "capacity", 1),
                                (lessons[2], "lessonId", "B"), (units[2], "unitId", "U"),
                                (units[1], "legacyIds", units[1]["legacyIds"] * 2),
                                (units[1], "knowledge", ["?"]), (units[1], "level", "expert"),
                                (units[1], "prerequisites", dict(handoff=["V"])),
                                (self.graph["knowledge"], "K", ["K"]), (self.graph, "retired", ["B"])):
            prior = obj[key]
            obj[key] = value
            self.assertRaises(ValueError, D._mapping, self.graph)
            obj[key] = prior
        self.bind()
        self.ctx["facts"]["handoff"]["U"] = PROOF
        self.assertIsNone(self.choose("C2")["selection"])
        self.ctx["facts"]["segments"] = {"U:1": PROOF}
        self.assertEqual(self.choose("C2")["selection"]["parts"], lessons[2]["parts"])
        self.assertRaises(ValueError, self.choose, "U")
        self.assertRaises(ValueError, self.choose, "old")
        (self.repo.parent / "git" / "escape").symlink_to(self.repo)
        (self.repo / "existing").mkdir()
        for root in ("../l02", "/l02", "src/../../a", "second", ".git", "content/01A", "escape",
                     "existing/new", "templates/lesson", "labs", "tools/learning-toolkit", "index.html",
                     "docs", "docs/acceptance/01A", "scripts", "scripts/course_domain.py", "content/STATUS.md",
                     "vendor", "Toolkit", "learning-toolkit.lock.json", "lessons", "archive", "SECOND/more"):
            self.auth["resources"]["B"] = root
            self.assertRaisesRegex(ValueError, "S1", self.choose, "B")
        for root in ("src", "native/l02"):
            self.auth["resources"]["B"] = root
            self.assertEqual(self.choose("B")["selection"]["resourceRoot"], root)

    def test_resource_root_and_parents(self):
        git = self.repo.parent / "git"
        (git / "already").write_bytes(b"occupied")
        (git / "alias").symlink_to(self.repo)
        for root in ("already", "already/nested", "alias/nested"):
            with self.subTest(root=root):
                self.auth["resources"]["B"] = root
                self.assertRaisesRegex(ValueError, "S1", self.choose)
        (git / "valid").mkdir()
        for root in ("valid", "valid/nested"):
            self.auth["resources"]["B"] = root
            self.assertEqual(self.choose()["selection"]["resourceRoot"], root)

    def snapshot(self, electives=False, practice=()):
        for name in ("weekly-mapping", "knowledge-mapping", "migration"):
            path = Path("docs/curriculum-v3", name+".md")
            (self.repo / path).parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(ROOT / path, self.repo / path)
        self.graph = self.ctx["graph"] = D.projection(self.repo, electives=electives, practice=practice)
        path = self.repo / "original"
        path.write_bytes(b"synthetic engineering baseline")
        def git(*args):
            return subprocess.check_output(["git", *args], cwd=self.repo).decode().strip()
        git("init", "-q", "--object-format=sha256")
        git("add", "original")
        git("-c", "user.name=test", "-c", "user.email=test@example.invalid", "commit", "-qm", "fixture")
        main = self.ctx["main"] = git("rev-parse", "HEAD")
        self.auth.update(main=main, baseline=main, courseId=D.PROJECT)
        self.bind()

    def grant(self, name):
        units, lessons = D._mapping(self.graph)
        unit = units[lessons[name]["parts"][0][0]]
        stage = unit["stageId"]
        record = dict(sourceSha=self.auth["main"], approval=D.hashlib.sha256((self.repo/"original").read_bytes()).hexdigest(),
                      units=[unit["unitId"]], original="original", kind=unit["kind"])
        self.ctx["engineering"] = {stage: record}
        self.auth.update(lessons=[name], resources={name: "src"}, approvals={stage: D._digest(record)})
        self.ctx["facts"] = {k: {p: PROOF for p in deps} for k, deps in unit["prerequisites"].items()
                             if k != "publish"}

    def test_mbi_projection(self):
        from collections import Counter
        self.snapshot(True)
        full = self.graph
        units, lessons = D._mapping(full)
        self.assertEqual(set(D.LESSONS), {a["id"] for u in units.values() for a in u["legacyIds"]
                                         if a["version"] == "v1"})
        self.assertEqual(set(lessons).intersection(D.LESSONS), {"01A", "01B", "01C"})
        self.assertEqual({uid[:3] for _, uid, _ in D.legacy_lookup(full, "v1", "01B")}, {"T01", "T05"})
        self.assertEqual(lessons["01B"]["parts"], [["T01.02", 1]])
        self.assertEqual({uid[:3] for _, uid, _ in D.legacy_lookup(full, "v1", "04B")}, {"T20", "T31"})
        self.assertEqual(set(full["extensions"]), {"ADV1", "ADV2", "ADV3", "ADV4"})
        for level, n, count in (("advanced", 32, 54), ("expert", 49, 98)):
            rows = [u for u in units.values() if u["level"] == level]
            self.assertEqual((len({u["direction"] for u in rows}), len(rows)), (n, count))
        self.assertEqual([u["unitId"] for u in rows if u["direction"] == "T23高"],
                         ["T23."+n for n in "03 11 04 12 05 13 06".split()])
        self.assertEqual([u["unitId"] for u in units.values() if u["direction"] == "T39进"],
                         ["T39."+n for n in "02 03 06 04 08 11 12 13".split()])
        basic = D.projection(self.repo, electives=False)
        base, planned = D._mapping(basic)
        self.assertEqual(list(base.values()), [u for u in units.values() if u["level"] == "base"])
        self.assertEqual(list(dict.fromkeys(i[:3] for i in base)), [f"T{i:02}" for i in range(1, 41)])
        self.assertEqual(list(dict.fromkeys(u["stageId"] for u in base.values())), [f"E{i}" for i in range(9)])
        self.assertEqual(len(basic["selfTests"]), 4)
        self.assertFalse(basic["extensions"])
        self.assertEqual(Counter(u["kind"] for u in base.values()), dict(A=77, B=34, C=5, P=154))
        self.assertEqual(len(planned), 116)
        assigned = {uid for item in planned.values() for uid, _ in item["parts"]}
        for unit in base.values():
            self.assertLessEqual(set(unit["prerequisites"]["publish"]), assigned)
        self.assertEqual(base["T03.01"]["prerequisites"]["handoff"], ["T02.10"])
        self.assertEqual(base["T03.01"]["prerequisites"]["publish"], ["T02.04"])
        order = list(base)
        self.assertLess(order.index("T35.26"), order.index("T35.08"))
        edges = basic["knowledge"]
        self.assertEqual((len(edges), sum(map(len, edges.values()))), (40, 114))
        taught = set()
        for u in base.values():
            self.assertLessEqual(set(u["prerequisites"]["knowledge"]), taught)
            taught.update(u["first"])
        self.assertEqual(taught, edges.keys())
        units["T02.04"]["prerequisites"]["handoff"] = ["T02.03"]
        self.assertRaises(ValueError, D._mapping, full)

    def test_route_guard(self):
        self.snapshot()
        name = "MBI-T02.01"
        self.grant(name)
        for request in ("next", name):
            fixed = self.choose(request)["selection"]
            self.assertEqual(fixed["lessonId"], name)
            matrix = {role: D.required_checks(role, name, "plain", selection=fixed) for role in ROLES}
            self.assertTrue(all(matrix.values()))
            self.assertRaises(ValueError, D.required_checks, "technical", "unknown", selection=fixed)
            self.ctx["lock"] = "foreign"
            self.assertRaises(ValueError, self.choose, request)
            self.ctx["lock"] = None
        self.assertRaises(ValueError, D.required_checks, "teaching", name)
        self.assertEqual(D._directory("04B"), "content/04B")
        self.assertRaises(ValueError, D._directory, "33A")
        for code in ("04B", "33A", "01B", "unknown"):
            self.assertRaises(ValueError, self.choose, code)
        (self.repo / "original").write_text("modified")
        self.assertIsNone(self.choose()["selection"])
        self.graph["units"][0]["knowledge"] = ["K02"]
        self.bind()
        self.assertRaises(ValueError, self.choose)

    def test_first_handoffs(self):
        self.snapshot()
        self.grant("01B")
        self.ctx["history"] = {"01B": "Content Ready", "01A": "Verified"}
        self.ctx["research"] = [dict(unitId=k, design=PROOF, materials=PROOF, handoff=PROOF)
                                for k in D.RESEARCH]
        for name in ("01B", "01C"):
            if name == "01C":
                self.grant(name)
                self.ctx["T01.03"] = dict(independentIndex=PROOF, timeline=PROOF)
            self.ctx["receipt"] = dict(lessonId="01A" if name == "01B" else "01B", status="PASS",
                                       mappingDigest=self.auth["mappingDigest"], proof=PROOF)
            self.assertEqual(self.choose(name), self.choose())
            self.assertEqual(self.choose()["selection"]["lessonId"], name)
            self.assertFalse(self.choose()["qualifications"]["publish"]["ok"])
            self.ctx["receipt"]["status"] = "PARTIAL"
            self.assertIsNone(self.choose()["selection"])
            self.ctx["receipt"]["status"] = "PASS"
            facts = self.ctx["facts"]
            cases = [(facts["knowledge"], "K01"), (facts["knowledge"], "J1"), (facts, "handoff"),
                     (self.ctx["receipt"], "mappingDigest"), (self.ctx["receipt"], "status")]
            if name == "01B":
                cases.extend((r, key) for r in self.ctx["research"] for key in ("materials", "design", "handoff"))
                self.ctx["research"].reverse()
                self.assertIsNone(self.choose()["selection"])
                self.ctx["research"].reverse()
            else:
                cases.extend([(facts, "practice"), (self.ctx["T01.03"], "independentIndex"),
                              (self.ctx["T01.03"], "timeline")])
            for obj, key in cases:
                with self.subTest(name=name, key=key):
                    original = obj.pop(key)
                    for request in (name, "next"):
                        result = self.choose(request)
                        self.assertIsNone(result["selection"])
                        self.assertEqual(result["resume"], "S1")
                    obj[key] = original
            self.assertTrue(self.choose()["selection"])

    def test_full_commit_required(self):
        self.snapshot(True)
        self.grant("MBI-T02.01")
        main = self.auth["main"]
        record = self.ctx["engineering"]["E1"]
        tree = subprocess.check_output(["git", "rev-parse", "HEAD^{tree}"], cwd=self.repo).decode().strip()
        for invalid in (tree, main[:40]):
            self.auth["baseline"] = record["sourceSha"] = invalid
            self.auth["approvals"]["E1"] = D._digest(record)
            for request in ("next", "MBI-T02.01"):
                result = self.choose(request)
                self.assertIsNone(result["selection"])
                self.assertIn("engineering", result["qualifications"]["content"]["missing"])
        self.auth["baseline"] = record["sourceSha"] = main
        self.auth["approvals"]["E1"] = D._digest(record)
        fixed = self.choose()["selection"]
        self.assertEqual(fixed["sourceSha"], main)
        self.assertEqual(self.choose("MBI-T02.01")["selection"], fixed)
        for invalid in (tree, main[:40], "0"*64):
            self.auth["main"] = self.ctx["main"] = invalid
            self.assertRaisesRegex(ValueError, "S1", self.choose)
        self.auth["main"] = self.ctx["main"] = main
        (self.repo / "original").unlink()
        self.ctx["lock"] = self.ctx["runId"]
        self.assertRaisesRegex(ValueError, "S1.*engineering", self.choose, "next", fixed)
        self.ctx["lock"] = None
        self.auth["resources"]["MBI-T02.01"] = "Original/sub"
        self.assertRaisesRegex(ValueError, "existing main path", self.choose)

    def test_local_teaching_boundary(self):
        self.snapshot(True, ["T03.04", "T03.05"])
        self.ctx["checkpoint"] = dict(unitId="T03.03", snapshot=PROOF, isolation=PROOF)
        self.auth["checkpoint"] = self.ctx["checkpoint"].copy()
        for suffix in ("04", "05", "08"):
            name = self.auth["enter"] = "MBI-T03."+suffix
            self.grant(name)
            facts = self.ctx["facts"]["knowledge"]
            self.assertEqual(set(facts), {"K01", "K02", "K03", "J1"})
            self.assertEqual(self.choose(name)["selection"]["lessonId"], name)
            self.assertEqual(self.choose()["selection"]["lessonId"], name)
            facts.pop("K03")
            self.assertIsNone(self.choose()["selection"])

    def test_mbi_capacity(self):
        self.snapshot()
        def slot(n):
            return dict(minutes=n, window="observation", boundary="pool")
        layout = {"T02.01": [slot(40), slot(20)], "T02.02": [slot(20), slot(40)]}
        graph = D.projection(self.repo, electives=False, layout=layout)
        self.assertRaises(ValueError, D._mapping, graph)
        graph["lessons"][4:6] = [dict(lessonId="Pool", version="1", capacity=2,
                                      parts=[["T02.01", 2], ["T02.02", 1]])]
        self.assertIn(("Pool", "T02.01", 2), D.legacy_lookup(graph, "v1", "02A"))
        for k, v in (("window", "other"), ("boundary", "other"), ("minutes", 26)):
            slot2 = layout["T02.02"][0]
            old = slot2[k]
            slot2[k] = v
            self.assertRaises(ValueError, D._mapping, graph)
            slot2[k] = old
        for unit in ("T02.04", "T01.04", "T02.05"):
            plan = D.projection(self.repo, practice=["T02.05"])
            row = next(u for u in plan["units"] if u["unitId"] == unit)
            low, high = D.CAPACITY[row["kind"]]
            for size in [low-1, high+1]:
                row["slots"][0]["minutes"] = size
                self.assertRaises(ValueError, D._mapping, plan)

    def test_local_entry(self):
        self.snapshot(True, ["T02.05"])
        for name in ("MBI-T02.05", "MBI-T02.03"):
            self.grant(name)
            self.auth.pop("enter", None)
            self.assertIsNone(self.choose()["selection"])
            self.auth["enter"] = name
            self.ctx["checkpoint"] = dict(unitId="T02.04", snapshot=PROOF, isolation=PROOF)
            self.auth["checkpoint"] = self.ctx["checkpoint"].copy()
            self.assertEqual(self.choose()["selection"]["lessonId"], name)
            self.ctx["facts"]["handoff"].clear()
            self.assertIsNone(self.choose(name)["selection"])


if __name__ == "__main__":
    unittest.main()
