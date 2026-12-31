"""M2-04. Temporary independent repositories and a read-only historical replay."""
from copy import deepcopy
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
import uuid
from unittest.mock import patch

import course as P
import course_engine as E
import toolkit_evidence_inputs as io


def basis():
    return dict(engineering='source1', research='v1', contentReview='blind1', approval='controller1',
                recipe='tool1', browser='browser1', destination=dict(root='out', path='one'), delivery='d1')


def commit(repo):
    io.git(repo, 'add', '.')
    io.git(repo, '-c', 'user.name=Fixture', '-c', 'user.email=x@invalid',
           '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'fixture [skip ci]')
    return io.git(repo, 'rev-parse', 'HEAD').decode().strip()


def tool():
    runtime = dict.fromkeys('os arch python node npm lds mermaidCli puppeteer locale timezone'.split(), 'fixture')
    runtime.update(cli='1.0.0', chromium=None, sandbox=None, browserSha256=None, fonts={}, libraries={})
    return dict(locks=[io.file_info(p, b'lock') for p in ('package-lock.json', 'package.json', 'toolkit.lock.json')],
                adapter=io.file_info('scripts/toolkit_adapter.py', b'code'), runtime=runtime)


class Recovery(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = root = Path(tmp.name)
        roots = {k: str(root / k) for k in ('main', 'git', 'log', 'temp', 'out')}
        for p in roots.values():
            Path(p).mkdir()
        main, self.repo = root / 'main', root / 'git'
        io.git(main, 'init', '-q', '--object-format=sha256')
        (main / 'README.md').write_text('fixture')
        base = commit(main)
        io.git(main, 'clone', '--no-local', '-q', str(main), str(self.repo))
        self.product = root / 'temp' / 'product'
        self.product.mkdir()
        (self.product / 'index.html').write_bytes(b'<html>')
        (self.product / '.hidden').write_bytes(b'asset')
        self.auth = dict(contract='m2.v1', courseId='C', target='plain', builder='toolkit', render=None,
                         mode='single', resources={'B': 'src'}, roots=roots, lessons=['B'], main=base,
                         baseline=base, mappingDigest=io.digest('g1'), destinations=['one', 'two'])
        self.fixed = dict(contract='m2.v1', courseId='C', version='1', lessonId='B', target='plain',
                          resourceRoot='src', main=base, baseline=base, prerequisites='prev', gate='Gate A')
        self.context = dict(prerequisites='prev', gate='Gate A', states={'B': {'content': 'Draft'}})

        # Isolate 04 from 02's new course guard until the two implementations are integrated.
        def required_checks(role, lesson, target, *, selection=None):
            if (role not in E.ROLES or lesson != selection['lessonId'] or target != selection['target']
                    or selection['contract'] != 'm2.v1'):
                raise ValueError('invalid selection')
            return [role]

        guard = patch.object(P.domain, 'required_checks', required_checks)
        guard.start()
        self.addCleanup(guard.stop)

    def test_matrix_only_adds_checks(self):
        s = self.start()
        self.assertEqual(s.run['matrix']['teaching'], ['teaching', 'transfer'])
        matrix = {role: ['extra'] for role in E.ROLES}
        self.assertEqual(P.checks('B', 'plain', matrix, selection=self.fixed),
                         {role: [role, 'extra'] for role in E.ROLES})
        with self.assertRaises(ValueError):
            P.checks('other', 'plain', matrix, selection=self.fixed)

    def select(self, repo, lesson, auth, *, context, selection=None):
        self.assertEqual(lesson, 'B')
        self.assertEqual(repo, self.root / 'main')
        fixed = dict(self.fixed, authorizationDigest=io.digest(auth), target=auth['target'],
                     gate=context['gate'], prerequisites=context['prerequisites'])
        q = {k: dict(ok=False) for k in ('content', 'build', 'handoff', 'publish')}
        q['content']['ok'] = bool(context['prerequisites'] and auth['lessons'] == [lesson])
        q['build']['ok'] = auth['target'] != 'content' and context['states'][lesson]['content'] == 'Content Ready'
        return dict(selection=fixed, qualifications=q)

    def start(self):
        current = self.select(self.root / 'main', 'B', self.auth, context=self.context)
        self.id = P.M2Run.reserve(self.auth)
        self.context.update(runId=self.id, lock=self.id)
        s = P.M2Run.start(self.auth, current, controller='ctl', basis=basis(),
                          matrix={'teaching': ['transfer']}, run_id=self.id)
        self.addCleanup(s.close)
        return s

    def audit(self, s, **changes):
        return s.audit(self.auth, dict(basis(), **changes), select=self.select, context=self.context)

    def recover(self):
        s = P.M2Run.recover(self.root / 'log', self.id, controller='ctl')
        self.addCleanup(s.close)
        return s

    def freeze(self, s):
        repo = self.repo
        src = repo / 'src'
        src.mkdir()
        (src / 'content.md').write_text('[附件](data.txt)')
        (src / 'data.txt').write_bytes(b'1\n')
        files = io.inventory(src)
        cid = io.digest(dict(schema='candidate.v1', files=files))
        evidence = dict(repository='fixture')
        archive = commit(repo)
        manifest = dict(schema='m2.v1', selection=s.run['selection'], archiveCommit=archive,
                        files=files, candidateId=cid, evidenceDigest=io.digest(evidence))
        (repo / '.m2').mkdir()
        name = '.m2/manifest.json'
        (repo / name).write_bytes(io.encode(manifest))
        (repo / '.m2/domain.json').write_bytes(io.encode(evidence))
        record = commit(repo)
        io.git(repo, 'update-ref', 'refs/m2/' + record, record)
        origin = dict(repository='fixture', lessonId='B', resourceRoot='src', baseCommit=self.auth['main'],
                      archiveCommit=archive, recordCommit=record, kind='new', candidateId=cid,
                      manifest=io.file_info(name, io.encode(manifest)))
        frozen = dict(origin=origin, files=files, evidence=evidence, inputDigest=cid,
                      manifestBlob=io.git(repo, 'rev-parse', record + ':' + name).decode().strip())
        s.freeze(frozen)
        return frozen

    def proof(self, s, name):
        path = s.root / name
        path.write_text(name)
        return E.ref(s.root, path)

    def ready(self):
        s = self.start()
        self.freeze(s)
        self.assertFalse(s.run['qualifications']['build']['ok'])
        for stage in ('S4', 'S5'):
            s.record(stage, self.proof(s, stage))
        self.context['states']['B'].update(content='Content Ready',
            approval=s.run['approvals']['S5']['receipt']['sha256'], candidateId=s.run['candidate']['inputDigest'])
        if self.auth['target'] != 'content':
            self.assertEqual(self.audit(s), 'S6')
            self.assertTrue(s.run['qualifications']['build']['ok'])
            self.assertNotEqual(s.adapter_id(), s.adapter_id())
            s.record('S6', self.proof(s, 'S6'), product=self.product, entry='index.html', tool=tool())
            s.record('S7', self.proof(s, 'S7'))
        return s

    def test_identity_and_interrupted_delivery(self):
        s = self.ready()
        r = s.run
        page = r['page']
        self.assertEqual(E.m2_page(page['candidateId'], E.m2_build(self.auth, r['candidate'], tool()),
                                   'index.html', self.product), page)
        self.assertEqual(len(page['files']), 2)
        first = E.m2_delivery(r, basis()['destination'], self.product)
        other = E.m2_delivery(r, dict(root='out', path='two'), self.product)
        self.assertNotEqual(first['deliveryId'], other['deliveryId'])
        self.assertEqual(first['pageId'], other['pageId'])
        self.assertTrue(s.begin('send', first))
        s.close()
        s = self.recover()
        self.assertEqual(s.run['runId'], self.id)
        self.assertTrue(all(uuid.UUID(i).version == 4 for i in [self.id, *s.run['calls']]))
        self.assertEqual(self.audit(s, research='changed'), 'reconcile')
        out = self.root / 'out/one'
        out.mkdir()
        shutil.copy(self.product / 'index.html', out)
        with self.assertRaises(ValueError):
            s.reconcile()
        shutil.copy(self.product / '.hidden', out)
        shutil.rmtree(self.product)
        s.reconcile()
        before = s.path.stat()
        self.assertFalse(s.begin('send', first))
        self.assertEqual(before, s.path.stat())
        with self.assertRaises(ValueError):
            s.begin('send', other)
        self.assertEqual(s.run['deliveryStatus']['status'], 'Delivered')
        for status in ('Failed', 'Skipped', 'Blocked'):
            s.save('new result', status=status)
            self.assertEqual(s.run['deliveryStatus']['status'], 'Delivered')
            self.assertIsNone(s.run['publicationStatus'])
            self.assertIsNone(s.run['learning'])
        (out / '.hidden').unlink()
        self.assertEqual(self.audit(s), 'S8')
        self.assertIsNone(s.run['deliveryStatus'])

    def test_content(self):
        self.auth.update(target='content', mode=None, builder=None)
        s = self.ready()
        self.assertEqual(s.run['stage'], 'S8')
        receipt = E.m2_delivery(s.run, basis()['destination'], self.repo / 'src')
        self.assertIsNone(receipt['pageId'])
        self.assertFalse(s.run['calls'])
        with self.assertRaises(ValueError):
            s.adapter_id()

    def test_first_invalid_and_retirement(self):
        s = self.ready()
        for field, expected in [('destination','S8'), ('browser','S7'), ('recipe','S6'),
                                ('approval','S5'), ('contentReview','S4')]:
            value = dict(root='out', path='two') if field == 'destination' else 'changed'
            self.assertEqual(self.audit(s, **{field: value}), expected)
            self.assertTrue(all(k < expected for k in s.run['approvals']))
        (self.repo / 'src/data.txt').write_bytes(b'x')
        self.assertEqual(self.audit(s), 'S3')
        self.assertEqual(self.audit(s, research='new'), 'S2')
        self.assertEqual(self.audit(s, engineering='new'), 'S2')
        self.auth['lessons'] = ['C']
        self.assertEqual(self.audit(s, research='new'), 'S1')

    def test_lock_roots_and_task_identities(self):
        s = self.start()
        with self.assertRaises(BlockingIOError):
            self.recover()
        receipt = self.proof(s, 'task')
        s.task('preflight', 'select', 'seat', ['map'], [], receipt)
        with self.assertRaises(ValueError):
            s.task('research', 'study', 'seat', ['source'], [], receipt)
        for field in ('gate', 'prerequisites', 'lock'):
            saved = self.context[field]
            self.context[field] = 'other'
            self.assertEqual(self.audit(s), 'S1')
            self.context[field] = saved
        for path in ('main', 'git', 'log', 'temp', 'out'):
            p = self.root / path
            p.rename(self.root / 'old')
            p.mkdir()
            with self.assertRaises((ValueError, OSError, subprocess.CalledProcessError)):
                s.save('unsafe')
            p.rmdir()
            (self.root / 'old').rename(p)
        (self.root / 'main/empty').mkdir()
        self.assertEqual(self.audit(s), 'S1')

    def test_authorization_and_record(self):
        auth = deepcopy(self.auth)
        del auth['builder']
        self.assertEqual(P.m2_auth(auth)['builder'], 'legacy')
        for change in [dict(main='a'*40), dict(builder='unknown'), dict(target='content'), dict(render='render.json')]:
            with self.assertRaises(ValueError):
                P.m2_auth(dict(self.auth, **change))
        s = self.start()
        frozen = self.freeze(s)
        for bad in [dict(inputDigest='0'*64), dict(manifestBlob='a'*64), dict(evidence={})]:
            with self.assertRaises((ValueError, KeyError)):
                s.freeze(dict(frozen, **bad))
        s.close()
        s.path.write_bytes(E.encode(dict(s.run, status='Completed')))
        with self.assertRaises(ValueError):
            self.recover()


class Original(unittest.TestCase):
    def test_legacy(self):
        run = P.load(E.REPO / 'docs/acceptance/01A/v030/run.json')
        old = E.legacy_snapshot(E.REPO, run)
        self.assertEqual(old['status'], 'Completed')
        self.assertTrue(all(old[key] is None for key in ('deliveryStatus','publicationStatus','learning')))
        with self.assertRaises(subprocess.CalledProcessError):
            E.legacy_snapshot(E.REPO, dict(run, mainCommit='f'*64))

    def test_sys_and_status_projection(self):
        record = P.load(E.REPO / 'content/01A/sources.json')
        source = next(i for i in record['sources'] if i['id'] == 'SYS')
        old = io.git(E.REPO, 'cat-file', 'blob', source['revision'] + ':' + source['path'])
        now = E.read(E.REPO / 'curriculum-spec.md')
        self.assertEqual(E.digest(old), source['sha256'])
        self.assertNotEqual(E.digest(now), source['sha256'])
        self.assertEqual(old.splitlines(True)[33:62], now.splitlines(True)[33:62])
        draft = b'{"nested":{"status":"draft"},\r\n "status" : "draft"}\r\n'
        reviewed = draft.replace(b': "draft"', b': "reviewed"')
        ready = draft.replace(b': "draft"', b': "content-ready"')
        E.legacy_statuses([draft, reviewed, ready])
        for bad in ([draft, ready], [draft, ready, reviewed], [draft, reviewed, ready.strip()],
                    [draft, reviewed.replace(b'draft', b'reviewed'), ready], [draft, reviewed, ready + b' ']):
            with self.assertRaises(ValueError):
                E.legacy_statuses(bad)

    def test_current_directory(self):
        self.assertEqual(E.m2_catalog(E.REPO), dict(published=0, total=96, pages={}, v3=None))

    def test_directory_reconciliation(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        rel = 'lessons/week-01/01a.html'
        file = root / rel
        file.parent.mkdir(parents=True)
        file.write_bytes(b'<h1>Title</h1>')
        (root / 'previews').mkdir()
        (root / 'previews/example.html').write_bytes(file.read_bytes())
        (root / 'content').mkdir()
        status = root / 'content/STATUS.md'
        status.write_text('正式发布 **1/96**\n| 01A | [Title](01A/content.md) | Built | L1 | 已发布 |\n')
        catalog = [dict(weeks=[dict(week=f'{i:02}') for i in range(1, 33)])]
        manifest = {'01A': dict(title='Title', path=rel)}
        index = root / 'index.html'
        index.write_text('<progress id="publish-progress" value="1" max="96"></progress>' +
                         ''.join(f'<script id="{key}" type="application/json">{io.encode(value).decode()}</script>'
                                 for key, value in [('course-catalog', catalog), ('published-lessons', manifest)]))
        archived = 'archive/2026-12-14/lessons/week-01/01b.html'
        (root / archived).parent.mkdir(parents=True)
        (root / archived).write_text('<h1>Old</h1>')
        redirect = (f'<html data-legacy-archive="2026-12-14"><meta http-equiv="refresh" '
                    f'content="0; url=../../{archived}"><a href="../../{archived}">old</a></html>')
        file.with_name('01b.html').write_text(redirect)
        proof = dict(manifest['01A'], legacyId='01A', sha256=E.digest(file.read_bytes()))
        before = io.inventory(root)
        actual = E.m2_catalog(root, {'B': proof, 'unknown': None})
        self.assertEqual((actual['published'], actual['v3']), (1, {'B': proof}))
        with self.assertRaises(ValueError):
            E.m2_catalog(root, {'B': dict(proof, sha256='0'*64)})
        for path, change in [(file, redirect), (file, '<h1>Wrong</h1>'),
                             (status, status.read_text().replace('1/96', '0/96')),
                             (index, index.read_text().replace('value="1"', 'value="0"')),
                             (index, index.read_text().replace('01a.html', '01b.html')),
                             (index, index.read_text().replace('{"01A":', '{"01A":{}, "01A":'))]:
            saved = path.read_bytes()
            path.write_text(change)
            with self.assertRaises(ValueError):
                E.m2_catalog(root)
            path.write_bytes(saved)
        self.assertEqual(io.inventory(root), before)
        file.unlink()
        with self.assertRaises(ValueError):
            E.m2_catalog(root)
