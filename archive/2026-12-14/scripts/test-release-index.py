#!/usr/bin/env python3
"""Validate formal manifest against files; keep optional V2 preview separate."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = "samples/v2/week-02/02a.html"


class Page(HTMLParser):
    def __init__(self, file):
        super().__init__(convert_charrefs=True)
        self.scripts, self.links, self.headings = {}, [], []
        self.script = self.heading = None
        self.feed(file.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and attrs.get("type") == "application/json":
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
assert paths == {p.relative_to(ROOT).as_posix() for p in (ROOT / "lessons").glob("week-*/*.html")}
preview = ROOT / PREVIEW
assert preview.is_file() and PREVIEW not in paths
links = [a for a in index.links if a["href"] == PREVIEW]
assert len(links) == 2 and sum("download" in a for a in links) == 1
assert "V2 样板预览 · 非正式课件" in (ROOT / "index.html").read_text()
assert f"]({PREVIEW})" in (ROOT / "README.md").read_text()
for link in index.links:
    href = link["href"]
    if not re.match(r"^(?:[a-z]+:|#)", href, re.I):
        assert (ROOT / href.split("#", 1)[0]).is_file(), href
print(f"INDEX PASS: {len(paths)}/{len(codes)} official, {len(weeks)} weeks, matching h1/path, independent preview/download")
