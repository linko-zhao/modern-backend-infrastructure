"""MBI-only fixed object checks. Requires the immutable #25 objects, never a checkout."""
import os
from pathlib import Path
import re
import tempfile
import unittest
from unittest.mock import patch

import toolkit_evidence_domain as mbi
import toolkit_evidence_inputs as io
from test_toolkit_evidence_external import EXPECTED, RETIRED


REPO = Path(__file__).resolve().parents[1]
INPUT_DIGEST = '1b7f1acb6c127256c0580da58388002a98a97225d60d29bedda4a5ac3ddf4da3'


class HistoricalInputs(unittest.TestCase):
    def test_01b(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = Path(tmp)
            source = r / 'source'
            source.mkdir()
            (r / 'control').mkdir()
            origin, files, mermaid = io.freeze(REPO, r)
            self.assertEqual(origin['candidateId'], mbi.CANDIDATE)
            self.assertEqual(io.read(r / 'control/manifest'), mbi.blob(REPO, mbi.RECORD, mbi.MANIFEST))
            self.assertTrue(mermaid)
            self.assertEqual(len(files), 33)
            self.assertEqual(files, io.inventory(source))
            self.assertEqual(io.digest(dict(schema='candidate.v1', files=files)), INPUT_DIGEST)
            self.assertNotEqual(INPUT_DIGEST, origin['candidateId'])
            self.assertEqual(io.tree(source), io.git_tree(REPO, mbi.RECORD, mbi.ROOT))
            self.assertFalse(any(f['path'].startswith(('labs/', 'docs/')) for f in files))

    def test_manifest(self):
        raw = mbi.blob(REPO, mbi.RECORD, mbi.MANIFEST)
        original = mbi.blob
        first, rest = raw.split(b'\n', 1)
        for changed in (rest, raw + first + b'\n', raw.replace(b'card.md', b'../card.md'),
                        raw.replace(b'card.md', b'a.md'), b'0' + raw[1:]):
            def fetch(repo, commit, name):
                return changed if name == mbi.MANIFEST else original(repo, commit, name)
            # Even assuming the manifest itself was re-pinned, its inventory must agree.
            with patch.object(mbi, 'blob', fetch), patch.object(mbi, 'MANIFEST_SHA', io.sha(changed)):
                with self.assertRaisesRegex(ValueError, 'manifest mismatch'):
                    mbi.archive(REPO, None)

    def test_local(self):
        mbi.check_local(REPO)
        with patch.object(io, 'read', return_value=b'changed'):
            with self.assertRaisesRegex(ValueError, 'index.html'):
                mbi.check_local(REPO)

    def test_external_fixture(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            paths = dict(TOOLKIT_PR=str(root / 'pr'), TOOLKIT_AUTOMATION=str(root / 'schedule'),
                         TOOLKIT_PREVIEW=str(root / 'old'))
            pr = dict(number=25, state='open', draft=True, head=dict(sha=mbi.RECORD),
                      base=dict(ref='main'))
            Path(paths['TOOLKIT_PR']).write_bytes(io.encode(pr))
            schedule = Path(paths['TOOLKIT_AUTOMATION'])
            schedule.write_bytes(io.encode(dict(id='test', enabled=False)))
            with patch.dict(os.environ, paths, clear=True, PATH=os.environ['PATH']):
                before = mbi.protect(REPO, 'before')
                mbi.validate(REPO, before)
                self.assertEqual(before['oldPreview']['kind'], 'absent')
                schedule.write_bytes(io.encode(dict(id='test', enabled=True)))
                with self.assertRaisesRegex(ValueError, 'paused'):
                    mbi.validate(REPO, mbi.protect(REPO, 'after'))
                schedule.write_bytes(io.encode(dict(id='test', enabled=False)))
                pr['head']['sha'] = '0' * 64
                Path(paths['TOOLKIT_PR']).write_bytes(io.encode(pr))
                with self.assertRaisesRegex(ValueError, 'PR #25 drift'):
                    mbi.validate(REPO, mbi.protect(REPO, 'after'))
                schedule.unlink()
                with self.assertRaises(FileNotFoundError):
                    mbi.protect(REPO, 'after')

    def test_archived_task_identity(self):
        audit = mbi.blob(REPO, mbi.BASE, 'archive/2026-12-14/docs/v2/audit/baseline-audit.md')
        task, = re.findall(rb'Automation_([0-9a-f]{32})\b', audit)
        self.assertEqual(mbi.AUTOMATION_ID_SHA256, io.sha(task))

    def test_retired_schedule_and_pr(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        cloud, schedule = root / 'cloud', root / 'schedule'
        cloud.mkdir()
        (root / 'control').mkdir()
        pr = dict(number=25, state='open', draft=True, head=dict(sha=mbi.RECORD),
                  base=dict(ref='main'))
        io.write(root / 'pr', io.encode(pr))
        io.write(schedule, io.encode(RETIRED))
        with patch.dict(os.environ, clear=True, PATH=os.environ['PATH'], TOOLKIT_PR=str(root / 'pr'),
                        TOOLKIT_AUTOMATION=str(schedule), TOOLKIT_CLOUD_PREVIEW_ROOT=str(cloud),
                        TOOLKIT_PREVIEW=str(cloud / 'old')):
            with self.assertRaisesRegex(ValueError, 'retired automation'):
                mbi.validate(REPO, mbi.protect(REPO, 'before'))  # Synthetic ID, real MBI pin.
            self.enterContext(patch.object(mbi, 'AUTOMATION_ID_SHA256', EXPECTED))
            before = io.snapshot(REPO, root, 'before')
            after = io.snapshot(REPO, root, 'after')
            self.assertEqual(set(before['external']), {'archiveTree', 'recordTree', 'candidatePR',
                                                      'schedule', 'oldPreview'})
            self.assertEqual(before['external']['schedule'], io.digest(RETIRED))
            self.assertEqual(io.changes(before, after), [])
            drift = root / 'drift'
            (drift / 'control').mkdir(parents=True)
            initial = io.snapshot(REPO, drift, 'before')
            schedule.unlink()
            with self.assertRaises(FileNotFoundError):
                mbi.protect(REPO, 'after')
            io.write(schedule, io.encode(dict(RETIRED, scope='all')))
            changed = io.snapshot(REPO, drift, 'after')
            schedule.unlink()
        io.verify_inputs(REPO, root, None, before, after)
        self.assertEqual(io.changes(initial, changed), ['/external/schedule'])
        with self.assertRaisesRegex(ValueError, 'retired automation'):
            io.verify_inputs(REPO, drift, None, initial, changed)
        proof = io.decode(io.read(root / 'control/after.external.json'))
        self.assertEqual(proof['schedule'], dict(source=str(schedule), kind='state', value=RETIRED))
        proof['candidatePR']['value']['draft'] = False
        with self.assertRaisesRegex(ValueError, 'PR #25 drift'):
            mbi.validate(REPO, proof)

    def test_deleted_and_cloud(self):
        task = '0123456789abcdef' * 2
        receipt = dict(source='scheduler', event='deleted', taskId=task,
                       deletedAt='2020-01-01T00:00:00Z', recordSha256=io.sha(b'mbi fixture'))
        deleted = dict(id=task, status='deleted', receipt=receipt)
        pin = '1007601be076af59dda17643b1a093b4aa51beb070d404af355c3abe6eccd22d'
        pr = dict(number=25, state='open', draft=True, head=dict(sha=mbi.RECORD),
                  base=dict(ref='main'))
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        cloud = root / 'cloud'
        cloud.mkdir()
        (root / 'control').mkdir()
        io.write(root / 'pr', io.encode(pr))
        io.write(root / 'schedule', io.encode(deleted))
        self.assertIn('TOOLKIT_CLOUD_PREVIEW_ROOT', mbi.EXTERNAL)
        with patch.dict(os.environ, clear=True, PATH=os.environ['PATH'], TOOLKIT_PR=str(root / 'pr'),
                        TOOLKIT_AUTOMATION=str(root / 'schedule'), TOOLKIT_DELETION_SHA256=pin,
                        TOOLKIT_CLOUD_PREVIEW_ROOT=str(cloud), TOOLKIT_PREVIEW=str(cloud / 'old')):
            with self.assertRaises(ValueError):  # Synthetic ID cannot stand in for the MBI task.
                mbi.validate(REPO, mbi.protect(REPO, 'before'))
            self.enterContext(patch.object(mbi, 'AUTOMATION_ID_SHA256', io.sha(task.encode())))
            before = io.snapshot(REPO, root, 'before')
            self.assertEqual(set(before['external']), {'archiveTree', 'recordTree', 'candidatePR',
                                                      'schedule', 'oldPreview'})
            self.assertEqual(before['external']['schedule'], pin)
            self.assertEqual(before['external']['oldPreview'], io.digest(None))
            with patch.dict(os.environ, TOOLKIT_PREVIEW=str(root / 'elsewhere')), \
                    patch.object(io, 'preview') as reader, self.assertRaises(ValueError):
                mbi.protect(REPO, 'after')
            reader.assert_not_called()
            after = io.snapshot(REPO, root, 'after')
            drift = root / 'drift'
            (drift / 'control').mkdir(parents=True)
            initial = io.snapshot(REPO, drift, 'before')
            io.write(cloud / 'old', b'new preview')
            changed = io.snapshot(REPO, drift, 'after')
        self.assertEqual(io.changes(before, after), [])
        io.verify_inputs(REPO, root, None, before, after)  # Offline, without the capture environment.
        self.assertEqual(io.changes(initial, changed), ['/external/oldPreview'])
        with self.assertRaisesRegex(ValueError, 'oldPreview.*absent.*file'):
            io.verify_inputs(REPO, drift, None, initial, changed)
        proof = io.decode(io.read(root / 'control/after.external.json'))
        for change in (dict(number=26), dict(state='closed'), dict(draft=1),
                       dict(head=dict(sha='0' * 64)), dict(base=dict(ref='other'))):
            proof['candidatePR']['value'] = dict(pr, **change)
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, 'PR #25 drift'):
                mbi.validate(REPO, proof)
        proof['candidatePR']['value'] = pr
        proof['schedule'].pop('approvedSha256')
        with self.assertRaises(ValueError):
            mbi.validate(REPO, proof)


if __name__ == '__main__':
    unittest.main()
