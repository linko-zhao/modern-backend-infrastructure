#!/usr/bin/env python3
"""Static validation for builder-generated V2 standalone HTML (standard library only).

This is not an HTML5 conformance checker or a browser accessibility test.
Use smoke-lesson.mjs for real-browser interaction and offline checks.
"""
import argparse
import collections
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit, unquote
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROLES = {'guide', 'system', 'mechanism', 'experiment', 'implementation', 'verification', 'review'}
COURSE_KINDS = {'orientation', 'mechanism', 'experiment', 'evidence', 'acceptance'}
LDS_CONTROLS = ('previous', 'next', 'play', 'reset', 'status', 'step', 'explanation', 'feedback', 'predictions')
MARKDOWN = 'mbi-markdown-lds-v1'
DOWNLOAD = re.compile(
    r'data:(?:text/plain|application/(?:json|pdf|octet-stream)|image/(?:png|jpeg|gif|webp|svg\+xml))'
    r";base64,[A-Za-z0-9+/]*={0,2}(?:#[A-Za-z0-9%._~!*'()-]+)?\Z"
)
FORBIDDEN = {'iframe', 'frame', 'frameset', 'object', 'embed', 'base', 'link', 'form'}
NETWORK_JS = re.compile(
    r'\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(|'
    r'\b(?:navigator\s*\.\s*serviceWorker|importScripts)\b|\bimport\s*\('
)
CSS_URL = re.compile(r'url\(\s*([^)]+?)\s*\)', re.I)
TOKEN = re.compile(r'(?<![\w-])--([\w-]+)\s*:\s*([^;{}]+)(?:;|(?=\})|$)', re.M)
CSP = {
    'default-src': ["'none'"], 'script-src': ["'unsafe-inline'"],
    'style-src': ["'unsafe-inline'"], 'img-src': ['data:', 'blob:'],
    'connect-src': ["'none'"], 'font-src': ["'none'"], 'object-src': ["'none'"],
    'base-uri': ["'none'"], 'form-action': ["'none'"],
}

