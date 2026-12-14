#!/usr/bin/env python3
"""Isolated Redis 8.12.1 closed-loop interference probe, not an order API load test."""
import argparse
import datetime as dt
import hashlib
import json
import math
import os
import platform
import secrets
import socket
import subprocess
import threading
import time
from pathlib import Path

VERSION = "8.12.1"
IMAGE = "redis:" + VERSION
SCRIPT = "local x=0; for i=1,5000000 do x=x+i end; return x"
EXPECTED = 12500002500000
DURATION_S = 6
INTERVAL_S = 0.01
INJECTION_S = 1
SOCKET_TIMEOUT_S = 3
THRESHOLD_US = 1000

def utc():
    return dt.datetime.now(dt.timezone.utc).isoformat()

def command(*args, timeout=60):
    return subprocess.check_output(args, text=True, stderr=subprocess.STDOUT, timeout=timeout).strip()

def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def info(s):
    return dict(line.split(":", 1) for line in s.splitlines() if line and not line.startswith("#") and ":" in line)

def read_resp(stream):
    line = stream.readline()
    if not line.endswith(b"\r\n"):
        raise ValueError("truncated RESP")
    tag, value = line[:1], line[1:-2]
    if tag == b"-":
        raise ValueError("Redis error: " + value.decode("utf-8", "replace"))
    if tag == b"+":
        return value.decode()
    if tag == b":":
        return int(value)
    if tag in (b"$", b"*"):
        n = int(value)
        if n == -1:
            return None
        if not 0 <= n <= 2_000_000:
            raise ValueError("response too large")
        if tag == b"*":
            return [read_resp(stream) for _ in range(n)]
        body = stream.read(n + 2)
        if len(body) != n + 2 or not body.endswith(b"\r\n"):
            raise ValueError("truncated bulk string")
        return body[:-2].decode("utf-8", "replace")
    raise ValueError("unexpected RESP tag")

class Client:
    def __init__(self, port, password):
        self.sock = socket.create_connection(("127.0.0.1", port), timeout=SOCKET_TIMEOUT_S)
        self.stream = self.sock.makefile("rb")
        try:
            if self.call("AUTH", password) != "OK":
                raise ValueError("authentication failed")
        except Exception:
            self.close()
            raise

    def call(self, *args):
        items = [str(x).encode() for x in args]
        request = b"*%d\r\n" % len(items) + b"".join(b"$%d\r\n" % len(x) + x + b"\r\n" for x in items)
        self.sock.sendall(request)
        return read_resp(self.stream)

    def close(self):
        self.stream.close()
        self.sock.close()

def snapshot_stats(client):
    return {group: info(client.call("INFO", group)) for group in ("cpu", "commandstats", "stats")}

def nearest(values, q):
    return sorted(values)[math.ceil(q * len(values)) - 1] if values else None

def summarize(round_data):
    pings = round_data["pings"]
    ok = [p["elapsed_ms"] for p in pings if p["result"] == "ok"]
    failed = [p for p in pings if p["result"] != "ok"]
    event = round_data["injection"]
    overlap = []
    if event is not None and event.get("result") == "ok":
        overlap = [p["elapsed_ms"] for p in pings if p["result"] == "ok"
                   and p["start_ms"] <= event["end_ms"] and p["end_ms"] >= event["start_ms"]]
    eval_entries = [e for e in round_data["slowlog"] if len(e) >= 4 and e[3] and e[3][0].upper() == "EVAL"]
    return {"attempts": len(pings), "success": len(ok), "timeouts": sum(p["result"] == "timeout" for p in failed),
            "other_errors": sum(p["result"] != "timeout" for p in failed),
            "p95_ms": nearest(ok, .95), "p99_ms": nearest(ok, .99), "max_ms": max(ok) if ok else None,
            "overlap_count": len(overlap), "overlap_max_ms": max(overlap) if overlap else None,
            "eval_client_rtt_ms": event.get("elapsed_ms") if event and event.get("result") == "ok" else None,
            "eval_slowlog_us": [e[2] for e in eval_entries],
            "before_dbsize": round_data["before_dbsize"], "after_dbsize": round_data["after_dbsize"]}

