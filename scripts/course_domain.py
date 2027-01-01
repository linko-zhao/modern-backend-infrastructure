"""MBI input boundaries, checks and offline preview commands for scripts/course.py."""
import argparse
from collections import defaultdict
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


def _digest(value):
    raw = json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    return hashlib.sha256(raw.encode()).hexdigest()


def _s1(condition, reason):
    if not condition:
        raise ValueError("S1: " + reason)


def _distinct(values):
    return isinstance(values, list) and len(set(values)) == len(values)


def _identifier(value):
    return isinstance(value, str) and value != "next" and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", value)


def _mapping(graph):
    """Check the complete map, including segments outside today's authorization."""
    units, lessons, expected = {}, {}, []
    seen = graph["knowledge"].keys()
    for key, dependencies in graph["knowledge"].items():
        _s1(_identifier(key) and _distinct(dependencies) and set(dependencies) <= seen,
                 "unknown, repeated or cyclic knowledge prerequisite")
    remaining = dict(graph["knowledge"])
    while remaining:
        ready = [k for k, deps in remaining.items() if not (remaining.keys() & set(deps))]
        _s1(ready, "cyclic knowledge prerequisite")
        for k in ready:
            del remaining[k]
    stages = graph["stages"]
    _s1(_distinct(stages) and all(map(_identifier, stages)), "stage IDs")
    retired = set(graph["retired"])
    aliases = defaultdict(set)
    for unit in graph["units"]:
        uid = unit["unitId"]
        level = unit["level"]
        _s1(_identifier(uid) and uid not in units and uid not in retired, "unit ID")
        _s1(unit["stageId"] in stages and level in ("base", "advanced", "expert"), "stage or level")
        _s1(unit["knowledge"] and _distinct(unit["knowledge"]) and set(unit["knowledge"]) <= seen,
                 "knowledge references")
        size = unit["segments"]
        _s1(type(size) is int and size > 0, "unit segments")
        _s1(_distinct([(a["version"], a["id"]) for a in unit["legacyIds"]]), "duplicate legacy ID")
        for alias in unit["legacyIds"]:
            _s1(_identifier(alias["id"]) and _identifier(alias["version"])
                     and 1 <= alias["first"] <= alias["last"] <= size, "legacy range")
            aliases[alias["id"]].update((uid, i) for i in range(alias["first"], alias["last"]+1))
        for category, keys in unit["prerequisites"].items():
            _s1(category in ("knowledge", "handoff", "practice", "publish") and _distinct(keys),
                     "prerequisite type or duplicates")
            for key in keys:
                if category == "knowledge":
                    _s1(key in seen, "unknown knowledge")
                else:
                    _s1(key in units and units[key]["level"] in ("base", level),
                             "unknown, cyclic or optional prerequisite")
        units[uid] = unit
        if not unit.get("standalone"):
            expected.extend([uid, i] for i in range(1, size + 1))
        else:
            _s1(unit["kind"] == "P", "standalone practice")

    actual = []
    for item in graph["lessons"]:
        name, parts = item["lessonId"], item["parts"]
        _s1(_identifier(name) and _identifier(item["version"]) and name not in lessons
                 and name not in units and name not in retired, "lesson identity")
        _s1(parts and type(item["capacity"]) is int and len(parts) <= item["capacity"], "capacity")
        group = [units[uid] for uid, index in parts if uid in units and type(index) is int]
        _s1(len(group) == len(parts) and len({(u["level"], u["stageId"], u["kind"]) for u in group}) == 1,
                 "incompatible segments")
        # The three carried identities are checked against T01 in _capacity.
        # Their migration references can point to additional topics (e.g. T05).
        if name in aliases and not (graph["courseId"] == PROJECT and name in T01.values()):
            _s1(aliases[name] == {tuple(p) for p in parts}, "ambiguous legacy identity")
        if graph["courseId"] == PROJECT:
            _capacity(item, group)
        actual.extend(parts)
        lessons[name] = item
    _s1(actual == expected and actual, "missing, duplicate or reordered segment")
    return units, lessons


def legacy_lookup(graph, version, alias):
    units, lessons = _mapping(graph)
    by_part = {(u, i): name for name, item in lessons.items() for u, i in item["parts"]}
    return [(by_part.get((uid, i)), uid, i) for uid, unit in units.items()
            for old in unit["legacyIds"] if (version, alias) == (old["version"], old["id"])
            for i in range(old["first"], old["last"] + 1)]


def _resource(value):
    from pathlib import PurePosixPath
    path = PurePosixPath(value)
    _s1(path.parts and str(path) == value and not path.is_absolute()
             and all(_identifier(part) for part in path.parts), "unsafe isolated resource root")
    return path


def _candidate_root(resource):
    path = _resource(resource)
    protected = {"docs", "scripts", "tests", "tools", "templates", "content", "vendor", "samples",
                 "extensions", "node_modules", "AGENT.md", "README.md", "package.json", "package-lock.json",
                 "curriculum-roadmap.md", "curriculum-spec.md", "design.md", "knowledge-map.md",
                 "lesson-spec.md", "research-sources.md", *protected_paths(None)}
    _s1(path.parts[0].casefold() not in {p.split("/")[0].casefold() for p in protected}, "protected root")
    return path


def _lesson_digest(fixed):
    return _digest([fixed.get(k) for k in ("lessonId", "version", "parts", "resourceRoot", "mappingDigest")])


def _guard(lesson, selection):
    _s1(selection.get("contract") == "m2.v1" and lesson == selection.get("lessonId")
             and _identifier(lesson) and lesson in selection.get("resources", {})
             and selection["resources"][lesson] == selection.get("resourceRoot"),
             "lesson outside fixed selection")
    _s1(selection.get("lessonDigest") == _lesson_digest(selection), "changed lesson binding")
    _candidate_root(selection["resourceRoot"])


def _s1_git(repo, *args):
    result = subprocess.run(["git", "--no-replace-objects", "--no-lazy-fetch", *args],
                            cwd=repo, capture_output=True)
    _s1(result.returncode == 0, "unavailable Git evidence")
    return result.stdout


