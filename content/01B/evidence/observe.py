"""From an isolated, ready lab directory: PYTHONPATH=. python3 -B ../observe.py before"""
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import time
import uuid

import run

scene = sys.argv[1]
if not os.environ.get("COMPOSE_PROJECT_NAME") or scene not in ("normal", "before", "after", "conflict", "recover"):
    raise SystemExit("Use a dedicated, verified Compose project and a week-01 scene.")
if not run.wait_ready():
    raise SystemExit("Lab not ready")
directory = Path(tempfile.mkdtemp(prefix=f"mbi-{scene}-"))
run_id = "lab-" + uuid.uuid4().hex
request_id = "req-" + uuid.uuid4().hex
files = ("compose.yaml", "envoy.yaml", "schema.sql", "Dockerfile", "go.mod", "main.go", "run.py")
config = run.compose("config")
config.check_returncode()
(directory / "compose-resolved.yaml").write_text(config.stdout)
report = {
    "collector": "observe.py", "scene": scene, "run_id": run_id, "request_id": request_id,
    "recorded_at": run.now(), "versions": {
        "mysql": run.version("exec", "-T", "-e", "MYSQL_PWD=local-lab-only", "mysql",
                             "mysql", "-ulab", "-Dorder_lab", "-N", "-B", "-e", "SELECT VERSION_WITH_UPDATE()"),
        "envoy": run.version("exec", "-T", "envoy", "envoy", "--version"),
        "go": run.version("exec", "-T", "api", "go", "version")},
    "image_ids": run.image_ids(),
    "fixture_sha256": {name: hashlib.sha256((run.LAB / name).read_bytes()).hexdigest() for name in files},
    "attempts": [], "supplement": {}
}
filename = directory / "evidence.json"
for attempt in (1, 2):
    fault = scene if attempt == 1 and scene in ("before", "after") else "normal"
    quantity = 2 if attempt == 2 and scene == "conflict" else 1
    observed = run.request(run_id, request_id, attempt, fault, quantity, directory)
    report["attempts"].append(observed)
    filename.write_text(json.dumps(report, ensure_ascii=False, indent=2))
    if not observed.get("envoy"):
        extra = report["supplement"][str(attempt)] = {"started_at": run.now()}
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline:
            extra["api"] = run.logs("api", run_id, attempt)
            extra["envoy"] = run.logs("envoy", run_id, attempt)
            extra["read_at"] = run.now()
            ends = [x for x in extra["api"] if x["phase"] == "attempt_end"]
            if ends and extra["envoy"]:
                extra["terminal"] = ends[-1]["result"]
                if extra["terminal"] in run.SAFE_TERMINAL:
                    extra["query"] = run.query(request_id)
                    extra["query_at"] = run.now()
                break
            time.sleep(.25)
        observed = extra
        filename.write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(attempt, observed.get("terminal"), observed.get("query"), filename)
    if observed.get("terminal") not in run.SAFE_TERMINAL or not {"orders", "outbox"} <= (observed.get("query") or {}).keys():
        raise SystemExit("Incomplete evidence")
