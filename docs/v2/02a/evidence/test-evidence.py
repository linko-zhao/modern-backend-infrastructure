#!/usr/bin/env python3
"""Offline checks; mutated copies and tiny RESP fixtures are synthetic, never real evidence."""
import importlib.util
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
RUN = HERE / "runs/47611386275"

def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, HERE / filename)
    obj = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(obj)
    return obj

probe = module("probe", "probe.py")
verify = module("verify_probe", "verify-probe.py")

class EvidenceTests(unittest.TestCase):
    def test_resp_parser(self):
        self.assertEqual(probe.read_resp(io.BytesIO(b"+PONG\r\n")), "PONG")
        self.assertEqual(probe.read_resp(io.BytesIO(b"*3\r\n:2\r\n$3\r\nfoo\r\n$-1\r\n")), [2, "foo", None])
        for bad in (b"$4\r\nfoo\r\n", b"-ERR no\r\n", b"*2000001\r\n", b"+PONG"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                probe.read_resp(io.BytesIO(bad))

    def test_quantile_no_sample_and_nearest_rank(self):
        self.assertIsNone(probe.nearest([], .99))
        self.assertEqual(probe.nearest([1, 2, 3, 99], .99), 99)
        self.assertEqual(probe.nearest([1] * 589 + [99], .99), 1)

    def test_actual_archive(self):
        result = verify.verify(RUN)
        self.assertEqual(result["rounds"], 6)
        self.assertEqual(result["ping_samples"], 3544)
        self.assertEqual(result["failure_count"], 0)
        self.assertEqual(result["repeat_support"], [True, True])

    def test_synthetic_tampering_and_missing_metadata_rejected(self):
        for variant in ("hash", "metadata", "recomputed_summary", "unexpected_path"):
            with self.subTest(variant=variant), tempfile.TemporaryDirectory() as temp:
                dest = Path(temp) / "mutation"
                shutil.copytree(RUN, dest)
                manifest = dest / "manifest.json"
                data = json.loads(manifest.read_text())
                if variant == "hash":
                    p = dest / "r1-slow.json"
                    p.write_bytes(p.read_bytes() + b" ")
                elif variant == "metadata":
                    data["image"]["RepoDigests"] = []
                elif variant == "recomputed_summary":
                    p = dest / "summary.json"
                    rows = json.loads(p.read_text())
                    rows[0]["p99_ms"] = 0
                    p.write_text(json.dumps(rows))
                    data["files_sha256"]["summary.json"] = probe.hashlib.sha256(p.read_bytes()).hexdigest()
                else:
                    data["files_sha256"]["../other.json"] = "0" * 64
                manifest.write_text(json.dumps(data))
                with self.assertRaises((ValueError, KeyError, OSError)):
                    verify.verify(dest)

    def test_public_case_scope(self):
        public = json.loads((HERE / "runs/valkey-public-cm4.json").read_text())
        self.assertEqual(public["kind"], "public_case")
        self.assertEqual(public["status"], "author_reported")
        self.assertIsNone(public["run_id"])
        self.assertIsNone(public["environment"]["actual_valkey_version"])
        self.assertEqual(len(public["rows"]), 4)
        self.assertTrue(all(r["p99_ms"] is None for r in public["rows"]))

if __name__ == "__main__":
    unittest.main(verbosity=2)