def _authorize(auth, ctx, graph, lessons):
    names = auth["lessons"]
    _s1(names and _distinct(names) and set(names) <= lessons.keys()
             and set(names) == auth["resources"].keys(), "unauthorized or unmapped lesson")
    _s1(auth["courseId"] == graph["courseId"] and auth["mappingDigest"] == _digest(graph)
             and auth["main"] == ctx["main"] and re.fullmatch("[a-f0-9]{40}|[a-f0-9]{64}", ctx["main"])
             and ctx["gateVersion"] and graph["version"], "course, mapping, main or gate")
    target = auth["target"]
    builder = auth.get("builder", "legacy")
    if target == "content":
        _s1(builder is auth["mode"] is auth["render"] is None, "content recipe")
    else:
        _s1(target in ("plain", "domain") and builder in ("legacy", "toolkit")
                 and auth["mode"] in ("single", "directory")
                 and auth["render"] in (None, "render.json")
                 and (target != "plain" or auth["render"] is None), "page recipe")
    root = Path(auth["roots"]["git"])
    main = Path(auth["roots"]["main"])
    _s1(root.is_absolute() and root.resolve() == root and main.is_absolute() and main.resolve() == main
             and not root.is_relative_to(main) and not main.is_relative_to(root), "isolation")
    occupied = {p.name.casefold() for p in main.iterdir()}
    if graph["courseId"] == PROJECT or (main / ".git").exists():
        _s1((main / ".git").exists() and _s1_git(main, "rev-parse", "--verify", "HEAD^{commit}").strip()
            == auth["main"].encode(), "main commit mismatch")
        names = _s1_git(main, "ls-tree", "-z", "--name-only", auth["main"])
        occupied.update(n.decode(errors="surrogateescape").casefold() for n in names.split(b"\0"))
    paths = []
    for resource in auth["resources"].values():
        relative = _candidate_root(resource)
        _s1(relative.parts[0].casefold() not in occupied, "existing main path")
        path = root / relative
        for parent in reversed(relative.parents):
            directory = root / parent
            _s1(not directory.is_symlink() and (not directory.exists() or directory.is_dir()), "resource parent")
        _s1(not path.is_symlink() and (not path.exists() or path.is_dir()) and path.resolve() == path,
            "resource escape or file")
        key = Path(resource.casefold())
        _s1(all(not key.is_relative_to(p) and not p.is_relative_to(key) for p in paths), "resource alias")
        paths.append(key)


def _proof(value):
    return isinstance(value, str) and bool(re.fullmatch("[a-f0-9]{64}", value))


def _qualification(checks):
    missing = [name for name, (ok, _) in checks.items() if not ok]
    return dict(ok=not missing, basis=[name for name in checks if name not in missing],
                reason="ready" if not missing else "missing: " + ", ".join(missing),
                missing=missing, resume=min((checks[k][1] for k in missing), default=None))


def _qualify(auth, ctx, item, blockers, publication):
    target, name = auth["target"], item["lessonId"]
    state = ctx["states"].get(name, {})
    same = (state.get("version") == item["version"] and state.get("target") == target
            and state.get("courseId") == auth["courseId"])
    ready = (same and state.get("content") == "Content Ready" and _proof(state.get("approval"))
             and _proof(state.get("candidateId")))
    page = target != "content"
    verified = same and state.get("page") == "Verified" and _proof(state.get("pageId"))
    content = _qualification({"authorization and route": (True, "S1"), **blockers})
    base = {"content": (content["ok"], "S1"), "Content Ready": (ready, "S5")}
    build = _qualification({
        **base, "page authorization": (page and auth.get("build") is True, "S1"),
        "builder": (ctx.get("builder") == auth.get("builder", "legacy") and page, "S6"),
        "tool lock": (_proof(ctx.get("toolLock")), "S6"),
        "environment": (_proof(ctx.get("environment")), "S6"),
        "frozen input": (_proof(state.get("candidateId")), "S3"),
    })
    handoff = _qualification({
        **base, **{key: (_proof(state.get(key)), "S5")
                   for key in ("materials", "professional", "practice", "transfer")},
        **({"Verified": (verified, "S7")} if page else {}),
    })
    publish = _qualification({
        "domain": (target == "domain", "S1"), "handoff": (handoff["ok"], handoff["resume"]),
        "Delivered": (same and state.get("delivery") == "Delivered" and _proof(state.get("deliveryId")), "S8"),
        **publication, "transaction": (_proof(ctx.get("transaction")), "S8"),
        "publication authorization": (_proof(auth.get("publish", {}).get(name)), "S1"),
    })
    reached = ready and (not page or verified)
    progress = content["ok"] and not reached and (not ready or build["ok"])
    return dict(content=content, build=build, handoff=handoff, publish=publish), reached, progress


def _evaluate(repo, auth, ctx, graph, units, item):
    name = item["lessonId"]
    group = [units[key] for key in dict.fromkeys(uid for uid, _ in item["parts"])]
    level = group[0]["level"]
    evidence, checks, publication = {}, {}, {}
    if level != "base":
        checkpoint = ctx.get("checkpoint", {})
        checks["optional entry"] = (
            auth.get("enter") == name and auth.get("checkpoint") == checkpoint
            and checkpoint.get("unitId") == group[0]["checkpoint"]
            and _proof(checkpoint.get("snapshot")) and _proof(checkpoint.get("isolation")), "S1")
        evidence["checkpoint"] = checkpoint
    # A split continuation needs evidence for the preceding segment.
    first, index = item["parts"][0]
    if index > 1:
        label = f"{first}:{index-1}"
        prior = ctx["facts"].get("segments", {}).get(label)
        checks["segment:" + label] = (_proof(prior), "S1")
        evidence["segment:" + label] = prior
    for unit in group:
        for category, keys in unit["prerequisites"].items():
            for key in keys:
                label = category + ":" + key
                fact = ctx["facts"].get(category, {}).get(key)
                if category == "publish":
                    publication[label] = (_proof(fact), "S1")
                else:
                    checks[label] = (_proof(fact), "S1")
                    evidence[label] = fact
    if graph["courseId"] == PROJECT:
        _mbi_checks(group, ctx, checks, evidence)
    engineering = _engineering(repo, auth, ctx, group)
    checks["engineering"] = (bool(engineering), "S1")
    qualifications, reached, progress = _qualify(auth, ctx, item, checks, publication)
    fixed = dict(contract="m2.v1", runId=ctx["runId"], courseId=graph["courseId"],
                 lessonId=name, version=item["version"],
                 parts=item["parts"], units=group, level=level, stageId=group[0]["stageId"],
                 graphVersion=graph["version"], mappingDigest=auth["mappingDigest"],
                 authorizationDigest=_digest(auth), gateVersion=ctx["gateVersion"], main=ctx["main"],
                 resourceRoot=auth["resources"][name], resources=auth["resources"],
                 sourceSha=auth["baseline"], baseline=auth["baseline"], target=auth["target"],
                 scenarioIds=list(dict.fromkeys(s for u in group for s in u["scenarioIds"])),
                 prerequisites=evidence, engineering=engineering)
    fixed["lessonDigest"] = _lesson_digest(fixed)
    return fixed, qualifications, reached, progress


