#!/usr/bin/env python3
"""Run a single controlled comparison against the local Compose lab."""
import argparse
import datetime
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import time
import uuid

LAB = Path(__file__).resolve().parent
URL = "http://127.0.0.1:18080"
SAFE_TERMINAL = {"commit_ok", "rollback_ok", "duplicate_read", "conflict"}


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def command(args, timeout=15):
    return subprocess.run(args, cwd=LAB, text=True, capture_output=True,
                          timeout=timeout, check=False)


def compose(*args, timeout=15):
    return command(["docker", "compose", *args], timeout)


def records(output, run_id, attempt):
    result = []
    for line in output.splitlines():
        try:
            record = json.loads(line)
        except json.JSONDecodeError:
            continue
        if (isinstance(record, dict) and record.get("run_id") == run_id
                and str(record.get("attempt", record.get("client_attempt"))) == str(attempt)):
            result.append(record)
    return result


def logs(service, run_id, attempt):
    result = compose("logs", "--no-color", "--no-log-prefix", service)
    if result.returncode:
        raise RuntimeError(f"Cannot read {service} logs: {result.stderr.strip()}")
    return records(result.stdout, run_id, attempt)


def query(request_id):
    # request_id is created by this script from a UUID, never external SQL input.
    sql = ("SELECT COUNT(DISTINCT o.order_id), COALESCE(MIN(o.order_id),0), "
           "COUNT(e.event_id) FROM orders o LEFT JOIN outbox e ON e.order_id=o.order_id "
           "WHERE o.request_id='" + request_id + "'")
    data = compose("exec", "-T", "-e", "MYSQL_PWD=local-lab-only", "mysql",
                   "mysql", "-ulab", "-Dorder_lab", "-N", "-B", "-e", sql)
    if data.returncode:
        return {"error": data.stderr.strip()}
    try:
        order_count, order_id, event_count = data.stdout.strip().split("\t")
        return {"orders": int(order_count), "order_id": None if order_id == "0" else order_id,
                "outbox": int(event_count), "tsv": data.stdout}
    except ValueError:
        return {"error": "Unexpected query output", "raw": data.stdout}


def request(run_id, request_id, attempt, fault, quantity, directory):
    result = {"attempt": attempt, "fault": fault, "quantity": quantity,
              "started_at": now(), "query": None, "api": [], "envoy": []}
    body_path = directory / f"attempt-{attempt}.body"
    try:
        response = command(["curl", "-sS", "--max-time", "1.5",
                            "-o", str(body_path), "-w", "%{http_code}",
                            "-H", "Content-Type: application/json",
                            "-H", f"X-Run-ID: {run_id}",
                            "-H", f"X-Order-Request-ID: {request_id}",
                            "-H", f"X-Lab-Attempt: {attempt}",
                            "-H", f"X-Lab-Fault: {fault}",
                            "--data", json.dumps({"sku":"sku-01", "quantity":quantity}),
                            URL + "/orders"], timeout=6)
        result.update(http_code=response.stdout.strip(), curl_exit=response.returncode,
                      curl_error=response.stderr, client_finished_at=now())
        result["body"] = body_path.read_text(errors="replace") if body_path.exists() else ""
        deadline = time.monotonic() + 8
        while time.monotonic() < deadline:
            result["api"] = logs("api", run_id, attempt)
            result["envoy"] = logs("envoy", run_id, attempt)
            terminal = [event for event in result["api"] if event.get("phase") == "attempt_end"]
            if terminal and result["envoy"]:
                result["terminal"] = terminal[-1].get("result")
                break
            time.sleep(.25)
        if result.get("terminal") in SAFE_TERMINAL:
            result["query"] = query(request_id)
            result["query_at"] = now()
        else:
            result["query_note"] = "No confirmed terminal state; no final-state assertion."
    except (RuntimeError, subprocess.TimeoutExpired, OSError) as exc:
        result["error"] = str(exc)
    return result


def version(*args):
    result = compose(*args)
    return (result.stdout + result.stderr).strip() if result.returncode == 0 else "未取得"


def image_ids():
    ids = {}
    for service in ("mysql", "api", "envoy"):
        result = compose("ps", "-q", service)
        if result.returncode == 0 and result.stdout.strip():
            inspected = command(["docker", "inspect", "--format", "{{.Image}}", result.stdout.strip()])
            ids[service] = inspected.stdout.strip() if inspected.returncode == 0 else "未取得"
        else:
            ids[service] = "未取得"
    return ids


def wait_ready():
    for _ in range(25):
        try:
            result = command(["curl", "--fail", "-sS", "--max-time", "1", URL + "/healthz"], timeout=3)
            if result.returncode == 0:
                return True
        except (subprocess.TimeoutExpired, OSError):
            pass
        time.sleep(1)
    return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("scene", choices=["normal", "before", "after", "conflict", "recover"])
    args = parser.parse_args()
    if not wait_ready():
        raise SystemExit("Lab not ready. Inspect docker compose ps and logs first.")
    run_id = "lab-" + uuid.uuid4().hex
    request_id = "req-" + uuid.uuid4().hex
    directory = Path(tempfile.mkdtemp(prefix=f"mbi-{args.scene}-"))
    mysql_version = version("exec", "-T", "-e", "MYSQL_PWD=local-lab-only", "mysql",
                            "mysql", "-ulab", "-Dorder_lab", "-N", "-B", "-e", "SELECT VERSION_WITH_UPDATE()")
    if mysql_version == "未取得":
        mysql_version = version("exec", "-T", "-e", "MYSQL_PWD=local-lab-only", "mysql",
                                "mysql", "-ulab", "-Dorder_lab", "-N", "-B", "-e", "SELECT VERSION()")
        mysql_version += " (compatibility version only)"
    fixture_files = ("compose.yaml", "envoy.yaml", "schema.sql", "Dockerfile", "go.mod", "main.go", "run.py")
    config = compose("config")
    if config.returncode == 0:
        (directory / "compose-resolved.yaml").write_text(config.stdout, encoding="utf-8")
    report = {
        "schema": 1, "scene": args.scene, "run_id": run_id, "request_id": request_id,
        "recorded_at": now(), "versions": {
            "mysql": mysql_version, "envoy": version("exec", "-T", "envoy", "envoy", "--version"),
            "go": version("exec", "-T", "api", "go", "version")},
        "image_ids": image_ids(),
        "fixture_sha256": {name: hashlib.sha256((LAB / name).read_bytes()).hexdigest() for name in fixture_files},
        "attempts": [],
    }
    fault = args.scene if args.scene in ("before", "after") else "normal"
    first = request(run_id, request_id, 1, fault, 1, directory)
    report["attempts"].append(first)
    query_data = first.get("query") or {}
    if first.get("terminal") in SAFE_TERMINAL and "orders" in query_data and "outbox" in query_data:
        report["attempts"].append(request(run_id, request_id, 2, "normal",
                                          2 if args.scene == "conflict" else 1, directory))
    else:
        report["retry_note"] = "First attempt did not provide a confirmed terminal state and query. Retry skipped."
    filename = directory / "evidence.json"
    filename.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Evidence: {filename}")
    for result in report["attempts"]:
        print(json.dumps({key: result.get(key) for key in (
            "attempt", "http_code", "curl_exit", "terminal", "query",
        )}, ensure_ascii=False))
    if len(report["attempts"]) != 2 or any(
        a.get("terminal") not in SAFE_TERMINAL or "orders" not in (a.get("query") or {})
        for a in report["attempts"]
    ):
        raise SystemExit("Incomplete evidence. Keep the file and inspect logs before rerunning.")


if __name__ == "__main__":
    main()
