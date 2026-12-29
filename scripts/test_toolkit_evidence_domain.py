"""MBI-only fixed object checks. Requires the immutable #25 objects, never a checkout."""
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import toolkit_evidence_domain as mbi
import toolkit_evidence_inputs as io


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
            paths = {key: str(root / key) for key in mbi.EXTERNAL}
            pr = dict(number=25, state='open', draft=True, head=dict(sha=mbi.RECORD),
                      base=dict(ref='main'))
            Path(paths['TOOLKIT_PR']).write_bytes(io.encode(pr))
            schedule = Path(paths['TOOLKIT_AUTOMATION'])
            schedule.write_bytes(io.encode(dict(id='test', enabled=False)))
            with patch.dict(os.environ, paths):
                before = mbi.protect(REPO, 'before')
                mbi.validate(REPO, before)
                self.assertEqual(before['oldPreview']['kind'], 'absent')
                schedule.write_bytes(io.encode(dict(id='test', enabled=True)))
                with self.assertRaisesRegex(ValueError, 'paused'):
                    mbi.validate(REPO, mbi.protect(REPO, 'after'))
                pr['head']['sha'] = '0' * 64
                Path(paths['TOOLKIT_PR']).write_bytes(io.encode(pr))
                with self.assertRaisesRegex(ValueError, 'PR #25 drift'):
                    mbi.validate(REPO, mbi.protect(REPO, 'after'))
                schedule.unlink()
                with self.assertRaises(FileNotFoundError):
                    mbi.protect(REPO, 'after')


if __name__ == '__main__':
    unittest.main()