def _select_v3(repo, lesson, auth, ctx, selection):
    graph = ctx["graph"]
    _s1(graph["courseId"] in (PROJECT, "C"), "course namespace")
    _s1(str(repo) == auth["roots"]["main"], "main repository")
    if graph["courseId"] == PROJECT:
        _mbi_graph(repo, graph)
        _s1(auth["target"] != "domain" or auth["mode"] == "single", "single-file domain preview")
    units, lessons = _mapping(graph)
    _authorize(auth, ctx, graph, lessons)
    _s1(re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}",
                          ctx["runId"]), "missing or invalid runId")
    lock = ctx["lock"]
    if selection is not None:
        _s1(lock == ctx["runId"] == selection["runId"] and lesson in ("next", selection["lessonId"]),
                 "lock or lesson")
        lesson = selection["lessonId"]
    else:
        _s1(lock is None, "occupied run")
    if auth.get("enter") is not None:
        _s1(auth["enter"] in auth["lessons"] and lesson in ("next", auth["enter"]), "different optional lesson")
        lesson = auth["enter"]
        _s1(units[lessons[lesson]["parts"][0][0]]["level"] != "base", "entry is optional only")
    _s1(lesson == "next" or lesson in auth["lessons"], "lesson is not authorized")
    rejected = {}
    for name, item in lessons.items():
        if name not in auth["lessons"] or lesson not in ("next", name):
            continue
        fixed, q, reached, progress = _evaluate(repo, auth, ctx, graph, units, item)
        if selection is not None:
            before, after = selection["prerequisites"], fixed["prerequisites"]
            changed = {key for key in before.keys() | after.keys() if before.get(key) != after.get(key)}
            changed.update(q["content"]["missing"])
            _s1(not changed, "changed or missing prerequisites: " + ", ".join(sorted(changed)))
            _s1(_digest(fixed) == _digest(selection), "changed selection")
        if progress or (selection is not None and q["content"]["ok"]):
            return json.loads(json.dumps(dict(selection=fixed, qualifications=q)))
        rejected[name] = dict(qualifications=q, reached=reached)
    return dict(selection=None, qualifications=q, rejected=rejected, resume="S1")


def return_to_base(selection, current, outcome):
    _s1(selection["level"] in ("advanced", "expert") and outcome in ("completed", "aborted", "failed"),
             "optional exit")
    checkpoint = selection["prerequisites"]["checkpoint"]
    _s1(current["checkpoint"] == checkpoint and _proof(current.get("quarantine"))
             and _proof(current.get("normal")) and _proof(current.get("fault")), "base snapshot or recheck")
    return dict(checkpoint)


# CD-04/05 are the route. Lesson plans are independent of personal progress.
RESEARCH = ("T01.V01", "T01.N.S", "T01.N.T", "T01.DB.S", "T01.DB.T")
T01 = {"T01.01": "01A", "T01.02": "01B", "T01.04": "01C"}
CAPACITY = {"A": (30, 45), "B": (40, 60), "C": (30, 45), "P": (45, 60)}


def _table(text, pattern):
    for line in text.splitlines():
        if line.startswith("| "):
            cells = [cell.strip() for cell in line.strip("|").split("|")]
            if re.fullmatch(pattern, cells[0]):
                yield cells


def _knowledge_v3(text, base):
    edges, first, uses = {}, {}, {}
    positions = {uid: i for i, uid in enumerate(base)}
    for row in _table(text, r"[KYJ]\d+"):
        key, _, deps = row[:3]
        start = 4 if key.startswith("K") else 3
        teach, apply = row[start:start+2]
        _s1(key not in edges and teach in base and apply in base
            and base[teach][2].startswith("A") and positions[teach] < positions[apply], "first teaching")
        edges[key] = [] if deps == "无" else deps.split("、")
        first[key] = teach
    for key, deps in edges.items():
        _s1(_distinct(deps) and all(d in first and positions[first[d]] < positions[first[key]]
                                    for d in deps), "unknown or late knowledge prerequisite")
    for prefix, n, count in (("K", 22, 50), ("Y", 9, 25), ("J", 9, 39)):
        keys = {prefix + str(i).zfill(2 if prefix == "K" else 1) for i in range(1, n+1)}
        _s1(keys <= edges.keys() and sum(len(edges[k]) for k in keys) == count, "knowledge graph")
    for stage, topic, taught, reuse, *_ in _table(text, r"E\d"):
        nodes = []
        for term in reuse.split():
            if term == "—":
                continue
            begin, _, end = term[1:].partition("–")
            nodes.extend(term[0]+str(i).zfill(len(begin)) for i in range(int(begin), int(end or begin)+1))
        _s1(topic not in uses and _distinct(nodes) and all(k in first and first[k][:3] < topic for k in nodes)
            and set(re.findall(r"[KYJ]\d+", taught)) == {k for k, u in first.items() if u[:3] == topic},
            "topic reuse or first teaching")
        uses[topic] = stage, nodes
    _s1(len(edges) == 40 and len(uses) == 40 and sum(len(n) for s, n in uses.values()) == 240,
        "incomplete knowledge map")
    return edges, first, uses


def _aliases(text):
    refs = defaultdict(list)
    for week, _, a, b, c, *_ in _table(text, r"W\d\d"):
        for kind, cell in zip("ABC", (a, b, c)):
            for topic, number in re.findall(r"(?<!\d)(\d\d)(?:\.(\d\d))?(?!\d)", cell):
                refs["T"+topic].append((week[1:]+kind, number))
    return refs


