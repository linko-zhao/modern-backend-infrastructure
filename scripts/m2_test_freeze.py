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

    def _resource(self, name, raw):
        _save(self.args["repo"]/"src", name, raw)
        self.args["research"]["resources"][name] = dict(origin="local v1", sha256=io.sha(raw))

    def test_nested_records(self):
        self.body.write_text(self.body.read_text()+"\n[轨迹](trace.json)\n")
        for container in ([{"runId": "a", "agentId": "b", "taskId": "c"}],
                          {"series": [1, {"nested": [{"approval": True}]}]}):
            self._resource("trace.json", io.encode(container))
            self.rejected("S3")
        self.assertFalse(_git(self.repo, "for-each-ref", "refs/m2"))

    def test_svg_references(self):
        self.body.write_text(self.body.read_text()+"\n![图](img.svg)\n")
        self.args["research"].setdefault("figures", {})["img.svg"] = "只读一次"
        for body in ('<image href="https&#58;&#47;&#47;example.com/1"/>',
                     '<image href="missing.png"/>', '<use href="#missing"/>',
                     '<g xmlns:x="http://www.w3.org/1999/xlink" x:href="//outside/img"/>',
                     '<script/>', '<animate attributeName="href"/>',
                     '<g style="fill:u&#114;l(https://outside)"/>', '<g onload="foo()"/>'):
            with self.subTest(body=body):
                self._resource("img.svg", f"<svg>{body}</svg>".encode())
                self.rejected("S3")
        self._resource("img.svg", b'<!DOCTYPE svg><svg/>')
        self.rejected("S3")
        self._resource("img.svg", b'<svg><g id="x"/><use href="#x"/></svg>')
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 3)

    def test_data_floats_and_text_fence(self):
        parent = self.parent/"enhanced"
        parent.mkdir()
        self.args = fixture(parent, enhanced=True)
        body = self.args["repo"]/"src/content.md"
        body.write_text(body.read_text()+"\n```text\n计数 = 1\n```\n")
        for raw in (b"[1e999]", b"[NaN]", b"[Infinity]", b'[{"agentId":"a"}]'):
            self._resource("data.txt", raw)
            self.rejected("S3")
        self._resource("data.txt", b"[1.5]")
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 4)

    def test_each_mermaid_needs_its_own_conclusion(self):
        draft = self.body.read_text()
        figures = self.args["research"].setdefault("figures", {})
        if "mermaid" not in figures:
            draft += "\n```mermaid\nflowchart LR\nA --> B\n```\n\n请求只读一次。\n"
            figures["mermaid"] = "请求只读一次"
        self.body.write_text(draft+"\n```mermaid\nflowchart LR\nP --> Q\n```\n\n流程止于 Q。\n")
        self.rejected("S3")
        figures["mermaid"] = ["请求只读一次", "流程止于 Q"]
        self.assertTrue(D.candidate_files(**self.args)["evidence"]["mermaid"])

    def test_retry_after_ref_publication(self):
        first = D.candidate_files(**self.args)
        ref = "refs/m2/" + first["origin"]["recordCommit"]
        state = io.tree(self.repo)
        stamps = {path: path.stat().st_mtime_ns for path in (self.repo/".git").rglob("*")}
        self.assertEqual(D.candidate_files(**self.args), first)
        self.assertEqual(state, io.tree(self.repo))
        self.assertEqual({p: p.stat().st_mtime_ns for p in stamps}, stamps)
        base = first["origin"]["baseCommit"]
        _git(self.repo, "update-ref", ref, base)
        self.rejected("S3")
        self.assertEqual(_git(self.repo, "rev-parse", ref).decode().strip(), base)

    def test_source_precedes_missing_copy(self):
        frozen = D.candidate_files(**self.args)
        changed = copy.deepcopy(self.args["research"])
        changed["citations"][0]["attachment"] = "missing.go"
        self.rejected("S3", research=changed)
        self.rejected("S3", frozen=frozen, research=changed)
        raw = b"[2]"
        (self.src/"data.txt").write_bytes(raw)
        self.args["research"]["resources"]["data.txt"]["sha256"] = io.sha(raw)
        self.rejected("S3", frozen=frozen)
        (self.src/"data.txt").unlink()
        self.args["research"]["resources"]["data.txt"]["origin"] = "revised"
        self.rejected("S2", frozen=frozen)

    def test_question_cannot_reveal_answers(self):
        draft = self.body.read_text()
        for text in ("### 答案为一", "```text\n答案为一\n```", "[数据](data.txt \"答案为一\")",
                     "### 答案**为一**", "### 答案`为一`"):
            self.body.write_text(draft.replace("## 结论", text+"\n\n## 结论"))
            with self.subTest(text=text):
                self.rejected("S3")

    def test_map_and_caption_in_same_section(self):
        draft = self.body.read_text()
        research = self.args["research"]
        copied = "```mermaid\n" + research["model"]["graph"] + "```\n\n重复图。\n"
        self.body.write_text(draft.replace("B[读取]", "B[错误]").replace("答案为一。", "答案为一。\n\n" + copied))
        research["figures"]["mermaid"] = ["请求只读一次", "重复图"]
        self.rejected("S3")
        research["figures"]["mermaid"] = "请求只读一次"
        self.body.write_text(draft.replace("请求只读一次。", "").replace("答案为一。", "答案为一。请求只读一次。"))
        self.rejected("S3")

    def test_missing_code_source_and_changed_original_copy(self):
        draft = self.body.read_text()
        for name in ("main.cxx", "main.HPP", "main.C"):
            self.body.write_text(draft+f"\n[源码]({name})\n")
            self._resource(name, b"int main() {}\n")
            self.rejected("S2")
            (self.src/name).unlink()
            del self.args["research"]["resources"][name]
        citation = self.args["research"]["citations"][0]
        citation["attachment"] = "main.go"
        self.body.write_text(draft+"\n[源码](main.go)\n")
        self._resource("main.go", citation["excerpt"].encode())
        receipt = D.candidate_files(**self.args)
        self._resource("main.go", b"package changed\n")
        self.rejected("S3")
        self.rejected("S3", frozen=receipt)

    def test_upstream_requires_baseline_provenance(self):
        citation = self.args["research"]["citations"][0]
        project = "https://github.com/other/repo"
        citation.update(repository=project, revision="v1.0.0", path="unrelated.go",
                        url=project+"/blob/v1.0.0/unrelated.go#L1-L1", original="labs/main.go")
        self.rejected("S2")
        citation["provenance"] = "upstream.json"
        record = {key: citation[key] for key in ("repository", "revision", "path", "original", "sha256")}
        _save(self.repo, "upstream.json", io.encode(record))
        self.rejected("S2")
        baseline = _commit(self.repo)
        self.assertEqual(D._mbi_citation(self.repo, baseline, citation), citation["excerpt"].encode())
        citation.update(path="other.go", url=project+"/blob/v1.0.0/other.go#L1")
        with self.assertRaisesRegex(ValueError, "wrong upstream provenance"):
            D._mbi_citation(self.repo, baseline, citation)

    def test_record_disguised_as_text(self):
        record = b'[{"runId":"a","agentId":"b","taskId":"c"}]'
        for prefix in (b"", b"\xef\xbb\xbf \n"):
            self._resource("data.txt", prefix + record)
            self.rejected("S3")
        self.assertFalse(_git(self.repo, "for-each-ref", "refs/m2"))
        for raw in (b'\xef\xbb\xbf[{"value":1.5}]', b'ordinary text', record + b'.map(x => x.runId)'):
            with self.subTest(raw=raw):
                self._resource("data.txt", raw)
                self.assertEqual(len(D.candidate_files(**self.args)["files"]), 2)

    def test_reserved_mermaid_image_name(self):
        draft = self.body.read_text()
        self._resource("mermaid", b"<svg/>")
        for name in ("mermaid", "./mermaid", "%6dermaid"):
            self.body.write_text(draft + f"\n![图]({name})\n")
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "^S3: reserved image name"):
                D.candidate_files(**self.args)
        self.assertFalse(_git(self.repo, "for-each-ref", "refs/m2"))

    def test_markdown_management_records(self):
        draft = self.body.read_text()
        record = '{"runId":"x","agentId":"y","taskId":"z","approval":true}'
        nested = '\ufeff[\n  {"record": ' + record + '}\n]'
        before = io.tree(self.repo)
        for block in (record, nested, "前文\n"+record+"\n后文", "`"+record+"`",
                      "```text\n"+nested+"\n```", "```json\n"+record+"\n```",
                      "```text\n日志\n\ufeff"+record+"\n结束\n```"):
            self.body.write_text(draft+"\n"+block+"\n")
            with self.subTest(block=block), self.assertRaisesRegex(ValueError, "^S3: management metadata"):
                D.candidate_files(**self.args)
        self.body.write_text(draft)
        self.assertEqual(before, io.tree(self.repo))
        self.body.write_text(draft+'\n说明 runId、agentId、taskId 的含义。\n'
                             '\n```text\nconst sample = {"runId":"x"};\n[{"reading":1.5}]\n```\n')
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 2)

    def test_multiline_records_between_explanations(self):
        draft = self.body.read_text()
        record = '{\n "runId":"x",\n "agentId":"y",\n "taskId":"z",\n "approval":true\n}'
        log = "日志\n"+record+"\n结束"
        before = io.tree(self.repo)
        for block in (log, "```text\n"+log+"\n```",
                      "前文\n[1.5]\n\ufeff[\n"+record+"\n]\n后文"):
            self.body.write_text(draft+"\n"+block+"\n")
            with self.subTest(block=block), self.assertRaisesRegex(ValueError, "^S3: management metadata"):
                D.candidate_files(**self.args)
        self.body.write_text(draft)
        self.assertEqual(before, io.tree(self.repo))
        example = "日志\n{\n \"reading\":1.5\n}\n结束\n[" + record + "].map(x => x.runId)"
        self.body.write_text(draft+"\n```text\n"+example+"\n```\n")
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 2)

    def test_records_across_paragraphs_and_in_inline_code(self):
        draft = self.body.read_text()
        record = '{"runId":"x","taskId":"z","approval":true}'
        multiline = '{\n "runId":"x",\n\n "taskId":"z",\n "approval":true\n}'
        before = io.tree(self.repo)
        for block in ("日志："+record+"。结束", "// 审批日志 "+record,
                      "日志 [1.5] 记录 "+multiline+" 结束", "日志\n"+multiline+"\n结束", "日志\n`"+record+"`\n结束",
                      "前文 `[1.5]`，再看 ``"+record+"``。", "日志\n**"+record+"**\n结束"):
            self.body.write_text(draft+"\n"+block+"\n")
            with self.subTest(block=block), self.assertRaisesRegex(ValueError, "^S3: management metadata"):
                D.candidate_files(**self.args)
        self.body.write_text(draft)
        self.assertEqual(before, io.tree(self.repo))
        self.body.write_text(draft+'\n说明 `runId`、`const x = '+record+';` 和 `{"reading":1.5}`。\n')
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 2)

    def test_visible_record_stream_and_log_assignment(self):
        draft = self.body.read_text()
        record = '{"runId":"x","agentId":"y","taskId":"z","approval":true}'
        before = io.tree(self.repo)
        for block in ("> "+record.replace(",", ",\n> \n> "),
                      "2026-12-31 12:00:00 INFO 审批记录="+record+"。",
                      "日志("+record+")", "`审批记录="+record+"`",
                      '> {**"runId"**:"x",\n> `"taskId"`:"z",  \n> "approval":true}',
                      "```text\nINFO 审批记录="+record+"\n```"):
            self.body.write_text(draft+"\n\n"+block+"\n")
            with self.subTest(block=block), self.assertRaisesRegex(ValueError, "^S3: management metadata"):
                D.candidate_files(**self.args)
        self.body.write_text(draft)
        self.assertEqual(before, io.tree(self.repo))
        self.body.write_text(draft+'\n示例：`const row = '+record+';`。\n')
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 2)

    def test_optional_blob_and_bound_source_version(self):
        draft = self.body.read_text()
        research = self.args["research"]
        source = research["citations"][0]
        link = ("https://github.com/linko-zhao/learning-toolkit/blob/"
                "9ee87a14b3520d634dbe05f6358d142b86d62bf069e69be00cb8f460b77d413a/docs/authoring.md#L21")
        research["optionalLinks"] = [link]
        self.body.write_text(draft + f"\n[固定版本的依据行]({link})\n")
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 2)
        wrong = source["url"].replace(source["revision"], "1"*64)
        research["optionalLinks"] = [wrong]
        self.body.write_text(draft + f"\n[源码]({wrong})\n")
        self.rejected("S2")

    def test_alt_text_uses_visible_children(self):
        draft = self.body.read_text()
        self._resource("map.svg", b"<svg><text>1</text></svg>")
        self.args["research"]["figures"]["map.svg"] = "只读一次"
        for alt in ("答案**为一**", "答案`为一`", "答案&#20026;一"):
            self.body.write_text(draft.replace("## 结论", f"![{alt}](map.svg)\n\n## 结论"))
            with self.subTest(alt=alt), self.assertRaisesRegex(ValueError, "^S3: answer separation"):
                D.candidate_files(**self.args)
        self.assertFalse(_git(self.repo, "for-each-ref", "refs/m2"))
        self.body.write_text(draft.replace("## 结论", "![状态**乙**](map.svg)\n\n## 结论"))
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 3)

    def test_multiple_records_in_text_attachment(self):
        record = b'{"runId":"A","agentId":"Y","taskId":"Z","approval":true}'
        before = io.tree(self.repo/".git")
        for raw in (record+b"\n"+record.replace(b'"A"', b'"B"'),
                    b'\xef\xbb\xbf{"reading":1.5}\r\n'+record+b"\r\n",
                    b"INFO status=ok\nINFO approval="+record+b"\nend",
                    b'\xef\xbb\xbfINFO {"events":[\n'+record+b'\n]}\n'):
            self._resource("data.txt", raw)
            with self.subTest(raw=raw), self.assertRaisesRegex(ValueError, "^S3: management metadata"):
                D.candidate_files(**self.args)
        self.assertEqual(before, io.tree(self.repo/".git"))
        for raw in (b'{"reading":1.5}\n{"reading":2.5}', b'const sample = '+record+b';'):
            self._resource("data.txt", raw)
            with self.subTest(raw=raw):
                self.assertEqual(len(D.candidate_files(**self.args)["files"]), 2)

    def test_svg_answer_is_checked_at_each_use(self):
        draft = self.body.read_text()
        image = "![请求示意](map.svg)\n\n"
        self.body.write_text(draft.replace("请求只读一次。", image+"请求只读一次。"))
        figures = self.args["research"]["figures"]
        figures["map.svg"] = "只读一次"
        before = io.tree(self.repo/".git")
        for content in ('<text x="5" y="15">答案为一</text>', '<text>答<tspan>案为</tspan>一</text>',
                        '<title>答案为一</title>', '<desc>答案&#20026;一</desc>',
                        '<g aria-label="答案为一"/>'):
            self._resource("map.svg", f'<svg xmlns="http://www.w3.org/2000/svg">{content}</svg>'.encode())
            with self.subTest(content=content), self.assertRaisesRegex(ValueError, "^S3: answer separation"):
                D.candidate_files(**self.args)
        self.assertEqual(before, io.tree(self.repo/".git"))
        self.body.write_text(draft.replace("答案为一。", image+"答案为一。"))
        figures["map.svg"] = "答案为一"
        self.assertEqual(len(D.candidate_files(**self.args)["files"]), 3)

    def test_svg_decoded_records(self):
        self.body.write_text(self.body.read_text()+"\n![图](map.svg)\n")
        self.args["research"]["figures"]["map.svg"] = "只读一次"
        self._resource("map.svg", b'<svg><text>{&quot;run<tspan>Id</tspan>&quot;:1}</text></svg>')
        with self.assertRaisesRegex(ValueError, "^S3: management metadata"):
            D.candidate_files(**self.args)
        self.assertFalse(_git(self.repo, "for-each-ref", "refs/m2"))

    def test_svg_only_in_enhancement_still_validated(self):
        parent = self.parent/"enhanced"
        parent.mkdir()
        self.args = fixture(parent, enhanced=True)
        config = self.args["research"]["enhancement"]["config"]
        config["workbench"][0]["style"] = "extra.svg"
        _save(self.args["repo"]/"src", "render.json", io.encode(config))
        self._resource("extra.svg", b'<svg><image href="missing.png"/></svg>')
        with self.assertRaisesRegex(ValueError, "^S3: SVG reference"):
            D.candidate_files(**self.args)
