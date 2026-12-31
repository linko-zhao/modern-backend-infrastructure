"""MBI input boundaries, checks and offline preview commands for scripts/course.py."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

PROJECT = "modern-backend-infrastructure"
REPOSITORY = f"https://github.com/linko-zhao/{PROJECT}"
LESSONS = tuple(f"{week:02}{part}" for week in range(1, 33) for part in "ABC")
STATUS = {"Draft": "draft", "Reviewed": "reviewed", "Content Ready": "content-ready"}
LOCK = "vendor/lds/vendor-lock.json"
ZIP = "vendor/lds/learning-design-system-0.3.0.zip"
# The preview uses render.mjs for escaping and the order topology. Other V2
# components and regression fixtures are read-only, even under templates/lesson.
PAGE_FIX_INPUTS = frozenset({
    "scripts/build-lesson.mjs",
    "templates/lesson/components/build-markdown.mjs",
    "templates/lesson/components/markdown.mjs",
    "templates/lesson/components/markdown-domain.mjs",
    "templates/lesson/components/render.mjs",
    "templates/lesson/scripts/markdown-fragments.js",
    "templates/lesson/scripts/markdown-workbench.js",
})


def _require(ok, message):
    if not ok:
        raise ValueError(message)


def _pairs(pairs):
    result = dict(pairs)
    _require(len(result) == len(pairs), "duplicate JSON key")
    return result


def _number(token):
    result = float(token)
    _require(math.isfinite(result), "non-finite JSON number")
    return result


def _decode(text):
    return json.loads(text, object_pairs_hook=_pairs, parse_float=_number, parse_constant=_number)


def _path(name):
    _require(isinstance(name, str) and not re.search(r"[\\:\x00-\x1f\x7f]", name)
             and not {"", ".", "..", ".git"}.intersection(name.split("/")),
             f"unsafe repository path: {name}")
    return name


def _file(repo, name):
    path = repo / _path(name)
    _require(path.is_file() and path.resolve() == path and not path.is_symlink(),
             f"missing or aliased input: {name}")
    return path


def _read(repo, name):
    return _file(repo, name).read_text(encoding="utf-8")


def _json(repo, name):
    value = _decode(_read(repo, name))
    _require(isinstance(value, dict), f"{name}: object required")
    return value


def _rows(value, label):
    _require(isinstance(value, list) and value and all(isinstance(v, dict) for v in value),
             f"{label}: expected list of objects")
    return value


def _unique(rows, field):
    values = [entry.get(field) for entry in rows]
    _require(all(isinstance(v, str) and v.strip() for v in values)
             and len(set(values)) == len(rows), f"missing or duplicate {field}")
    return set(values)


def _directory(lesson):
    _require(lesson in LESSONS, f"invalid MBI lesson: {lesson}")
    return f"content/{lesson}"


def status_bytes(raw: bytes, state="Content Ready") -> bytes:
    """Project an approved state onto the *original* bytes, preserving even CRLF.

    The engine decides whether the transition is authorised. Decode each top-level
    value in one step so strings, escaped keys and nested status keys cannot match.
    """
    text = raw.decode("utf-8")
    obj = _decode(text)
    _require(isinstance(obj, dict) and obj.get("status") in STATUS.values()
             and state in STATUS, "invalid Source v1 status")
    decoder = json.JSONDecoder()
    index = text.index("{") + 1
    separator = re.compile(r"[\s,:]*")
    for _ in obj:
        key, index = decoder.raw_decode(text, separator.match(text, index).end())
        start = separator.match(text, index).end()
        _, end = decoder.raw_decode(text, start)
        if key == "status":
            if STATUS[state] == obj[key]:
                return raw
            return (text[:start] + json.dumps(STATUS[state]) + text[end:]).encode("utf-8")
        index = end
    raise ValueError("missing Source v1 status")


def _knowledge(repo):
    rows = re.findall(r"^\| (K\d\d) \|", _read(repo, "knowledge-map.md"), re.M)
    _require(rows and len(rows) == len(set(rows)), "invalid knowledge-map.md")
    return set(rows)


def select(repo, lesson, authorization):
    """S1 routing only. Prior approvals and actual handoff evidence need preflight."""
    baseline = authorization.get("baseline")
    denied = dict(lessonId=None, source=None, eligible=False, baseline=baseline, prerequisites=[])
    try:
        _require(authorization["target"] in ("content", "preview"), "Markdown preview only")
        _require(set(authorization["lessons"]) <= set(LESSONS), "invalid authorization lesson")
        _require(isinstance(baseline, str) and re.fullmatch(r"[0-9a-f]{40}(?:[0-9a-f]{24})?", baseline)
                 and subprocess.run(["git", "rev-parse", "--verify", baseline + "^{commit}"],
                                    cwd=repo, capture_output=True, text=True).stdout.strip() == baseline,
                 "unknown engineering baseline")
        _knowledge(repo)
        _require(_read(repo, "curriculum-spec.md").strip(), "empty curriculum")
        weeks = re.findall(r"^\| W(\d\d) ·", _read(repo, "curriculum-roadmap.md"), re.M)
        _require(weeks == [code[:2] for code in LESSONS[::3]], "course roadmap mismatch")
        index = _read(repo, "index.html")

        def script(name):
            data = re.findall(r'<script type="application/json" id="' + name + r'">(.*?)</script>', index, re.S)
            _require(len(data) == 1, f"missing or duplicate {name}")
            return _decode(data[0])

        catalog, published = script("course-catalog"), script("published-lessons")
        _require([w["week"] for s in catalog for w in s["weeks"]] == weeks
                 and isinstance(published, dict) and published.keys() <= set(LESSONS),
                 "invalid release catalog")
        progress = _read(repo, "content/STATUS.md")
        rows = re.findall(r"^\| (\d\d[ABC]) \|([^\n]+)", progress, re.M)
        _require(len(dict(rows)) == len(rows), "duplicate progress record")
        status = dict(rows)

        def complete(code, target):
            if code in published:
                path = f"lessons/week-{code[:2]}/{code.lower()}.html"
                _require(published[code]["path"] == path and 'data-legacy-archive=' not in _read(repo, path),
                         f"{code}: invalid publication")
                return True
            if code not in status:
                return False
            row = status[code].split("|")
            if "Content Ready" not in row[0]:
                return False
            candidate_files(repo, code)
            meta = _json(repo, f"content/{code}/lesson-source.json")
            _require(meta["status"] == "content-ready", f"{code}: conflicting source and progress")
            return target == "content" or bool(re.search(r"\bVerified\b", row[1]))

        for i, code in enumerate(LESSONS):
            if code not in authorization["lessons"] or lesson not in ("next", code):
                continue
            if code in published or (lesson == "next" and complete(code, authorization["target"])):
                continue
            for previous in LESSONS[:i]:
                _require(complete(previous, "content"), f"{code}: missing handoff {previous}")
            return dict(lessonId=code, eligible=True, source=f"content/{code}/content.md",
                        baseline=baseline, prerequisites=list(LESSONS[:i]),
                        reason="S1–S3 required, historical approvals do not transfer")
        raise ValueError("no eligible unfinished lesson within authorization")
    except (KeyError, TypeError, IndexError, OSError, ValueError) as exc:
        return dict(denied, reason=str(exc))


def _local_source(repo, source):
    """The pinned revision may differ from HEAD outside the cited window."""
    name, rev = source["path"], source["revision"]
    _require(name.startswith("labs/") or name in ("curriculum-spec.md", "knowledge-map.md",
             "curriculum-roadmap.md", "research-sources.md"), f"unexpected local source: {name}")
    current = _file(repo, name).read_bytes()
    _require(re.fullmatch(r"[0-9a-f]{40}(?:[0-9a-f]{24})?", rev), f"unpinned local source: {name}")
    # Use the environment option also on Git versions without --no-lazy-fetch.
    from toolkit_evidence_inputs import _git
    original = _git(repo, "cat-file", "blob", f"{rev}:{name}")
    pinned = original.stdout if original.returncode == 0 else current
    if original.returncode or "sha256" in source:
        _require(source.get("sha256") == hashlib.sha256(pinned).hexdigest(),
                 f"cannot verify pinned bytes: {name}")
    if pinned != current:
        lines = re.search(r"#L(\d+)(?:-L(\d+))?$", source["url"])
        _require(lines, f"changed local source: {name}")
        start, end = int(lines[1]) - 1, int(lines[2] or lines[1])
        _require(0 <= start < end <= len(pinned.splitlines())
                 and pinned.splitlines()[start:end] == current.splitlines()[start:end],
                 f"changed citation: {name}")
    return name


def _mbi_citation(repo, main, source):
    """Local Git, or an upstream original separately pinned in the course baseline."""
    import toolkit_evidence_inputs as io

    project, rev, name = source["repository"], source["revision"], _path(source["path"])
    start, end = source["start"], source["end"]
    _require(type(start) == type(end) == int and 1 <= start <= end, "source window")
    url = f"{project}/blob/{rev}/{name}#L{start}"
    _require(source["url"] == url + f"-L{end}" or start == end and source["url"] == url,
             "wrong source URL")
    if project == REPOSITORY:
        _require(re.fullmatch("[a-f0-9]{64}", rev), "MBI needs full SHA-256 commit")
        _require(io.git(repo, "cat-file", "-t", rev) == b"commit\n", "missing source commit")
        original = io.git(repo, "cat-file", "blob", rev + ":" + name)
        current = io.git(repo, "cat-file", "blob", main + ":" + name)
        _require(current == io.read(repo/name), "uncommitted source change")
    else:
        _require(re.fullmatch(r"https://github.com/[\w.-]+/[\w.-]+", project)
                 and re.fullmatch(r"[a-f0-9]{40}(?:[a-f0-9]{24})?|v?\d+\.\d+\.\d+[-.\w]*", rev),
                 "unversioned upstream")
        # A matching local byte string alone cannot establish upstream provenance.
        pin = _path(source["original"])
        record = _path(source["provenance"])
        raw = io.git(repo, "cat-file", "blob", main + ":" + record)
        _require(raw == io.read(repo/record) and io.decode(raw) ==
                 {key: source[key] for key in ("repository", "revision", "path", "original", "sha256")},
                 "wrong upstream provenance")
        original = current = io.git(repo, "cat-file", "blob", main + ":" + pin)
        _require(current == io.read(repo/pin), "upstream copy changed")
    lines = original.splitlines(keepends=True)
    _require(io.sha(original) == source["sha256"] and end <= len(lines)
             and lines[start-1:end] == current.splitlines(keepends=True)[start-1:end]
             and source["excerpt"].encode() == b"".join(lines[start-1:end]), "wrong source bytes")
    return original


def _mbi_sources(repo, selection, research, *, doc=None, data=None):
    import toolkit_evidence_inputs as io

    main = selection["main"]
    _require(research["main"] == main and research["lessonId"] == selection["lessonId"]
             and research["baseline"] == selection["baseline"], "wrong research version")
    citations = _rows(research["citations"], "citations")
    _unique(citations, "id")
    for citation in citations:
        _mbi_citation(repo, main, citation)
    model = research["model"]
    _require(model["level"] in ("L1", "L2", "L3"), "unknown evidence level")
    if model["level"] != "L1":
        observation = _path(model["observation"])
        raw = io.read(repo/observation)
        _require(raw and io.git(repo, "cat-file", "blob", main + ":" + observation) == raw
                 and io.sha(raw) == model["sha256"],
                 "unverified observation")
    if doc is None:
        return dict(repository=REPOSITORY, main=main, citations=citations, model=model,
                    sections=research["sections"])

    _require(all(block in [c["excerpt"] for c in citations] for block in doc["code"]),
             "unverified code")
    # Optional reading can point to unrelated blobs. A claimed original must match its pin.
    for path, url in doc["titles"]:
        bound = [c for c in citations if c.get("attachment") == path]
        if bound or "/blob/" in url:
            _require(any(url == c["url"] for c in bound), "wrong citation link")
    for url in doc["urls"]:
        bound = [c for c in citations if url.startswith(c["repository"] + "/blob/")
                 and url.split("#")[0].split("?")[0].endswith("/" + c["path"])]
        _require(not bound or any(url == c["url"] for c in bound), "wrong citation link")
    source_types = set("go c cpp cxx cc h hh hpp hxx ipp tpp sql py rs java kt proto sh rb ts cs".split())
    for path in data:
        if Path(path).suffix.lower()[1:] in source_types:
            _require(any(c.get("attachment") == path for c in citations), "unbound original")


def _mbi_static(doc, research):
    for citation in research["citations"]:
        if "attachment" in citation:
            copy = research["resources"][citation["attachment"]]
            _require(copy["sha256"] == citation["sha256"], "wrong original attachment")
    model = research["model"]
    sections = research["sections"]
    roles = ("question", "answers", "handout")
    _require(len({sections[k] for k in roles}) == 3, "overlapping teaching sections")
    parts = {}
    for role in roles:
        title = sections[role]
        _require(doc["headings"].count((title,)) == 1, "ambiguous " + role)
        parts[role] = "\n".join(t for h, t in doc["paragraphs"] if h and h[0] == title)
        _require(parts[role].strip(), "empty " + role)
    teaching = research["teaching"]
    _require(doc["headings"].index((sections["question"],)) <
             doc["headings"].index((sections["answers"],))
             and teaching["answer"] in parts["answers"]
             and not any(teaching["answer"] in text for section, text in doc["shown"]
                         if section and section[0] == sections["question"]), "answer separation")
    _require(all(teaching[k] in parts["handout"] for k in ("conclusion", "limits")),
             "incomplete handout")
    question = parts["question"]
    _require(all(teaching[k] in question for k in ("steps", "conditions", "state", "result"))
             and model["prediction"].strip() and model["prediction"] in question
             and question.index(model["prediction"]) < question.index(teaching["result"])
             and model["level"] in question, "missing static replay")
    # Bind the actual graph to its visible occurrence, never to a different answer copy.
    figures = research["figures"]
    captions = figures.get("mermaid", [])
    if isinstance(captions, str):
        captions = [captions]
    ends = doc["diagram_starts"][1:] + [len(doc["paragraphs"])]
    diagrams = iter(zip(doc["diagrams"], captions, doc["diagram_starts"], ends))
    found = False
    for name, section in doc["maps"]:
        matches = name == model["systemMap"]
        paragraphs = doc["paragraphs"]
        if name == "mermaid":
            graph, caption, start, end = next(diagrams)
            paragraphs = paragraphs[start:end]
            matches = matches and graph.strip() and graph == model["graph"]
        else:
            caption = figures[name]
            matches = matches and name.lower().endswith(".svg")
        _require(any(h == section and caption in t for h, t in paragraphs), "figure outside explanation")
        if matches and section and section[0] not in (sections["answers"], sections["handout"]):
            found = True
    _require(found, "missing visible system map source")


def candidate_files(repo, lesson, *, selection=None, current=None, authorization=None,
                    research=None, frozen=None):
    if any(v is not None for v in (selection, current, authorization, research, frozen)):
        from course_freeze import freeze
        if (not isinstance(selection, dict) or not isinstance(authorization, dict)
                or not re.fullmatch("[0-9a-f]{64}", str(selection.get("main")))
                or not selection.get("baseline") or selection["baseline"] != authorization.get("baseline")
                or selection.get("sourceSha") != selection["baseline"]):
            raise ValueError("S1: invalid MBI selection")
        return freeze(repo, lesson, selection=selection, current=current, authorization=authorization,
                      research=research, frozen=frozen, domain=_mbi_sources, static=_mbi_static)
    folder = _directory(lesson)
    meta = _json(repo, f"{folder}/lesson-source.json")
    expected = dict(schema_version="1.0", project=PROJECT, id=lesson, type=lesson[-1],
                    body="content.md", sources="sources.json")
    _require(all(meta.get(k) == v for k, v in expected.items()) and meta.get("status") in STATUS.values()
             and isinstance(meta.get("title"), str) and meta["title"].strip(),
             f"{lesson}: invalid Source v1 identity")
    for field in ("objectives", "prerequisites", "acceptance"):
        values = meta.get(field)
        _require(isinstance(values, list) and (values or field == "prerequisites")
                 and all(isinstance(v, str) and v.strip() for v in values), f"invalid {field}")
    sections = _rows(meta.get("sections"), "sections")
    section_ids = _unique(sections, "id")
    _require(set(meta["acceptance"]) <= section_ids and any(
        section["id"] in meta["acceptance"] and section.get("kind") == "acceptance"
        for section in sections), "missing acceptance section")
    for name in ("content.md", "review.md"):
        _require(_read(repo, f"{folder}/{name}").strip(), f"empty {name}")
    ext = meta.get("extensions")
    mbi = ext.get("mbi") if isinstance(ext, dict) else None
    _require(isinstance(mbi, dict) and set(mbi) == {"knowledge_nodes", "evidence_levels"},
             "invalid MBI extension")
    for field, allowed in [("knowledge_nodes", _knowledge(repo)), ("evidence_levels", {"L1", "L2", "L3"})]:
        values = mbi[field]
        _require(isinstance(values, list) and values and all(isinstance(v, str) and v in allowed for v in values)
                 and len(set(values)) == len(values), f"invalid {field}")
    files = {f"{folder}/{name}" for name in ("content.md", "lesson-source.json", "render.json", "sources.json")}
    manifest = _json(repo, f"{folder}/render.json")
    bindings = _rows(manifest.get("bindings"), "bindings")
    _unique(bindings, "target")
    kinds = [b.get("kind") for b in bindings]
    _require(manifest.get("contract") == "1.0" and "answers" in kinds and "handout" in kinds,
             "missing answers or handout binding")
    index = _json(repo, f"{folder}/sources.json")
    _require(index.get("schema_version") == "1.0", "invalid sources schema")
    sources = _rows(index.get("sources"), "sources")
    ids = _unique(sources, "id")
    for source in sources:
        for key in ("title", "url", "repository", "revision", "path", "retrieved_at", "verification"):
            _require(isinstance(source.get(key), str) and source[key].strip(), f"missing source {key}")
        _path(source["path"])
        if source["repository"].rstrip("/") == REPOSITORY or source["url"].startswith(REPOSITORY + "/"):
            files.add(_local_source(repo, source))
    resources = _rows(meta.get("resources"), "resources")
    _require("order-topology" in _unique(resources, "id"), "missing order topology")
    _unique(resources, "path")
    for resource in resources:
        path = _path(resource["path"])
        _require(path.startswith((folder + "/", "labs/")) and path != f"{folder}/review.md",
                 f"resource outside teaching scope: {path}")
        refs = resource.get("source_ids")
        _require(isinstance(refs, list) and all(isinstance(v, str) and v in ids for v in refs),
                 f"unknown source for {path}")
        if path.endswith(".json"):
            _decode(_read(repo, path))
        files.add(path)
    for path in files:
        _file(repo, path)
    return sorted(files)


def protected_paths(repo):
    return ["index.html", "lessons", "archive", ".github/workflows", "labs", "previews",
            "learning.yaml", ".learning-toolkit", "learning-toolkit.lock.json", "toolkit"]


def _build_files(repo):
    names = {"scripts/course_domain.py", "scripts/validate-lesson.py",
             "scripts/vendor/verify-vendor.mjs", "scripts/test-template.mjs", "scripts/test-markdown.mjs",
             "scripts/test-release-index.py", "scripts/verify-design-tokens.cjs", "package.json",
             "package-lock.json", LOCK, ZIP, "design.md"} | PAGE_FIX_INPUTS
    for folder in ("templates/lesson", "samples/markdown-contract", "samples/v2/template-demo"):
        for path in (repo / folder).rglob("*"):
            if not path.is_dir() or path.is_symlink():
                names.add(path.relative_to(repo).as_posix())
    for name in names:
        _file(repo, name)
    return names


def build_inputs(repo, lesson):
    folder = _directory(lesson)
    names = _build_files(repo)
    for path in ("review.md", "lesson-source.json"):
        name = f"{folder}/{path}"
        _require(_read(repo, name).strip(), f"empty {name}")
        names.add(name)
    return sorted(names)


def page_fix_inputs(repo, lesson):
    """Only Markdown preview sources are eligible for page remediation."""
    return [name for name in build_inputs(repo, lesson) if name in PAGE_FIX_INPUTS]


def _regress(repo):
    # The legacy template test writes then removes lessons/week-02/02b.html.
    # Give it disposable release fixtures, never the actual lessons tree.
    with tempfile.TemporaryDirectory(prefix="mbi-regression-") as directory:
        work = Path(directory)
        names = _build_files(repo) | {"index.html", "README.md", "samples/v2/week-02/02a.html"}
        for folder in ("archive", "lessons"):
            names.update(path.relative_to(repo).as_posix() for path in (repo / folder).rglob("*")
                         if not path.is_dir() or path.is_symlink())
        for name in names:
            target = work / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(_file(repo, name), target)
        shutil.copytree(repo / "node_modules", work / "node_modules", symlinks=True)
        return subprocess.run(["npm", "test"], cwd=work).returncode


def build_commands(repo, lesson, out):
    folder = _directory(lesson)
    _require(_json(repo, f"{folder}/lesson-source.json").get("status") == "content-ready",
             "synchronize approved Source v1 status before building")
    _require(out.resolve() == out and not out.is_relative_to(repo), "expected isolated output directory")
    first, second = [str(out / name) for name in ("preview.html", "repeat.html")]
    build = ["node", "scripts/build-lesson.mjs", "--source", f"{folder}/content.md", "--output"]
    return [
        ["node", "--version"], ["npm", "--version"], ["python3", "--version"],
        ["node", "-e", "if (Number(process.versions.node.split('.')[0]) < 22) process.exit(1)"],
        ["npm", "ls", "--all"],
        ["node", "scripts/vendor/verify-vendor.mjs", LOCK, ZIP],
        ["sha256sum", "package-lock.json", LOCK, ZIP],
        ["python3", "-B", "scripts/course_domain.py", "--regress"],
        build + [first], build + [second], ["cmp", first, second], ["sha256sum", first, second],
        ["python3", "-B", "scripts/validate-lesson.py", first],
    ]


def required_checks(role, lesson, target="preview"):
    if role in ("preflight", "research", "design", "author", "content-fix", "page-fix", "release-check"):
        return [role]
    _directory(lesson)
    t = [f"T{i:02}" for i in range(1, 15)]
    d = [f"D{i:02}" for i in range(1, 11)]
    c = [f"C{i:02}" for i in range(1, 9)]
    browser = ["offline", "width-320", "width-390", "wide", "breakpoints", "zoom-200",
               "keyboard", "reduced-motion", "no-js"]
    if role == "teaching":
        return "T01 T02 T03 T04 T05 T07 T09 T10 T11 T13".split()
    if role == "technical":
        return "T03 T05 T06 T07 T08 T09 T13 T14 links sources resources".split()
    if role == "build":
        return c[:6]
    if role == "functional":
        return c[6:] + t + d[2:4] + d[5:] + ["smoke"] + browser
    if role == "visual":
        return c[6:] + ["T12"] + d[:8] + ["D10"] + browser
    if role == "delivery":
        return ["review-index", "protection"] + (t[:11] + t[12:] if target == "content" else t + c + d)
    raise ValueError(f"unknown role: {role}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--regress", action="store_true", help="run npm test in a disposable checkout")
    parser.add_argument("--lesson", choices=LESSONS)
    parser.add_argument("--state", choices=STATUS, help="emit Source v1 bytes without writing files")
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    if args.regress and not (args.lesson or args.state):
        return _regress(repo)
    if not args.lesson or args.regress:
        parser.error("use --regress or --lesson ID [--state STATE]")
    if args.state:
        data = _file(repo, f"content/{args.lesson}/lesson-source.json").read_bytes()
        current = _decode(data.decode("utf-8"))["status"]
        if args.state != "Draft" and (current, args.state) not in (
                ("draft", "Reviewed"), ("reviewed", "Content Ready")):
            parser.error(f"invalid transition from {current} to {args.state}")
        sys.stdout.buffer.write(status_bytes(data, args.state))
    else:
        print(json.dumps(candidate_files(repo, args.lesson), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