def projection(repo, *, electives=True, practice=(), layout=None):
    """Derive a versioned plan. Independent practice has no implicit production ID."""
    weekly, knowledge, migration = (_read(repo, f"docs/curriculum-v3/{name}.md")
                                     for name in ("weekly-mapping", "knowledge-mapping", "migration"))
    rows = {}
    for row in _table(weekly, r"T\d\d\.\d\d(?:（01[ABC]）)?"):
        uid = row[0][:6]
        _s1(uid not in rows, "duplicate unit")
        rows[uid] = row
    base = {u: row for u, row in rows.items() if row[1] in ("基", "基增")}
    retired = [u for u, row in rows.items() if row[1] == "并"]
    _s1(len(base) == 270 and retired == ["T08.30", "T08.31"], "base coverage")
    edges, first, uses = _knowledge_v3(knowledge, base)
    _s1(list(dict.fromkeys(uid[:3] for uid in base)) == [f"T{i:02}" for i in range(1, 41)]
        and list(dict.fromkeys(s for s, _ in uses.values())) == [f"E{i}" for i in range(9)], "route")
    _s1(tuple(re.findall(r"T01\.(?:V01|N\.[ST]|DB\.[ST])", migration)) == RESEARCH, "research order")
    refs = _aliases(weekly)
    _s1(refs.keys() <= uses.keys(), "unknown legacy topic")
    layout = layout or {}
    units, lessons = [], []
    directions, extensions = {}, {}
    if electives:
        for direction, anchor, numbers, *_ in _table(weekly, r"T\d\d[进高][a-z]?"):
            topic = direction[:3]
            ids = [f"{topic}.{int(n):02}" for n in numbers.split(",")]
            _s1(direction not in directions and topic+"."+anchor[:2] in base and
                ids == [u for u, row in rows.items() if "T"+row[1] == direction], "optional route")
            directions[direction] = (topic+"."+anchor[:2], ids)
        for label, nodes, *_ in _table(knowledge, r"ADV\d .*"):
            extensions[label[:4]] = dict(stage=re.search(r"E\d", label)[0],
                                         prerequisites=re.findall(r"K\d\d", label),
                                         knowledge=re.findall(r"[YJ]1\d", nodes))
        _s1(len(directions) == 81 and sum(len(ids) for _, ids in directions.values()) == 152
            and len(extensions) == 4, "elective coverage")

    positions = {uid: index for index, uid in enumerate(base)}
    publication = {}
    routes = {"base": (None, list(base)), **directions}
    for direction, (anchor, route) in routes.items():
        previous = anchor
        level = "base" if not anchor else "advanced" if "进" in direction else "expert"
        for uid in route:
            topic = uid[:3]
            _, _, template, task = rows[uid]
            stage, reuse = uses[topic]
            kind = template[0]
            _s1(kind in CAPACITY and re.fullmatch(r"[ABCP][0-9]+", template), "unit budget")
            low, high = CAPACITY[kind]
            _s1(low <= int(template[1:]) <= high, "unit minutes")
            taught = [k for k, u in first.items() if uid == u]
            # An elective inherits only what has been taught through its local checkpoint.
            limit = positions[anchor] + 1 if anchor else positions[uid]
            prior = [k for k, u in first.items() if u[:3] == topic and positions[u] < limit]
            need = sorted(set(reuse + prior + [d for k in taught for d in edges[k]]))
            before = [previous] if previous else []
            standalone = kind == "P" and uid not in practice
            # Standalone P still needs an actual handoff, but never a publication.
            prior_page = publication.get(previous)
            publication[uid] = prior_page if standalone else uid
            prereq = dict(knowledge=need, handoff=before,
                          publish=[prior_page] if prior_page and not standalone else [])
            if uid == "T01.04":
                prereq.update(handoff=["T01.02"], practice=["T01.03"], publish=["T01.02"])
            minutes = int(template[1:])
            slots = layout.get(uid, [dict(minutes=minutes, window=uid, boundary=uid)])
            _s1(slots and all(type(slot["minutes"]) is int and slot["minutes"] > 0
                              and _identifier(slot["window"]) and _identifier(slot["boundary"]) for slot in slots)
                and sum(slot["minutes"] for slot in slots) >= minutes
                and (uid not in layout or not standalone and uid not in T01), "segment plan")
            aliases = [dict(id=old, version="v1", first=1, last=len(slots)) for old, number in refs[topic]
                       if (topic != "T01" or not old.startswith("01") or T01.get(uid) == old)
                       and (not number or uid.endswith("."+number))
                       and (kind == old[-1] or kind == "P" and old[-1] == "B" or number)]
            if uid in ("T08.22", "T08.23"):
                aliases.append(dict(id=retired[int(uid[-1])-2], version="v3", first=1, last=1))
            units.append(dict(unitId=uid, stageId=stage, level=level, kind=kind, first=taught,
                              checkpoint=anchor, direction=direction, knowledge=need+taught,
                              prerequisites=prereq, segments=len(slots), legacyIds=aliases, scenarioIds=[],
                              slots=slots, minutes=minutes, standalone=standalone, task=task,
                              research=list(RESEARCH) if uid == "T01.02" else []))
            if not standalone:
                for i in range(1, len(slots)+1):
                    suffix = f"-{i}" if len(slots) > 1 else ""
                    lessons.append(dict(lessonId=T01.get(uid, "MBI-"+uid+suffix), version="1.0.0",
                                        capacity=1, parts=[[uid, i]]))
            previous = uid
    _s1(layout.keys() <= {u["unitId"] for u in units}, "unknown segment plan")
    _s1(set(practice) <= {u["unitId"] for u in units if u["kind"] == "P"}, "unknown practice")
    return dict(courseId=PROJECT, layout=layout, version=_digest([weekly, knowledge, migration]),
                stages=[f"E{i}" for i in range(9)], units=units, lessons=lessons, knowledge=edges,
                retired=retired, extensions=extensions, selfTests=["Go", "concurrency", "database", "network"])


def _capacity(item, group):
    kind = group[0]["kind"]
    low, high = CAPACITY[kind]
    slots = [u["slots"][i-1] for u, (_, i) in zip(group, item["parts"]) if 1 <= i <= u["segments"]]
    _s1(len(slots) == len(group) and low <= sum(slot["minutes"] for slot in slots) <= high
        and len({(s["window"], s["boundary"]) for s in slots}) == 1
        and len({u["direction"] for u in group}) == 1
        and (kind != "P" or len(group) == 1), "split by time, incident or implementation")
    for u in group:
        if u["unitId"] in T01 or re.fullmatch(r"\d\d[ABC]", item["lessonId"]):
            _s1(T01.get(u["unitId"]) == item["lessonId"], "reserved old number")


def _mbi_graph(repo, graph):
    practice = [u["unitId"] for u in graph["units"] if u["kind"] == "P" and not u["standalone"]]
    expected = projection(repo, electives=bool(graph["extensions"]), practice=practice, layout=graph["layout"])
    for key in expected.keys() - {"lessons"}:
        _s1(expected[key] == graph[key], "changed MBI route: " + key)


def _mbi_checks(group, ctx, checks, evidence):
    for u in group:
        uid = u["unitId"]
        if uid in ("T01.02", "T01.04"):
            prior = u["prerequisites"]["handoff"][0]
            receipt = ctx.get("receipt", {})
            checks["formal handoff"] = (
                receipt.get("lessonId") == T01[prior] and receipt.get("status") == "PASS"
                and receipt.get("mappingDigest") == _digest(ctx["graph"])
                and receipt.get("proof") == evidence["handoff:" + prior]
                and _proof(receipt.get("proof")), "S1")
            evidence["receipt"] = receipt
        if u["research"]:
            records = ctx.get("research", [])
            for index, key in enumerate(u["research"]):
                record = records[index] if index < len(records) else {}
                checks[key] = (len(records) == len(RESEARCH) and record.get("unitId") == key, "S1")
                evidence[key] = {"unitId": key}
                for field in ("design", "materials", "handoff"):
                    value = record.get(field)
                    checks[key+":"+field] = (_proof(value), "S1")
                    evidence[key][field] = value
        if uid == "T01.04":
            for key in ("independentIndex", "timeline"):
                value = ctx.get("T01.03", {}).get(key)
                checks[key] = (_proof(value), "S1")
                evidence[key] = value