def run_round(port, password, phase, repeat, out):
    admin = Client(port, password)
    ping = None
    injector = None
    worker = None
    event = None
    pings = []
    try:
        ping = Client(port, password)
        if phase == "slow":
            injector = Client(port, password)
        # Warm connection (not a measurement); snapshot/reset before timing.
        assert ping.call("PING") == "PONG"
        assert admin.call("SLOWLOG", "RESET") == "OK"
        before_db = admin.call("DBSIZE")
        before = snapshot_stats(admin)
        start_utc = utc()
        t0 = time.monotonic_ns()
        def relative():
            return (time.monotonic_ns() - t0) / 1e6
        def do_eval():
            nonlocal event
            time.sleep(max(0, INJECTION_S - relative() / 1000))
            start = relative()
            try:
                reply = injector.call("EVAL", SCRIPT, 0)
                result = "ok" if reply == EXPECTED else "wrong_reply"
            except (socket.timeout, TimeoutError):
                reply, result = None, "timeout"
            except (OSError, ValueError):
                reply, result = None, "error"
            end = relative()
            event = {"start_ms": start, "end_ms": end, "elapsed_ms": end-start,
                     "result": result, "reply": reply}
        if injector:
            worker = threading.Thread(target=do_eval, daemon=True)
            worker.start()
        while relative() < DURATION_S * 1000:
            start = relative()
            try:
                reply = ping.call("PING")
                result = "ok" if reply == "PONG" else "wrong_reply"
            except (socket.timeout, TimeoutError):
                result = "timeout"
            except (OSError, ValueError):
                result = "error"
            end = relative()
            pings.append({"index": len(pings)+1, "start_ms": start, "end_ms": end,
                          "elapsed_ms": end-start, "result": result})
            if result != "ok":
                # RESP after a timeout is ambiguous. Stop this observation; never count a later
                # reply as the next request. The partial round is retained as such.
                break
            time.sleep(INTERVAL_S)
        observation_elapsed = relative()
        if worker:
            worker.join(timeout=SOCKET_TIMEOUT_S + 1)
            if worker.is_alive():
                raise RuntimeError("bounded injection did not finish")
        after = snapshot_stats(admin)
        record = {"phase": phase, "repeat": repeat, "started_at_utc": start_utc,
                  "ended_at_utc": utc(), "observation_elapsed_ms": observation_elapsed,
                  "pings": pings, "injection": event, "before": before, "after": after,
                  "slowlog": admin.call("SLOWLOG", "GET", 128),
                  "before_dbsize": before_db, "after_dbsize": admin.call("DBSIZE")}
        record["complete"] = (observation_elapsed >= DURATION_S * 1000 and
                              all(p["result"] == "ok" for p in pings) and
                              (phase != "slow" or event is not None and event["result"] == "ok"))
        record["summary"] = summarize(record)
        write(out / f"r{repeat}-{phase}.json", record)
        return record
    finally:
        if worker and worker.is_alive():
            worker.join(timeout=SOCKET_TIMEOUT_S + 1)
        for client in (injector, ping, admin):
            if client:
                client.close()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="new directory, never overwrite")
    args = parser.parse_args()
    out = args.output
    out.mkdir(parents=True, exist_ok=False)
    name = "mbi-02a-" + secrets.token_hex(8)
    password = secrets.token_hex(24)
    manifest = {"schema": "mbi-02a-probe/v1", "run_id": name, "kind": "isolated_real_probe",
                "started_at_utc": utc(), "status": "attempted", "image_requested": IMAGE,
                "expected_version": VERSION, "host": {"os": platform.system(),
                    "version": platform.release(), "machine": platform.machine(), "logical_cpu": os.cpu_count()},
                "resource_limits": {"cpus": 2, "memory_bytes": 536870912, "pids_limit": 128},
                "profile": {"io_threads": 1, "save": "", "appendonly": "no",
                            "slowlog_log_slower_than_us": THRESHOLD_US, "slowlog_max_len": 128},
                "protocol": {"name": "RESP2", "load": "closed_loop_ping", "duration_s": DURATION_S,
                             "interval_after_response_s": INTERVAL_S, "injection_s": INJECTION_S,
                             "socket_timeout_s": SOCKET_TIMEOUT_S, "script": SCRIPT, "expected_reply": EXPECTED,
                             "repeats": 2, "phases": ["baseline", "slow", "recovery"]},
                "source_commit": command("git", "rev-parse", "HEAD"),
                "github_run_id": os.environ.get("GITHUB_RUN_ID"),
                "github_run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
                "cleanup": {"attempted": False, "confirmed_absent": False}}
    write(out / "manifest.json", manifest)
    attempted_container = False
    try:
        if Path("/proc/meminfo").is_file():
            mem = next((line for line in Path("/proc/meminfo").read_text().splitlines()
                        if line.startswith("MemTotal:")), None)
            manifest["host"]["mem_total_kib"] = int(mem.split()[1]) if mem else None
        if Path("/proc/cpuinfo").is_file():
            model = next((line.split(":", 1)[1].strip() for line in Path("/proc/cpuinfo").read_text().splitlines()
                          if line.startswith("model name") and ":" in line), None)
            manifest["host"]["cpu_model"] = model
        manifest["docker_version"] = json.loads(command("docker", "version", "--format", "{{json .}}"))
        command("docker", "pull", IMAGE, timeout=180)
        image = json.loads(command("docker", "image", "inspect", IMAGE))[0]
        manifest["image"] = {k: image[k] for k in ("Id", "RepoDigests", "Architecture", "Os")}
        if not image["RepoDigests"]:
            raise RuntimeError("image registry digest missing")
        attempted_container = True
        # Only loopback publishing on this fresh disposable container. No host mounts or named volumes.
        cid = command("docker", "run", "-d", "--rm", "--pull", "never", "--name", name,
                      "--label", "mbi.02a.probe=true", "--cpus", "2", "--memory", "512m",
                      "--pids-limit", "128", "-p", "127.0.0.1::6379", image["Id"],
                      "redis-server", "--bind", "0.0.0.0", "--protected-mode", "yes",
                      "--requirepass", password, "--save", "", "--appendonly", "no",
                      "--io-threads", "1", "--slowlog-log-slower-than", str(THRESHOLD_US),
                      "--slowlog-max-len", "128")
        manifest["container_id"] = cid
        inspect = json.loads(command("docker", "inspect", cid))[0]
        port = inspect["NetworkSettings"]["Ports"]["6379/tcp"][0]
        if port["HostIp"] != "127.0.0.1" or len(inspect["NetworkSettings"]["Ports"]["6379/tcp"]) != 1:
            raise RuntimeError("port binding is not isolated loopback")
        manifest["host_port_binding"] = port
        manifest["actual_resource_limits"] = {k: inspect["HostConfig"][k]
                                              for k in ("NanoCpus", "Memory", "PidsLimit")}
        port = int(port["HostPort"])
        deadline = time.monotonic() + 20
        while True:
            try:
                admin = Client(port, password)
                break
            except (OSError, ValueError):
                if time.monotonic() >= deadline:
                    raise
                time.sleep(.2)
        try:
            server = info(admin.call("INFO", "server"))
            manifest["server"] = {k: server.get(k) for k in ("redis_version", "redis_git_sha1", "os", "arch_bits", "multiplexing_api")}
            manifest["config"] = dict(zip((v := admin.call("CONFIG", "GET", "io-threads", "save", "appendonly", "slowlog-log-slower-than", "slowlog-max-len"))[::2], v[1::2]))
            if server.get("redis_version") != VERSION or manifest["config"] != {
                "io-threads": "1", "save": "", "appendonly": "no",
                "slowlog-log-slower-than": str(THRESHOLD_US), "slowlog-max-len": "128"
            } or admin.call("DBSIZE") != 0:
                raise RuntimeError("actual version/config/initial dataset mismatch")
        finally:
            admin.close()
        write(out / "manifest.json", manifest)
        records = []
        for repeat in (1, 2):
            for phase in ("baseline", "slow", "recovery"):
                rec = run_round(port, password, phase, repeat, out)
                records.append({"file": f"r{repeat}-{phase}.json", "repeat": repeat, "phase": phase,
                                "complete": rec["complete"], **rec["summary"]})
                time.sleep(.5)
        write(out / "summary.json", records)
        manifest["status"] = "observed" if all(r["complete"] and r["before_dbsize"] == r["after_dbsize"] == 0 for r in records) else "incomplete"
    except Exception as exc:
        # Do not serialize a subprocess exception containing the ephemeral password/argv.
        manifest["status"] = "failed"
        msg = getattr(exc, "output", None) or str(exc)
        if isinstance(msg, bytes):
            msg = msg.decode("utf-8", "replace")
        manifest["error"] = msg.replace(password, "[redacted]").replace(str(Path.home()), "~")[:3000]
    finally:
        if attempted_container:
            manifest["cleanup"]["attempted"] = True
            try:
                # Remove only the container created by this run. --rm also removes anonymous volume.
                command("docker", "rm", "-f", "-v", name)
            except subprocess.SubprocessError:
                pass
            try:
                ids = command("docker", "ps", "-a", "-q", "--filter", f"name=^/{name}$")
                manifest["cleanup"]["confirmed_absent"] = not ids
            except (OSError, subprocess.SubprocessError):
                pass
        manifest["ended_at_utc"] = utc()
        manifest["files_sha256"] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                                    for p in sorted(out.glob("*.json")) if p.name != "manifest.json"}
        write(out / "manifest.json", manifest)
    print(json.dumps({"run_id": manifest["run_id"], "status": manifest["status"], "cleanup": manifest["cleanup"]}))
    return 0 if manifest["status"] == "observed" and manifest["cleanup"]["confirmed_absent"] else 1

if __name__ == "__main__":
    raise SystemExit(main())
