#!/usr/bin/env python3
"""Validate the current release index, legacy redirects and immutable archive."""
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE_REL = "archive/2026-12-14"
ARCHIVE = ROOT / ARCHIVE_REL
PREVIEW = f"{ARCHIVE_REL}/samples/v2/week-02/02a.html"
COMPAT = {
    "lessons/week-01/01a.html": f"{ARCHIVE_REL}/lessons/week-01/01a.html",
    "lessons/week-01/01b.html": f"{ARCHIVE_REL}/lessons/week-01/01b.html",
    "lessons/week-01/01c.html": f"{ARCHIVE_REL}/lessons/week-01/01c.html",
    "lessons/week-02/02a.html": f"{ARCHIVE_REL}/lessons/week-02/02a.html",
    "samples/v2/week-02/02a.html": PREVIEW,
}


class Page(HTMLParser):
    def __init__(self, file):
        super().__init__(convert_charrefs=True)
        self.scripts, self.links, self.headings = {}, [], []
        self.script = self.heading = None
        self.feed(file.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and attrs.get("type") == "application/json" and "id" in attrs:
            self.script = attrs["id"]
            assert self.script not in self.scripts
            self.scripts[self.script] = ""
        if tag == "a" and "href" in attrs:
            self.links.append(attrs)
        if tag == "h1":
            self.heading = ""

    def handle_data(self, data):
        if self.script is not None:
            self.scripts[self.script] += data
        if self.heading is not None:
            self.heading += data

    def handle_endtag(self, tag):
        if tag == "script":
            self.script = None
        if tag == "h1" and self.heading is not None:
            self.headings.append(" ".join(self.heading.split()))
            self.heading = None


index = Page(ROOT / "index.html")
manifest = json.loads(index.scripts["published-lessons"])
catalog = json.loads(index.scripts["course-catalog"])
weeks = [w["week"] for stage in catalog for w in stage["weeks"]]
assert weeks == [f"{i:02}" for i in range(1, 33)], weeks
codes = {w + part for w in weeks for part in "ABC"}
assert manifest.keys() <= codes
paths = set()
for code, entry in manifest.items():
    assert set(entry) == {"title", "path"}
    assert entry["path"] == f"lessons/week-{code[:2]}/{code.lower()}.html"
    file = ROOT / entry["path"]
    assert file.is_file(), file
    assert Page(file).headings == [entry["title"]], (file, entry["title"])
    paths.add(entry["path"])

for relative, archived in COMPAT.items():
    file = ROOT / relative
    text = file.read_text(encoding="utf-8")
    assert 'data-legacy-archive="2026-12-14"' in text, relative
    links = Page(file).links
    assert len(links) == 1, relative
    href = links[0]["href"]
    assert f'content="0; url={href}"' in text, relative
    assert (file.parent / href).resolve() == ROOT / archived, relative
    assert (ROOT / archived).is_file(), archived

lesson_files = {p.relative_to(ROOT).as_posix() for p in (ROOT / "lessons").glob("week-*/*.html")}
compatibility_paths = set(COMPAT).intersection(lesson_files)
assert paths == lesson_files - compatibility_paths, (paths, lesson_files - compatibility_paths)
if not manifest:
    assert "新一轮从 W01 · 01A 开始" in (ROOT / "index.html").read_text(encoding="utf-8")

preview = ROOT / PREVIEW
assert preview.is_file() and PREVIEW not in paths
links = [a for a in index.links if a["href"] == PREVIEW]
assert len(links) == 2 and sum("download" in a for a in links) == 1
assert "固定 Git 基线归档" in (ROOT / "index.html").read_text(encoding="utf-8")
assert f"]({PREVIEW})" in (ROOT / "README.md").read_text(encoding="utf-8")
assert (ROOT / "archive/README.md").is_file()
assert (ARCHIVE / "ARCHIVE.md").is_file()
shared_demo = ROOT / "samples/v2/template-demo/index.html"
assert shared_demo.read_bytes() == (ARCHIVE / "samples/v2/template-demo/index.html").read_bytes()
for link in index.links:
    href = link["href"]
    if not re.match(r"^(?:[a-z]+:|#)", href, re.I):
        assert (ROOT / href.split("#", 1)[0]).is_file(), href

baseline = {}
for line in (ARCHIVE / "baseline-sha256.txt").read_text(encoding="utf-8").splitlines():
    digest, relative = line.split("  ", 1)
    assert relative not in baseline, relative
    baseline[relative] = digest
    assert sha256((ARCHIVE / relative).read_bytes()).hexdigest() == digest, relative
archive_files = {p.relative_to(ARCHIVE).as_posix() for p in ARCHIVE.rglob("*") if p.is_file()}
assert archive_files - {"ARCHIVE.md", "baseline-sha256.txt"} == baseline.keys()
assert Page(ARCHIVE / "lessons/week-01/01a.html").headings == ["超时以后，订单到底成功了吗？"]
assert Page(preview).headings == ["CPU 还没满，为什么 p99 先失控？"]

print(f"INDEX PASS: {len(paths)}/{len(codes)} current, {len(weeks)} weeks, {len(COMPAT)} legacy redirects, {len(baseline)} archived files hashed")
