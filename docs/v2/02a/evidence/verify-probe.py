#!/usr/bin/env python3
"""Independently check local evidence bytes and statistics, not attest source authenticity."""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path

PHASES = ("baseline", "slow", "recovery")
ROUNDS = [(repeat, phase) for repeat in (1, 2) for phase in PHASES]
RAW = {f"r{repeat}-{phase}.json" for repeat, phase in ROUNDS}

def need(condition, reason):
    if not condition:
        raise ValueError(reason)

def number(value):
    return type(value) in (int, float) and math.isfinite(value)

def equal(a, b):
    # JSON serialization preserves native floats, but independent calculations allow tiny rounding.
    return (number(a) and number(b) and math.isclose(a, b, rel_tol=1e-10, abs_tol=1e-9)) or a == b

def load(path):
    need(path.is_file() and not path.is_symlink() and path.stat().st_size <= 2_000_000,
         f"missing, symlink or oversized file: {path.name}")
    def invalid(x):
        raise ValueError("non-finite JSON constant: " + x)
    return json.loads(path.read_text(encoding="utf-8"), parse_constant=invalid)

def validate_clock(event):
    a, b, elapsed = (event[k] for k in ("start_ms", "end_ms", "elapsed_ms"))
    need(all(number(v) for v in (a, b, elapsed)) and 0 <= a <= b and equal(elapsed, b-a),
         "invalid event clock")

def analyze(raw, repeat, phase, manifest):
    need(raw["repeat"] == repeat and raw["phase"] == phase, "phase mismatch")
    need(raw["complete"] is True, "round not complete")
    need(number(raw["observation_elapsed_ms"]) and raw["observation_elapsed_ms"] >= 6000, "short window")
    need(raw["before_dbsize"] == raw["after_dbsize"] == 0, "keyspace mismatch")
    need(all(set(raw[when]) == {"cpu", "commandstats", "stats"} for when in ("before", "after")),
         "missing INFO snapshots")
    pings = raw["pings"]
    need(type(pings) is list and 0 < len(pings) <= 1000, "unexpected sample length")
    prev_end = 0
    times, overlapping = [], []
    event = raw["injection"]
    if phase == "slow":
        need(type(event) is dict and event["result"] == "ok" and
             event["reply"] == manifest["protocol"]["expected_reply"], "missing/bad EVAL")
        validate_clock(event)
        need(1000 <= event["start_ms"] < 6000, "injection outside observation window")
    else:
        need(event is None, "unexpected injection")
    for i, item in enumerate(pings, start=1):
        validate_clock(item)
        need(item["index"] == i and item["start_ms"] >= prev_end and item["start_ms"] < 6000,
             "invalid closed-loop order")
        need(item["end_ms"] <= raw["observation_elapsed_ms"], "sample after window")
        need(item["result"] == "ok", "complete run includes failure")
        prev_end = item["end_ms"]
        times.append(item["elapsed_ms"])
        if event is not None and max(item["start_ms"], event["start_ms"]) <= min(item["end_ms"], event["end_ms"]):
            overlapping.append(item["elapsed_ms"])
    times.sort()
    eval_us = []
    for entry in raw["slowlog"]:
        need(type(entry) is list and len(entry) >= 4 and number(entry[2]) and entry[2] >= 0 and
             type(entry[3]) is list and entry[3], "invalid slowlog entry")
        if entry[3][0].upper() == "EVAL":
            need(entry[3][1:] == [manifest["protocol"]["script"], "0"], "mismatched EVAL slowlog entry")
            eval_us.append(entry[2])
    expected = {"attempts": len(times), "success": len(times), "timeouts": 0, "other_errors": 0,
                "p95_ms": times[math.ceil(len(times)*.95)-1],
                "p99_ms": times[math.ceil(len(times)*.99)-1], "max_ms": times[-1],
                "overlap_count": len(overlapping), "overlap_max_ms": max(overlapping) if overlapping else None,
                "eval_client_rtt_ms": event["end_ms"] - event["start_ms"] if event else None,
                "eval_slowlog_us": eval_us, "before_dbsize": 0, "after_dbsize": 0}
    need(expected.keys() == raw["summary"].keys() and
         all(equal(value, raw["summary"][key]) for key, value in expected.items()), "raw summary mismatch")
    return expected

