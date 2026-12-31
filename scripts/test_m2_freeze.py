"""Synthetic five-root Git fixture. Only the historical comparison reads project objects."""
import copy
from pathlib import Path
import tempfile
import unittest

import course_domain as D
import toolkit_evidence_domain as historical
import toolkit_evidence_inputs as io
from course_freeze import _git


def _save(repo, name, data):
    path = repo / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def _commit(repo):
    _git(repo, "add", ".")
    _git(repo, "-c", "user.name=Fixture", "-c", "user.email=test@invalid",
         "commit", "-m", "synthetic [skip ci]")
    return _git(repo, "rev-parse", "HEAD").decode().strip()


def fixture(parent, *, lesson="B", resource="src", enhanced=False):
    roots = {k: str(parent/k) for k in ("main", "git", "temp", "out", "log")}
    for path in roots.values():
        Path(path).mkdir()
    main, repo = parent/"main", parent/"git"
    _git(main, "init", "-q", "--object-format=sha256")
    name, raw = "labs/main.go", b"package fixture\n"
    _save(main, name, raw)
    base = _commit(main)
    _git(main, "clone", "--no-local", "-q", str(main), str(repo))
    auth = dict(contract="m2.v1", roots=roots, lessons=[lesson], baseline=base,
                main=base, resources={lesson: resource}, mappingDigest=io.digest("g1"),
                target="domain" if enhanced else "plain", mode="single", builder="toolkit",
                render="render.json" if enhanced else None)
    sel = dict(contract="m2.v1", lessonId=lesson, courseId="C", version="1", main=base,
               baseline=base, sourceSha=base, resourceRoot=resource, graphVersion="g1",
               mappingDigest=auth["mappingDigest"], authorizationDigest=io.digest(auth))
    current = dict(selection=copy.deepcopy(sel), qualifications=dict(content=dict(ok=True)))
    teaching = dict(goal="学会计数", conditions="输入甲", steps="先读", state="状态乙",
                    result="反馈成功", conclusion="只读一次", answer="答案为一", limits="仅限样例")
    graph = "flowchart LR\n A[请求] --> B[读取]\n"
    draft = f"""# 如何计数
学会计数。仅限样例。

## 推演任务
L1 推演，输入甲，预测一次。先读[数据](data.txt)，计数一，状态乙，反馈成功。

```mermaid
{graph}```

请求只读一次。

## 结论
答案为一。

## 讲义
输入甲只读一次，状态乙，反馈成功。仅限样例。
"""
    assets = {"data.txt": b"[1]\n"}
    citation = dict(id="API", repository=D.REPOSITORY, revision=base, path=name, start=1, end=1,
                    url=f"{D.REPOSITORY}/blob/{base}/{name}#L1-L1", sha256=io.sha(raw),
                    excerpt=raw.decode())
    research = dict(lessonId=lesson, main=base, baseline=base, citations=[citation],
                    sections=dict(handout="讲义", question="推演任务", answers="结论"),
                    figures={"mermaid": "请求只读一次"}, teaching=teaching,
                    model=dict(level="L1", prediction="预测一次", systemMap="mermaid", graph=graph))
    if enhanced:
        assets["work.js"] = b"function mount(container, data) { container.textContent=data[0] }"
        config = dict(workbench=[dict(resource="data.txt", script="work.js")],
                      collapse=[dict(section=["结论"])])
        research["enhancement"] = dict(config=config, purpose="演示读数", basis="设计 v1")
        _save(repo/resource, "render.json", io.encode(config))
    research["resources"] = {k: dict(origin="fixture v1", sha256=io.sha(v)) for k, v in assets.items()}
    _save(repo/resource, "content.md", draft.encode())
    for path, raw in assets.items():
        _save(repo/resource, path, raw)
    return dict(repo=repo, lesson=lesson, authorization=auth, selection=sel,
                current=current, research=research)