class Lesson(HTMLParser):
    def __init__(self, file):
        super().__init__(convert_charrefs=True)
        self.file = file
        self.errors = []
        self.ids = collections.Counter()
        self.refs = []
        self.css = []
        self.inline_styles = []
        self.scripts = []
        self.configs = []
        self.capture = None
        self.raw = []
        self.counts = collections.Counter()
        self.roles = set()
        self.workbenches = []
        self.handout = False
        self.details_depth = 0
        self.primary_sections = []
        self.nav_links = []
        self.in_toc = False
        self.primary = None
        self.lang = None
        self.charset = None
        self.csp = None
        self.generator = None

    def check(self, condition, message):
        if not condition:
            self.errors.append(f"L{self.getpos()[0]}: {message}")

    def css_check(self, css):
        self.check(not re.search(r'@import\b', css, re.I), 'CSS @import is not offline')
        for raw in CSS_URL.findall(css):
            target = raw.strip().strip('"\'')
            self.check(target.startswith(('#', 'data:image/')), 'External CSS URL: ' + target)
            if target.startswith('#'):
                self.refs.append(target)

    def handle_starttag(self, tag, attributes):
        a = dict(attributes)
        self.counts[tag] += 1
        self.check(len(a) == len(attributes), 'Duplicate attribute')
        markdown = self.generator == MARKDOWN
        workbench_form = markdown and tag == 'form' and (
            'data-workbench-predictions' in a or 'data-workbench-parameters' in a)
        self.check(tag not in FORBIDDEN or workbench_form, 'Disallowed element: ' + tag)
        self.check(not any(k.startswith('on') for k in a), 'Inline event handler not allowed')
        if markdown:
            if tag == 'main' and 'data-mbi-course' in a:
                self.counts['course-preview'] += 1
            classes = (a.get('class') or '').split()
            for marker in ('lds-page-shell', 'lds-page-content', 'lds-toc'):
                if marker in classes:
                    self.counts[marker] += 1
            if tag == 'h2' and 'data-mbi-toc-heading' in a:
                self.primary_sections.append(a.get('id'))
                if 'data-mbi-section-kind' in a:
                    self.roles.add(a['data-mbi-section-kind'])
            if 'data-mbi-workbench' in a:
                self.workbenches.append(a.get('id'))
                self.check(bool(a.get('id')), 'Workbench ID missing')
            for control in LDS_CONTROLS:
                if 'data-workbench-' + control in a:
                    self.counts['lds-workbench:' + control] += 1
            if 'data-mbi-toc-parent' in a:
                self.refs.append('#'+a['data-mbi-toc-parent'])
        if 'id' in a:
            self.ids[a['id']] += 1
            self.check(bool(a['id']), 'Empty id')
        if tag == 'html':
            self.lang = a.get('lang')
        if tag == 'meta':
            if 'charset' in a:
                self.charset = a['charset']
            if a.get('name') == 'generator':
                self.generator = a.get('content')
            if a.get('http-equiv', '').lower() == 'content-security-policy':
                self.csp = a.get('content')
            self.check(a.get('http-equiv', '').lower() != 'refresh', 'Meta refresh disallowed')
        for field in ('src', 'poster', 'data', 'srcset', 'action', 'formaction', 'ping', 'background'):
            if field in a:
                allowed = field == 'src' and tag == 'img' and (a[field] or '').startswith('data:image/')
                self.check(allowed, f'Unembedded resource or navigation: {tag}.{field}')
        if 'style' in a:
            self.inline_styles.append(a['style'])
            self.css_check(a['style'])
        for k in ('marker-start','marker-mid','marker-end','clip-path','mask','fill','stroke','filter'):
            if k in a:
                self.css_check(a[k])
        for k in ('aria-controls','aria-labelledby','aria-describedby','for','data-open-details'):
            if k in a:
                self.refs.extend('#'+x for x in a[k].split())
        for attribute in ('href', 'xlink:href'):
            if attribute not in a:
                continue
            href = a[attribute] or ''
            if tag != 'a':
                self.check(href.startswith('#'), 'Non-anchor href must reference an internal fragment')
                self.refs.append(href)
                continue
            if markdown and 'download' in a and DOWNLOAD.fullmatch(href):
                continue
            self.check(bool(href), 'Empty link')
            uri = urlsplit(href)
            if uri.scheme:
                self.check(uri.scheme in ('http','https') and bool(uri.netloc) and not uri.username and not uri.password,
                           'Only explicit HTTP(S) source links')
            else:
                self.check(not uri.netloc and not href.startswith('//'), 'Protocol-relative link disallowed')
                if not uri.path:
                    self.check(bool(uri.fragment), 'Empty fragment')
                    self.refs.append('#'+unquote(uri.fragment))
                else:
                    self.check(not markdown, 'Markdown preview must embed local destinations: '+href)
                    target = self.file.parent / unquote(uri.path)
                    self.check(target.exists() and target.is_file(), 'Missing local navigation target: '+href)
                    # Builder emits same-document anchor references only; cross-page anchors are navigational.
        if tag in ('script','style'):
            self.check(self.capture is None, 'Nested raw text block')
            self.capture = (tag, a)
            self.raw = []
        if tag == 'section' and 'data-section-roles' in a:
            roles = set(a['data-section-roles'].split())
            self.check(bool(roles) and roles <= ROLES, 'Unknown section semantic roles')
            self.roles.update(roles)
        if tag == 'section' and 'data-section-roles' in a:
            primary = 'data-nav-primary' in a
            child = 'data-nav-parent' in a
            self.check(primary != child, 'Section must declare primary or parent navigation role')
            if primary:
                self.primary = a.get('id')
                self.primary_sections.append(self.primary)
            else:
                self.check(bool(self.primary) and a.get('data-nav-parent') == self.primary,
                           'Subsection must follow owning primary section')
        if tag == 'nav' and 'data-lesson-toc' in a:
            self.in_toc = True
            self.counts['lesson-toc'] += 1
        if self.in_toc and tag == 'a':
            self.nav_links.append(a.get('href'))
        self.check('data-toc' not in a and 'data-toc-parent' not in a, 'Legacy secondary TOC marker disallowed')
        if tag == 'details':
            self.details_depth += 1
            if a.get('id') == 'lesson-handout' or 'data-handout' in a:
                self.handout = True
                self.check('data-handout' in a and 'open' not in a, 'Handout must default closed')
            if 'data-pseudocode' in a:
                self.check('open' not in a, 'Pseudocode must default closed')
            if 'data-review-answer' in a:
                self.counts['review-answer'] += 1
                self.check('open' not in a, 'Answer must default closed')
            if 'data-source' in a:
                self.counts['source-details'] += 1
                self.check('open' not in a, 'Source must default closed')
            if 'data-advanced' in a:
                self.counts['advanced-details'] += 1
                self.check('open' not in a and 'hidden' in a, 'Advanced controls must default hidden and closed')
        if 'data-system-map' in a:
            self.check(not markdown or not self.details_depth, 'Unified system map must be in visible reading')
            self.counts['system-map'] += 1
        if 'data-workbench' in a:
            self.workbenches.append(a.get('id'))
            self.check(bool(a.get('id') and a.get('data-model')), 'Workbench ID/model missing')
        if 'data-action' in a:
            self.counts['action:'+a['data-action']] += 1

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_data(self, data):
        if self.capture:
            self.raw.append(data)

    def handle_endtag(self, tag):
        if tag == "nav":
            self.in_toc = False
        if tag == "details":
            self.details_depth -= 1
        if self.capture and self.capture[0] == tag:
            kind, attrs = self.capture
            raw = ''.join(self.raw)
            self.capture = None
            if kind == 'style':
                self.css.append(raw)
                self.css_check(raw)
            elif attrs.get('type') == 'application/json':
                try:
                    value = json.loads(raw)
                    if 'data-workbench-config' in attrs or 'data-mbi-workbench-config' in attrs:
                        self.configs.append(value)
                except ValueError as e:
                    self.check(False, f'Invalid embedded JSON: {e}')
            else:
                self.check(attrs.get('type', '') in ('', 'text/javascript'), 'Unsupported script type')
                self.check(not NETWORK_JS.search(raw), 'Network/dynamic import API in inline script')
                self.scripts.append(raw)

    def finish(self, root):
        self.check(not self.capture, 'Unclosed script/style')
        self.check(self.counts['lesson-toc'] == 1 and self.nav_links == ['#'+x for x in self.primary_sections if x],
                   'TOC must exactly match primary teaching sections in order')
        for ident, n in self.ids.items():
            self.check(n == 1, 'Duplicate id: '+ident)
        for ref in self.refs:
            self.check(self.ids[ref[1:]] == 1, 'Missing/ambiguous internal reference: '+ref)
        self.check(self.lang == 'zh-CN' and (self.charset or '').lower() == 'utf-8', 'UTF-8 zh-CN required')
        markdown = self.generator == MARKDOWN
        self.check(markdown or self.generator == 'mbi-lesson-builder-v2', 'Wrong generator')
        self.check(self.counts['h1'] == 1 and self.counts['main'] == 1, 'Expected one h1 and one main')
        if markdown:
            for marker in ('lds-page-shell', 'lds-page-content', 'lds-toc'):
                self.check(self.counts[marker] == 1, 'Expected one '+marker)
            if self.counts['course-preview']:
                self.check(COURSE_KINDS <= self.roles, 'Course section coverage incomplete: '+str(COURSE_KINDS-self.roles))
                self.check(self.handout and self.counts['review-answer'] >= 1, 'Course requires independent handout and hidden answers')
                self.check(self.counts['system-map'] >= 1, 'Course requires unified order topology')
        else:
            self.check(self.roles == ROLES, 'Semantic role coverage incomplete: '+str(ROLES-self.roles))
            self.check(self.handout and self.counts['review-answer'] >= 1, 'Handout and hidden review answers required')
            self.check(self.counts['system-map'] >= 1, 'Unified system map required')
        directives = {}
        for directive in (self.csp or '').split(';'):
            parts = directive.split()
            if parts:
                self.check(parts[0] not in directives, 'Duplicated CSP directive: '+parts[0])
                directives[parts[0]] = parts[1:]
        self.check(set(directives) == set(CSP), 'Unexpected CSP directive (may override offline restrictions)')
        for directive, expected in CSP.items():
            self.check(directives.get(directive) == expected, f'Offline CSP requirement {directive}')
        self.check(len(self.configs) == len(self.workbenches), 'Workbench configuration count mismatch')
        self.check({c.get('key') for c in self.configs} == set(self.workbenches), 'Workbench config keys mismatch')
        all_css = '\n'.join(self.css)
        if markdown:
            for control in LDS_CONTROLS:
                self.check(self.counts['lds-workbench:'+control] == len(self.workbenches), 'Missing/extra LDS Workbench '+control)
            vendor = root/'vendor'/'lds'
            lock = json.loads((vendor/'vendor-lock.json').read_text(encoding='utf8'))
            version = lock['version']
            if not re.fullmatch(r'\d+\.\d+\.\d+(?:-[\w.-]+)?', version, re.ASCII):
                raise ValueError('Invalid LDS version')
            archive = vendor/f'learning-design-system-{version}.zip'
            if hashlib.sha256(archive.read_bytes()).hexdigest() != lock['sha256']:
                raise ValueError('LDS archive SHA-256 mismatch')
            with ZipFile(archive) as zip_file:
                expected_root = zip_file.read('styles/tokens.css').decode('utf8')
                styles = ['styles/layout.css', 'styles/controls.css', 'diagrams/figure.css']
                runtimes = ['runtime/figure.js']
                if self.workbenches:
                    styles.append('workbench/workbench.css')
                    runtimes.extend(['runtime/controls.js', 'workbench/workbench.js'])
                for name in styles:
                    self.check(all_css.count(zip_file.read(name).decode('utf8')) == 1,
                               'Expected one pinned LDS stylesheet: ' + name)
                for name in runtimes:
                    self.check(self.scripts.count(zip_file.read(name).decode('utf8')) == 1,
                               'Expected one pinned LDS runtime: ' + name)
            self.check(all_css.startswith(expected_root), 'CSS must start with pinned LDS tokens')
        else:
            for action in ('prev','next','play','reset','save','clear'):
                self.check(self.counts['action:'+action] == len(self.workbenches), 'Missing/extra player action: '+action)
            self.check(self.counts['advanced-details'] == len(self.workbenches), 'Advanced parameter fold count mismatch')
            design = (root/'design.md').read_text(encoding='utf8')
            match = re.search(r'```css\s*\n(:root\s*\{[^}]+\})\s*\n```', design)
            self.check(match is not None, 'No canonical token block')
            expected_root = match[1] if match else ''
            self.check(expected_root in all_css, 'CSS token block differs from design.md')
        if expected_root:
            def declarations_in(css):
                return [(k,v.strip()) for k,v in TOKEN.findall(re.sub(r'/\*.*?\*/','',css,flags=re.S))]
            expected = dict(declarations_in(expected_root))
            declarations = collections.defaultdict(list)
            for frag in [all_css, *self.inline_styles]:
                for k,v in declarations_in(frag):
                    if k in expected:
                        declarations[k].append(v)
            for k,v in expected.items():
                self.check(declarations[k] == [v], 'Duplicate/overridden canonical token: --'+k)
        self.check(len(self.scripts) >= 2 and bool(self.css), 'Inline runtime/init/style required')
        with TemporaryDirectory() as directory:
            for i, code in enumerate(self.scripts):
                js = Path(directory)/f'script-{i}.js'
                js.write_text(code,encoding='utf8')
                result = subprocess.run(['node','--check',str(js)],capture_output=True,text=True)
                if result.returncode:
                    self.errors.append('JavaScript syntax: '+result.stderr.strip())

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('file',type=Path)
    args=cli.parse_args()
    root=Path(__file__).resolve().parent.parent
    file=args.file.resolve()
    try:
        data=file.read_text(encoding='utf8')
        parser=Lesson(file)
        parser.feed(data)
        parser.close()
        parser.finish(root)
        if parser.errors:
            print('\n'.join(parser.errors),file=sys.stderr)
            return 1
        print(f'Static PASS: {file.name}; {len(parser.ids)} ids; {len(parser.workbenches)} workbench(es); '
              'references, structure, embedded resources, canonical tokens, JS syntax, offline CSP')
        print('Not a real-browser interaction / visual / accessibility result.')
        return 0
    except (OSError, ValueError, TypeError, AttributeError) as e:
        print(str(e),file=sys.stderr)
        return 1

if __name__ == '__main__':
    sys.exit(main())