def _engineering(repo, auth, ctx, group):
    stage, sha = group[0]["stageId"], auth["baseline"]
    record = ctx["engineering"].get(stage, {})
    if (not re.fullmatch("[a-f0-9]{40}|[a-f0-9]{64}", sha) or record.get("sourceSha") != sha
            or (auth["courseId"] == "C" and record.get("kind") != group[0]["kind"])
            or not _proof(record.get("approval"))
            or not _distinct(record.get("units")) or any(u["unitId"] not in record["units"] for u in group)):
        return None
    if auth["courseId"] == PROJECT:
        original = record["original"]
        _resource(original)
        if auth.get("approvals", {}).get(stage) != _digest(record):
            return None
        try:
            # A tree or abbreviated SHA-256 name can resolve a blob without being a full commit ID.
            if _s1_git(repo, "rev-parse", "--verify", sha + "^{commit}").strip() != sha.encode():
                return None
            blob = _s1_git(repo, "cat-file", "blob", f"{sha}:{original}")
            if (not blob or hashlib.sha256(blob).hexdigest() != record["approval"]
                    or _file(repo, original).read_bytes() != blob):
                return None
        except (OSError, ValueError):
            return None
    return record


def select(repo, lesson, authorization, *, context=None, selection=None):
    if authorization.get("contract") == "m2.v1":
        try:
            return _select_v3(repo, lesson, authorization, context, selection)
        except (KeyError, TypeError, IndexError, AttributeError, OSError) as error:
            raise ValueError(f"S1: incomplete mapping or evidence: {error}") from error
    _s1(authorization.get("contract") in (None, "legacy", "1.0.0")
             and context is None and selection is None, "unsupported selection contract")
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


def build_inputs(repo, lesson, *, s6=None):
    if s6 is not None:
        import toolkit_evidence_receipt as receipt
        import toolkit_evidence_inputs as io
        auth, fixed, frozen = s6["authorization"], s6["selection"], s6["candidate"]
        io.require(lesson == fixed["lessonId"] and auth.get("builder", "legacy") == "toolkit"
                   and auth.get("build", True) is True and auth["target"] in ("plain", "domain")
                   and fixed["target"] == auth["target"] and fixed["authorizationDigest"] == io.digest(auth)
                   and auth["mode"] in ("single", "directory") and frozen["origin"]["kind"] == "new",
                   "S1: unauthorized Toolkit source or recipe")
        # A directory is a migration fixture, never a T12 submission.
        io.require(fixed["courseId"] != PROJECT or auth["target"] != "domain" or auth["mode"] == "single",
                   "S1: single-file domain preview")
        render = auth["render"]
        io.require(render == ("render.json" if any(f["path"] == "render.json" for f in frozen["files"]) else None)
                   and (not render or auth["target"] == "domain"), "S3: enhancement mismatch")
        return dict(selection=fixed, candidate=frozen, tool=receipt.tool_files(repo))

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


def build_commands(repo, lesson, out, *, s6=None):
    if s6 is not None:
        import toolkit_evidence_inputs as io
        auth = s6["authorization"]
        io.require(out == Path(auth["roots"]["temp"]) / "runs", "S1: output root")
        native = build_inputs(repo, lesson, s6=s6)
        calls = s6["calls"][-2:]
        io.require(len(set(calls)) == 2 and calls[-1] == s6["activeCall"], "S6: missing invocation")
        # C04 emits both check and build commands for each independent invocation.
        return [dict(action="build", mode=auth["mode"], enhanced=auth["render"] is not None,
                     mermaid=False, peer=peer, run=None, native=native) for peer in (None, calls[0])]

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


def page_downloads(packet):
    """Require every frozen Markdown attachment, excluding display-only assets."""
    from course_freeze import _markdown, _read
    from course_engine import m2_source
    doc = _markdown(_read(m2_source(packet)), packet["research"])
    return {name for name, _ in doc["links"]}


def _case_steps(description):
    """Replay the reviewed action/count series. Keep non-counting cases textual."""
    if isinstance(description, str):
        steps = description.split("、")
        if all(re.fullmatch(r".+ [0-9]+", part) for part in steps):
            return [(action, int(count)) for action, count in (part.rsplit(" ", 1) for part in steps)]
    return None