class Freeze(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.parent = Path(temp.name)
        self.args = fixture(self.parent)
        self.repo = self.args["repo"]
        self.src = self.repo / "src"
        self.body = self.src / "content.md"

    def test_archive_and_reconcile(self):
        before = io.local(self.parent/"main", [])
        receipt = D.candidate_files(**self.args)
        origin = receipt["origin"]
        files = io.extract(self.repo, origin["archiveCommit"], "src")
        self.assertEqual(files, io.inventory(self.src))
        self.assertEqual(receipt["files"], files)
        self.assertEqual(len(files), 2)
        for oid in ("baseCommit", "archiveCommit", "recordCommit"):
            self.assertRegex(origin[oid], "^[0-9a-f]{64}$")
        manifest = io._manifest(self.repo, origin)
        self.assertEqual(manifest, _git(self.repo, "cat-file", "blob", receipt["manifestBlob"]))
        self.assertEqual(io.decode(manifest)["files"], files)
        self.assertEqual(origin["candidateId"], io.digest(dict(schema="candidate.v1", files=files)))
        self.assertEqual(before, io.local(self.parent/"main", []))
        state = io.tree(self.repo)
        self.assertEqual(D.candidate_files(**self.args, frozen=receipt), receipt)
        self.assertEqual(state, io.tree(self.repo))
        for key in ("manifestBlob", "inputDigest"):
            with self.assertRaisesRegex(ValueError, "S3"):
                D.candidate_files(**self.args, frozen={**receipt, key: "0"*len(receipt[key])})

    def test_historical(self):
        repo = Path(__file__).resolve().parents[1]
        origin, files, _ = historical.archive(repo, None)
        self.assertEqual(origin["candidateId"], historical.CANDIDATE)
        self.assertEqual(io.digest(dict(schema="candidate.v1", files=files)),
                         "1b7f1acb6c127256c0580da58388002a98a97225d60d29bedda4a5ac3ddf4da3")

    def rejected(self, stage, **extra):
        with self.assertRaisesRegex(ValueError, "^" + stage):
            D.candidate_files(**{**self.args, **extra})

    def test_authorization_and_fixed_selection(self):
        for key, value in (("lessonId", "01B"), ("resourceRoot", "content/01A"),
                           ("graphVersion", "g2"), ("authorizationDigest", "0"*64)):
            self.rejected("S1", selection={**self.args["selection"], key: value})
        self.rejected("S1", lesson="next")
        current = copy.deepcopy(self.args["current"])
        current["qualifications"]["content"]["ok"] = False
        self.rejected("S1", current=current)
        self.rejected("S1", repo=self.parent/"main")
        (self.parent/"temp").rmdir()
        (self.parent/"temp").symlink_to(self.repo)
        self.rejected("S1")
        self.assertFalse(_git(self.repo, "for-each-ref", "refs/m2"))

    def test_native_old_number_and_unselected_configuration(self):
        folder = self.parent/"other"
        folder.mkdir()
        legacy_id = fixture(folder, lesson="01B", resource="native/01b")
        result = D.candidate_files(**legacy_id)
        self.assertEqual(result["origin"]["lessonId"], "01B")
        self.rejected("S1", selection=legacy_id["selection"])
        _save(self.src, "render.json", b"{}")
        self.rejected("S3")

    def test_01a_original_bytes_and_citation_window(self):
        repo = Path(__file__).resolve().parents[1]
        record = io.decode(io.read(repo/"docs/acceptance/01A/v030/run.json"))["candidates"][-1]
        self.assertEqual(record["candidateId"], io.digest({k: record[k] for k in
                         ("lessonId", "sourceCommit", "files")}))
        self.assertEqual(D.candidate_files(repo, "01A"), [f["path"] for f in record["files"]])
        for item in record["files"]:
            raw = historical.blob(repo, record["sourceCommit"], item["path"])
            self.assertEqual(io.sha(raw), item["sha256"])
        source = io.decode(io.read(repo/"content/01A/sources.json"))["sources"][0]
        self.assertEqual(source["id"], "SYS")
        old = historical.blob(repo, source["revision"], source["path"])
        current = io.read(repo/source["path"])
        self.assertEqual(io.sha(old), "6703a3f20af5d86803b61df8b4395367d5241c9f600a13971c6b68fd5b3fbcc2")
        self.assertEqual(io.sha(current), "24d2819ab79baace9059c581d6528e4f5df911b25bf68394e555fa626b9351b3")
        self.assertEqual(old.splitlines(True)[33:62], current.splitlines(True)[33:62])
        self.assertEqual(D._local_source(repo, source), source["path"])
        main = _git(repo, "rev-parse", "HEAD").decode().strip()
        c = dict(source, start=34, end=62, excerpt=b"".join(old.splitlines(True)[33:62]).decode())
        self.assertEqual(D._mbi_citation(repo, main, c), old)
        with self.assertRaisesRegex(ValueError, "wrong source URL"):
            D._mbi_citation(repo, main, dict(c, revision=main))
        _save(self.repo, source["path"], current)
        with self.assertRaisesRegex(ValueError, "pinned bytes"):
            D._local_source(self.repo, source)

    def test_wrong_version_and_changed_citation(self):
        research = self.args["research"]
        for key, value in (("revision", "1"*64), ("start", 0), ("end", 2), ("excerpt", "bogus"),
                           ("url", "https://example.org"), ("sha256", "0"*64)):
            self.rejected("S2", research={**research, "citations": [{**research["citations"][0], key: value}]})
        source = research["citations"][0]
        _save(self.repo, source["path"], b"changed\n")
        self.rejected("S2")
        with self.assertRaisesRegex(ValueError, "changed citation"):
            D._local_source(self.repo, source)

    def test_separate_question_answer_handout_and_graph(self):
        draft = self.body.read_text()
        for old, new in (("## 讲义", "## 结论"), ("## 讲义", "### 讲义"),
                         ("预测一次", "答案为一"), ("反馈成功", "反馈未知"),
                         ("B[读取]", "B[改写]")):
            self.body.write_text(draft.replace(old, new, 1))
            with self.subTest(old=old, new=new):
                self.rejected("S3")
        self.body.write_text(draft)
        self.args["research"]["model"]["level"] = "L2"
        self.rejected("S2")

    def test_content_contract(self):
        draft = self.body.read_text()
        for old, new in (("# 如何", "## 如何"), ("## 推演", "# 推演"), ("## 推演", "### 推演"),
                         ("学会计数。仅限样例。", ""), ("答案为一", "点击查看"),
                         ("data.txt", "../data.txt"), ("data.txt", "https://example.com/data"),
                         ("[数据]", ""), ("[数据]", "![ ]"), ("[数据]", "![图]"),
                         ("[数据](data.txt)", "<script src='//example.com'></script>[数据](data.txt)")):
            self.body.write_text(draft.replace(old, new))
            with self.subTest(old=old, new=new):
                self.rejected("S3")
        self.body.write_bytes(b"\xff")
        self.rejected("S3")

    def test_linked_record_hidden_file_missing_and_alias(self):
        self.body.write_text(self.body.read_text() + "\n[记录](run.json)")
        _save(self.src, "run.json", b"{}")
        self.args["research"]["resources"]["run.json"] = dict(origin="log", sha256=io.sha(b"{}"))
        self.rejected("S3")
        self.body.write_text(self.body.read_text().split("[记录]")[0])
        (self.src/"run.json").unlink()
        del self.args["research"]["resources"]["run.json"]
        path = self.src/"data.txt"
        path.rename(self.src/".hidden")
        self.rejected("S3")
        path.symlink_to(".hidden")
        self.rejected("S3")
        path.unlink()
        path.write_bytes(b"[1]\n")
        self.rejected("S3")
        (self.src/".hidden").unlink()
        path.write_bytes(b"[2]\n")
        self.rejected("S3")

    def test_optional_link_and_restart(self):
        url = "https://example.com/check"
        self.args["research"]["optionalLinks"] = [url]
        self.body.write_text(self.body.read_text() + f"\n[可选查证]({url})")
        receipt = D.candidate_files(**self.args)
        self.assertEqual(len(receipt["files"]), 2)
        for key in ("archiveCommit", "recordCommit", "baseCommit"):
            changed = copy.deepcopy(receipt)
            changed["origin"][key] = "1"*64
            self.rejected("S3", frozen=changed)
        self.body.write_text(self.body.read_text().replace("[可选", "![可选"))
        self.rejected("S3", frozen=receipt)

    def test_enhancement_and_static_copy(self):
        parent = self.parent/"other"
        parent.mkdir()
        self.args = fixture(parent, enhanced=True)
        root = self.args["repo"]/"src"
        self.assertEqual((root/"content.md").read_bytes(), self.body.read_bytes())
        receipt = D.candidate_files(**self.args)
        self.assertEqual(len(receipt["files"]), 4)
        config = root/"render.json"
        raw = config.read_bytes()
        config.write_bytes(raw+b"\n")
        self.rejected("S3", frozen=receipt)
        config.write_bytes(raw)
        script = root/"work.js"
        script.write_bytes(script.read_bytes()+b"\nfetch('/data')")
        self.rejected("S3")
        design = self.args["research"]["enhancement"]["config"]
        design["workbench"][0]["resource"] = "other.json"
        config.write_bytes(io.encode(design))
        self.rejected("S3")

    def test_single_file_optional_source_and_figure(self):
        research = self.args["research"]
        (self.src/"data.txt").unlink()
        research["resources"].clear()
        plain = self.body.read_text().replace("[数据](data.txt)", "数据")
        self.body.write_text(plain)
        receipt = D.candidate_files(**self.args)
        self.assertEqual(len(receipt["files"]), 1)
        c = research["citations"][0]
        c["attachment"] = "snippet.go"
        url = f'{historical.REPOSITORY}/blob/{c["revision"]}/{c["path"]}#L1-L1'
        self.body.write_text(plain + f'\n[源码](snippet.go "{url}")\n\n![读到状态乙](fig.svg)\n')
        assets = {"snippet.go": c["excerpt"].encode(), "fig.svg": b'<svg><text>1</text></svg>'}
        for name, raw in assets.items():
            _save(self.src, name, raw)
            research["resources"][name] = dict(origin="v1", sha256=io.sha(raw))
        research["figures"]["fig.svg"] = "只读一次"
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 3)
        self.body.write_text(self.body.read_text().replace("#L1-L1", "#L1-L9"))
        self.rejected("S2")

    def test_recovery_priority_and_git_alias(self):
        receipt = D.candidate_files(**self.args)
        (self.src/"data.txt").unlink()
        research = copy.deepcopy(self.args["research"])
        research["citations"][0]["end"] = 2
        self.rejected("S2", frozen=receipt, research=research)
        self.rejected("S3", frozen=receipt)
        _save(self.repo, ".git/objects/info/alternates", b"/unapproved\n")
        self.rejected("S1", frozen=receipt, research=research)