def verify(directory):
    manifest = load(directory / "manifest.json")
    need(manifest["schema"] == "mbi-02a-probe/v1" and manifest["kind"] == "isolated_real_probe",
         "schema/kind mismatch")
    need(manifest["status"] == "observed", "run not observed")
    need(re.fullmatch(r"mbi-02a-[a-f0-9]{16}", manifest["run_id"]), "run ID missing")
    need(re.fullmatch(r"(?:[a-f0-9]{40}|[a-f0-9]{64})", manifest["source_commit"]), "missing source commit")
    need(manifest["expected_version"] == manifest["server"]["redis_version"] == "8.12.1", "version mismatch")
    need(re.fullmatch(r"sha256:[0-9a-f]{64}", manifest["image"]["Id"]) and
         any(re.fullmatch(r"redis@sha256:[0-9a-f]{64}", x) for x in manifest["image"]["RepoDigests"]),
         "missing image identity")
    need(manifest["config"] == {"io-threads": "1", "save": "", "appendonly": "no",
                               "slowlog-log-slower-than": "1000", "slowlog-max-len": "128"}, "profile mismatch")
    need(manifest["actual_resource_limits"] == {"NanoCpus": 2_000_000_000, "Memory": 536870912, "PidsLimit": 128}
         and manifest["host_port_binding"]["HostIp"] == "127.0.0.1", "isolation mismatch")
    need(manifest["cleanup"] == {"attempted": True, "confirmed_absent": True}, "cleanup not confirmed")
    protocol = manifest["protocol"]
    need(protocol["load"] == "closed_loop_ping" and protocol["duration_s"] == 6 and
         protocol["interval_after_response_s"] == .01 and protocol["injection_s"] == 1 and
         protocol["socket_timeout_s"] == 3 and protocol["repeats"] == 2 and
         protocol["phases"] == list(PHASES) and protocol["script"] ==
         "local x=0; for i=1,5000000 do x=x+i end; return x" and
         protocol["expected_reply"] == 12500002500000, "protocol mismatch")
    need(manifest["files_sha256"].keys() == RAW | {"summary.json"}, "missing/unexpected raw paths")
    for name, sha in manifest["files_sha256"].items():
        path = directory / name
        need(path.is_file() and not path.is_symlink() and path.stat().st_size <= 2_000_000, f"unsafe raw file: {name}")
        need(hashlib.sha256(path.read_bytes()).hexdigest() == sha, f"hash mismatch: {name}")
    summary = load(directory/"summary.json")
    need(len(summary) == len(ROUNDS), "missing summary rows")
    results = {}
    for (repeat, phase), row in zip(ROUNDS, summary):
        name = f"r{repeat}-{phase}.json"
        actual = analyze(load(directory/name), repeat, phase, manifest)
        expected = {"file": name, "repeat": repeat, "phase": phase, "complete": True, **actual}
        need(expected.keys() == row.keys() and all(equal(v, row[k]) for k, v in expected.items()),
             "aggregate summary mismatch: " + name)
        results[repeat, phase] = actual
    # Narrow diagnostic, not a universal significance test: each injected round has an overlapping
    # PING that exceeds *both* its baseline and recovery maxima; one matching EVAL slowlog entry.
    supports = []
    for repeat in (1, 2):
        base, slow, recover = [results[repeat, p] for p in PHASES]
        supports.append(bool(len(slow["eval_slowlog_us"]) == 1 and slow["overlap_count"] > 0 and
                             slow["overlap_max_ms"] > max(base["max_ms"], recover["max_ms"])))
    return {"run_id": manifest["run_id"], "checks": {"parse": "pass", "record_integrity": "pass",
            "statistics": "pass", "origin": "requires original run/source-check; hashes are not attestation",
            "mechanism": "supports_window_overlap_in_both_repeats" if all(supports) else "inconclusive"},
            "rounds": len(summary), "ping_samples": sum(r["attempts"] for r in summary),
            "failure_count": sum(r["timeouts"]+r["other_errors"] for r in summary),
            "repeat_support": supports}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(verify(args.directory), indent=2))
    except (ValueError, OSError, KeyError, TypeError, AttributeError) as error:
        parser.exit(1, f"Evidence verification failed: {error}\n")