def _page_frames(root, cell, sha):
    _require(cell["track"] == cell["name"] + ".json", "S7: reused track")
    track = _json(root, cell["track"])
    frames = track["frames"]
    _require(all(track[k] == cell[k] for k in ("taskId", "pageId", "name", "url", "width", "scripted"))
             and track["height"] == cell["after"]["height"] and track["htmlSha256"] == sha
             and not track.get("error") and len(frames) == cell["frames"] and frames
             and frames[0]["pass"] == "start" and frames[0]["scrollY"] == 0 and track["max"] > 0,
             "S7: missing or failed sweep")
    # Reconstruct both scheduled traversals, including ±8px around each edge.
    # The browser may quantize the last target by half a CSS pixel at 200%.
    height, last = track["height"], track["max"]
    start = frames[0]
    targets = []
    for speed, step in (("continuous", height // 5), ("fast", height)):
        points = set(range(0, last, step)) | {last}
        for box in start["figures"] + start["workbenches"]:
            for edge in (box["top"] - height, box["bottom"]):
                for delta in (-8, 8):
                    points.add(math.floor(max(0, min(last, edge + delta)) + .5))
        down = sorted(points)
        targets.extend((speed, "down", y) for y in down[1:])
        targets.extend((speed, "up", y) for y in reversed(down[:-1]))
    _require(len(targets) + 1 == len(frames), "S7: missing frames")
    for prev, row, (speed, direction, target) in zip(frames, frames[1:], targets):
        _require(row["pass"] == speed and row["direction"] == direction and row["time"] > prev["time"]
                 and abs(row["scrollY"] - target) <= .5 and (row["scrollY"] > prev["scrollY"]) == (direction == "down"),
                 "S7: incomplete scroll traversal")
    if track["desktop"]:
        left = [f["toc"]["left"] for f in frames]
        _require(max(left) - min(left) <= 1, "S7: rail drift")
    for f in frames:
        centers = [(b["left"] + b["right"]) / 2 for b in f["content"]]
        _require(f["width"] == cell["width"] and f["scrollWidth"] <= f["width"] and not f["scrollX"]
                 and centers and centers == f["centers"] and all(abs(x - f["width"]/2) <= 1 for x in centers)
                 and len(f["figures"]) == len(track["dimensions"])
                 and len(f["workbenches"]) == cell["initial"]["mounted"]
                 and (not cell["scripted"] or f["current"] == [f["expected"]]),
                 "S7: wrong current chapter, overflow or off-center")
        for fig in f["figures"]:
            _require(fig["reading"]["left"] - 1 <= fig["left"] < fig["right"] <= fig["reading"]["right"] + 1
                     and fig["scrollWidth"] <= fig["clientWidth"], "S7: figure overflow")
    return frames


def _page_history(cell, sections):
    from urllib.parse import unquote
    initial = cell["initial"]
    ids = dict(zip(initial["labels"], initial["headings"], strict=True))
    q, h = ids[sections["question"]], ids[sections["handout"]]
    source = cell["roles"]["source"]
    _require(cell["roles"] == dict(question=q, handout=h, source=source) and len({q, h, source}) == 3
             and source in [ids[t] for t in initial["closed"]]
             and (source in initial["codeHeadings"] if initial["codeHeadings"] else source == ids[sections["answers"]])
             and ("source" not in sections or source == ids[sections["source"]]), "S7: wrong F01 chapters")
    actions = "question handout source back forward refresh reselect back-again recover deep-0 deep-1".split()
    sequence = list(zip(actions, (q, h, source, h, source, source, source, h, h, h, source)))
    history = cell["history"]
    _require(len(history) == 4 * len(sequence), "S7: incomplete F01")
    labels = []
    for i, (delay, tab, action, target) in enumerate(
            (d, t, a, key) for d in (350, 1250) for t in (False, True) for a, key in sequence):
        row = history[i]
        path, _, fragment = row["url"].partition("#")
        _require(row["delay"] == delay and row["tab"] is tab and row["action"] == action
                 and row["fresh"] is action.startswith("deep-")
                 and path == cell["url"] and unquote(fragment) == target == row["fragment"] == row["target"]
                 and row["visible"] and row["match"] and -1 <= row["top"] < row["bottom"] <= cell["height"] + 1,
                 "S7: wrong F01 history or viewport")
        if action in ("source", "back", "forward"):
            _require({h, source} <= set(row["expanded"]), "S7: F01 chapters not open together")
        if tab:
            _require(row["afterTab"]["focus"] and row["afterTab"]["fragment"] == target, "S7: missing Tab")
        if cell["scripted"]:
            retained = (tab and action in ("back", "forward", "back-again")
                        and row["activeIndex"] >= 0 and row["activeIndex"] == history[i-1]["afterTab"]["activeIndex"]
                        and row["focus"] == history[i-1]["afterTab"]["focus"])
            _require(row["focus"] == target or retained, "S7: F01 focus regression")
        labels.append(f"history-{delay}-{int(tab)}-{action}")
    return labels


def _page_images(root, cell, labels):
    from course_engine import read, _page_png
    width, height = cell["width"], cell["after"]["height"]
    name = cell["name"]
    names = [f"{name}-{label}.png" for label in labels]
    _require(len(names) == len(set(names)) and names == cell["screenshots"], "S7: missing or reused screenshot")
    if cell["scripted"]:
        names.extend(f"{name}-{kind}-{i}.png" for i in range(len(cell["viewers"])) for kind in ("figure", "original"))
    for filename in names:
        w, h = _page_png(read(_file(root, filename)))
        target = (1440 if width == 320 else 320) if filename.startswith(name + "-resize-") else width
        _require((w, h) == (target, height) or (cell["mode"] == "zoom" and w == 2*width and abs(h - 2*height) <= 1),
                 "S7: wrong screenshot size")


def _check_steps(name, rows, steps):
    _require(steps and len(rows) == len(steps), "S7: missing or wrong step count")
    for i, (action, count) in enumerate(steps, 1):
        fields = [part.strip() for part in rows[i-1].split("·")]
        _require(fields[:4] == [name, f"步骤 {i}/{len(steps)}", action, f"累计 {count} 次"]
                 and (len(fields) == 4 or (len(fields) == 5 and i == len(steps)
                                          and not re.search(r"累计|[0-9]", fields[4]))),
                 "S7: altered case, action or ambiguous count")


def _page_cases(cell, cases):
    labels = []
    groups = defaultdict(list)
    for row in cell["cases"]:
        groups[row["instance"]].append(row)
    _require(set(groups) == set(range(cell["initial"]["benches"])), "S7: missing workbench")
    for instance, rows in groups.items():
        names = [r["name"] for r in rows]
        _require(len(names) == len(set(names)) and (not cases or set(names) == set(cases)), "S7: missing blind case")
        for i, row in enumerate(rows):
            name = names[i]
            _require(row["index"] == i and row["reset"] == row["start"] and row["prediction"] and row["steps"]
                     and row["resetChoice"] == name and row["resetPrediction"] == ""
                     and "暂停" in row["play"] and "播放" in row["pause"]
                     and row["switched"]["name"] == names[(i+1) % len(names)]
                     and row["switched"]["prediction"] == "" and "播放" in row["switched"]["play"],
                     "S7: workbench controls, switch or reset")
            if cell["width"] in (320, 1440) and cell["mode"] != "zoom":
                before, resized = row["before"], row["resize"]
                _require(before["width"] == cell["width"] and {before["width"], resized["width"]} == {320, 1440}
                         and before["height"] == resized["height"] == cell["height"]
                         and before["focused"] and resized["focused"] and resized["returned"] and resized["visible"]
                         and -1 <= resized["top"] < resized["bottom"] <= resized["height"] + 1
                         and resized["trace"] == row["steps"][0] and resized["prediction"] == row["prediction"],
                         "S7: workbench focus or state lost after resize")
                labels.append(f"resize-{instance}-{i}")
            labels.append(f"case-{instance}-{i}")
            expected = _case_steps(cases.get(name))
            if expected:
                _check_steps(name, row["steps"], expected)
    return labels


def _page_smoke(packet, observed, root):
    from course_engine import digest, read, screenshot_width
    from zipfile import ZipFile
    with ZipFile(Path(__file__).resolve().parents[1] / ZIP) as lds:
        css = lds.read("styles/tokens.css").decode()
    palette = dict(re.findall(r"(--[\w-]+):\s*(#[a-fA-F0-9]{6});", css))
    _require(len(palette) >= 25, "S7: missing pinned LDS palette")
    smoke, negative = (_json(root, name) for name in ("smoke.json", "geometry.json"))
    sha = observed["htmlSha256"]
    for report in (smoke, negative):
        _require(report["taskId"] == packet["taskId"] and report["pageId"] == packet["pageId"]
                 and report["htmlSha256"] == sha and report["url"] == observed["url"]
                 and report["browser"] in observed["browser"] and report["failures"] == [],
                 "S7: failed or unrelated page script")
    _require([r["error"] for r in negative["checks"]] == ["TOC horizontal drift", "ordinary figure overflow #0"],
             "S7: missing specific fault rejection")
    drift, overflow = [r["frame"] for r in negative["checks"]]
    image = overflow["figures"][0]
    _require(drift["drift"] > 1 and drift["scrollY"] > 0 and
             (image["right"] > image["media"]["right"] + 1 or image["scrollWidth"] > image["clientWidth"]),
             "S7: unrelated fault failure")
    for r in negative["checks"]:
        _require(screenshot_width(read(_file(root, r["screenshot"]))) == 1920, "S7: missing fault screenshot")
    widths = [(1920, 1080), (1536, 864), (1366, 768), (1280, 720), (1024, 768), (390, 844),
              (320, 640), (1440, 900), (1600, 900), (2560, 1440), (1199, 900), (1200, 900),
              (1201, 900), (767, 900), (768, 900), (769, 900), (479, 900), (480, 900), (481, 900),
              (1440, 639), (1440, 640), (1440, 641)]
    matrix = [(w, h, "standard") for w, h in widths] + [(1440, 900, "font"), (320, 640, "font"), (320, 450, "zoom")]
    expected = {(w, h, mode, js) for w, h, mode in matrix for js in (True, False)}
    cells = smoke["cells"]
    _require(len(cells) == len(expected) == len(smoke["checks"])
             and {c["name"] for c in cells} == set(smoke["checks"])
             and {(c["width"], c["height"], c["mode"], c["scripted"]) for c in cells} == expected,
             "S7: incomplete T12 matrix")
    research = packet["research"]
    required = {research["sections"][key] for key in ("handout", "answers")}
    downloads = sorted((Path(k).name, digest(read(_file(root, v)))) for k, v in observed["downloads"].items())
    trajectories = set()
    benches = research.get("enhancement", {}).get("config", {}).get("workbench", [])
    for cell in cells:
        name = f'{cell["width"]}-{cell["height"]}-{cell["mode"]}-{"on" if cell["scripted"] else "off"}'
        _require(cell["name"] == name and _json(root, name + "-actions.json") == cell
                 and all(cell[k] == smoke[k] for k in ("taskId", "pageId", "url", "htmlSha256"))
                 and all(u.split("#")[0] == smoke["url"] or u.startswith("data:") for u in cell["requests"])
                 and cell["after"]["width"] == cell["width"]
                 and (cell["mode"] == "zoom" or cell["after"]["height"] == cell["height"])
                 and not cell["initial"]["openCode"] and len(benches) == cell["initial"]["benches"]
                 and cell["initial"]["mounted"] == (len(benches) if cell["scripted"] else 0),
                 "S7: wrong smoke actions, request, viewport or source disclosure")
        frames = _page_frames(root, cell, sha)
        ident = hashlib.sha256(json.dumps(frames, sort_keys=True).encode()).digest()
        _require(ident not in trajectories, "S7: reused frames")
        trajectories.add(ident)
        labels = ["start", "end"]
        if cell["scripted"]:
            labels.extend(_page_cases(cell, research.get("cases", {})))
        style = cell["style"]
        _require(all(style["colors"][k].upper() == v.upper() for k, v in palette.items())
                 and style["minimum"] >= 4.5 and (not cell["scripted"] or style["marker"] >= 3),
                 "S7: LDS color or contrast mismatch")
        if cell["mode"] == "standard" and (cell["width"], cell["height"]) in ((320, 640), (1440, 900)):
            labels.extend(_page_history(cell, research["sections"]))
        _page_images(root, cell, labels)
        _require(cell["offline"] == "net::ERR_INTERNET_DISCONNECTED" and not cell["errors"]
                 and cell["requests"][0] == observed["url"] and not cell["after"]["online"]
                 and cell["after"]["reduced"] and cell["screenshots"] and cell["focus"]["active"]
                 and required <= set(cell["initial"]["closed"]) and not cell["initial"]["expanded"]
                 and research["sections"]["question"] in cell["initial"]["shown"],
                 "S7: offline, focus or disclosure evidence missing")
        _require({(d["name"], digest(read(_file(root, d["saved"])))) for d in cell["downloads"]} == set(downloads),
                 "S7: download mismatch")
        if cell["mode"] == "zoom":
            _require(cell["nativeZoom"] == 2 and cell["before"]["dpr"]*2 == cell["after"]["dpr"]
                     and cell["before"]["width"] == cell["after"]["width"]*2, "S7: missing native zoom")
        if cell["mode"] == "font":
            _require(cell["before"]["font"]*2 == cell["after"]["font"], "S7: missing enlarged text")
        if not cell["scripted"]:
            _require(all(research["teaching"][key] in cell["reading"] for key in
                         "goal conditions steps state result conclusion answer limits".split()),
                     "S7: missing static path")
            continue


def _page_domain(packet, observed, evidence_dir, benches):
    """Cross-check the independent seat against its own browser captures."""
    from course_engine import parse, read
    cases = packet["research"].get("cases", {})
    actual = observed["scenarios"]
    _require(isinstance(actual, dict) and (not cases or actual.keys() == cases.keys())
             and (not benches or actual), "S7: wrong or empty cases")
    for name, row in actual.items():
        expected = _case_steps(cases.get(name))
        _require(row["steps"] and (not cases or row["steps"] == cases[name])
                 and all(type(n) is int for n in row["counts"])
                 and (not expected or row["counts"] == [n for _, n in expected])
                 and all(isinstance(row[k], str) and row[k].strip() for k in ("prediction", "diagnostic", "reset")),
                 "S7: incorrect blind case " + name)
    if not benches:
        return
    evidence = defaultdict(list)
    for key, action, state in parse(read(_file(evidence_dir, observed["coordinates"]))):
        if key != "320x640-js1-z1-f16" or not isinstance(state, dict):
            continue
        for bench in state.get("work", []):
            controls = {e["id"]: e for e in bench["controls"]}
            if all(k in controls for k in ("case", "prediction", "trace")):
                evidence[action].append((controls["case"]["value"], controls["prediction"]["value"],
                                         controls["trace"]["text"]))
    switched_names = {key.removesuffix("-switch") for key in evidence if key.endswith("-switch")}
    step_keys = {key for key in evidence if re.fullmatch(r".+-step[0-9]+", key)}
    _require(switched_names == actual.keys() and step_keys ==
             {f"{name}-step{i+1}" for name, row in actual.items() for i in range(len(row["counts"]))},
             "S7: missing or extra observed case or step")
    for name, row in actual.items():
        texts = []
        for i in range(len(row["counts"])):
            values = [t for current, p, t in evidence[f"{name}-step{i+1}"]
                      if current == name and p == row["prediction"]]
            _require(len(values) == 1 and values[0].strip(), "S7: missing scenario step")
            texts.extend(values)
        expected = _case_steps(cases.get(name, row["steps"]))
        _require(expected and row["counts"] == [n for _, n in expected],
                 "S7: missing or inconsistent scenario counts")
        _check_steps(name, texts, expected)
        switched = evidence[name + "-switch"]
        reset = evidence[name + "-reset"]
        _require(texts and switched and reset and all(cur == name and not prediction and t == switched[0][2]
                 and t != texts[-1] for cur, prediction, t in switched + reset), "S7: wrong observed reset")


def _plain_page(packet, observed, root):
    """Plain is a static HTML target. S7's shared browser and download gates still apply."""
    from course_engine import m2_page, m2_source, parse, read
    from course_freeze import _markdown, _read as source_files
    import toolkit_evidence_inputs as io

    auth, fixed = packet["auth"], packet["selection"]
    page, frozen, research = packet["page"], packet["candidate"], packet["research"]
    _require(packet["version"] == fixed["contract"] == auth["contract"] == "m2.v1"
             and auth["target"] == fixed["target"] == "plain" and auth["render"] is None
             and fixed["authorizationDigest"] == io.digest(auth) and auth["builder"] == "toolkit"
             and "enhancement" not in research and research == frozen["evidence"]["research"]
             and frozen["origin"]["kind"] == "new" and research["lessonId"] == packet["lessonId"] == fixed["lessonId"]
             and "T12" not in packet["checks"] and "plain-static" in packet["checks"],
             "S7: invalid Plain authority, enhancement or checks")
    moved = root / "中文 空格"
    entry = {"single": "lesson.html", "directory": "lesson/index.html"}.get(auth["mode"])
    _require(entry and page["entry"] == entry and observed["url"] == (moved / entry).as_uri()
             and observed["taskId"] == packet["taskId"]
             and observed["pageId"] == packet["pageId"] == page["pageId"]
             and observed["htmlSha256"] == io.sha(read(_file(moved, entry)))
             and packet["candidateId"] == frozen["origin"]["candidateId"] == frozen["inputDigest"]
             and page == m2_page(packet["candidateId"], page["buildId"], entry, moved),
             "S7: wrong Plain entry, identity or files")
    if auth["mode"] == "directory":
        manifest = _json(moved, "lesson/.learning-toolkit.json")
        _require(manifest["format"] == "learning-toolkit/directory-v1" and
                 {"lesson/" + k: v for k, v in manifest["files"].items()} ==
                 {r["path"]: r["sha256"] for r in page["files"] if r["path"] != "lesson/.learning-toolkit.json"},
                 "S7: incomplete Plain directory")
    else:
        _require(len(page["files"]) == 1, "S7: extra single-page files")
    source = m2_source(packet)
    _require(io.inventory(source) == frozen["files"] and
             io.digest(dict(schema="candidate.v1", files=frozen["files"])) == packet["candidateId"]
             and all(r["path"] != "render.json" for r in frozen["files"]), "S7: changed or enhanced source")
    doc = _markdown(source_files(source), research)
    _mbi_static(doc, research)
    # Replay the approved prose and excerpts in order. The diagram source,
    # image alt attributes and link titles are not rendered as body text.
    visible = set(doc["paragraphs"]) | {(h, h[-1]) for h in doc["headings"]}
    expected = [text for pair in doc["shown"] for text in [pair[1]]
                if pair in visible or text in doc["code"]]
    expected.insert(0, doc["display"][0])
    headings = [h[-1] for h in doc["headings"] if len(h) <= 2]
    coverage = set()
    for key, action, inventory in parse(read(_file(root, observed["coordinates"]))):
        if action != "inventory":
            continue
        _require(key not in coverage and [h[1] for h in inventory["headings"]] == headings,
                 "S7: duplicate or wrong Plain chapter inventory")
        coverage.add(key)
        text = " ".join(inventory["text"].split())
        for value in expected:
            _, found, text = text.partition(" ".join(value.split())) if value.strip() else ("", "", text)
            _require(found or not value.strip(), "S7: missing or reordered Plain content")
    _require({f"{size}-js{js}-z1-f16" for size in ("320x640", "390x844", "768x900", "1440x900")
              for js in (0, 1)} <= coverage, "S7: incomplete Plain reading evidence")


def validate_page(packet, observed, evidence_dir):
    """T12 cannot be signed by a directory or a readable Plain export."""
    if packet["auth"].get("target") == "plain" or packet.get("selection", {}).get("target") == "plain":
        return _plain_page(packet, observed, evidence_dir)
    _require(packet["auth"]["mode"] == "single" and packet["page"]["entry"] == "lesson.html"
             and len(packet["page"]["files"]) == 1, "S7: standalone page required")
    benches = packet["research"].get("enhancement", {}).get("config", {}).get("workbench", [])
    if packet["role"] == "functional":
        _page_smoke(packet, observed, evidence_dir)
    if packet["role"] == "domain":
        _page_domain(packet, observed, evidence_dir, benches)


M2_PAGE_CHECKS = {
    "functional": "V08 V09 V10 V12 V13 keyboard reduced-motion deep-links source-selection reset "
                  "smoke geometry breakpoints font-200 MBI-01 MBI-02 MBI-03 MBI-04 MBI-05",
    "visual": "V11 V14 keyboard reduced-motion focus readability continuous-scroll states "
              "breakpoints font-200 MBI-02 MBI-03 MBI-04 MBI-06 MBI-07",
    "domain": "V09 V12 V13 fidelity source downloads diagnostic prediction state counts failure "
              "evidence-grade business-boundary",
    "delivery": "scope chain authority gates risks protected inventory destination delivery-id",
}


def required_checks(role, lesson, target="preview", *, selection=None):
    if selection is not None:
        _guard(lesson, selection)
    if role in ("preflight", "research", "design", "author", "content-fix", "page-fix", "release-check"):
        return [role]
    if selection is None:
        _directory(lesson)
    t = [f"T{i:02}" for i in range(1, 15)]
    d = [f"D{i:02}" for i in range(1, 11)]
    c = [f"C{i:02}" for i in range(1, 9)]
    browser = ["offline", "width-320", "width-390", "wide", "breakpoints", "zoom-200",
               "keyboard", "reduced-motion", "no-js"]
    if selection is not None and role in M2_PAGE_CHECKS:
        if selection.get("target") == "plain" or target == "plain":
            _require(selection.get("target") == "plain" and target in ("plain", "preview")
                     and selection.get("render") is None, "S7: conflicting Plain selection")
            teaching = t[:11] + t[12:]
            common = ["plain-static", "static-handout", "static-answers"]
            if role == "delivery":
                return common + M2_PAGE_CHECKS[role].split() + teaching + c
            checks = {
                "functional": "V08 V09 V10 V12 V13 keyboard reduced-motion deep-links source-selection",
                "visual": "V11 V14 focus readability continuous-scroll",
                "domain": "V09 V12 V13 fidelity source downloads diagnostic evidence-grade business-boundary",
            }
            scope = d[:5] + ["D08", "D10"] if role == "visual" else teaching
            return common + checks[role].split() + scope + c[6:] + (
                "offline width-320 width-390 width-768 width-1440 zoom-200 no-js".split())
        required = M2_PAGE_CHECKS[role].split()
        if role == "delivery":
            return required + (t[:11] + t[12:] if target == "content" else t + c + d)
        scope = {"functional": t + d[2:4] + d[5:], "visual": ["T12"] + d[:8] + ["D10"],
                 "domain": t}[role]
        return required + scope + c[6:] + "offline width-320 width-390 width-768 width-1440 zoom-200 no-js".split()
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
