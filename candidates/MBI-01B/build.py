"""Prepare a temporary 01B teaching view. No writes to the delivered Markdown or evidence."""
import csv
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent


def records():
    for batch, prefix in [('B1', 'data/round1/r1-'), ('B2', 'data/')]:
        ledger = prefix + 'ledger.tsv'
        with (ROOT / ledger).open(encoding='utf8') as f:
            orders = {row['request_id']: row for row in csv.DictReader(f, delimiter='\t')}
        for scene in ['normal', 'before', 'after', 'conflict', 'recover']:
            path = prefix + scene + '.json'
            raw = json.loads((ROOT / path).read_bytes())
            key, run = raw['request_id'], raw['run_id']
            attempts = []
            for a in raw['attempts']:
                n = str(a['attempt'])
                end, = [x for x in a['api'] if x['phase'] == 'attempt_end' and
                        (x['run_id'], x['request_id'], x['attempt']) == (run, key, n)]
                extra = raw.get('supplement', {}).get(n, {})
                events = a['envoy'] or extra.get('envoy')
                if not events:
                    events = map(json.loads, (ROOT / (prefix + 'envoy.txt')).read_text().splitlines())
                entry, = [x for x in events if
                          (x['run_id'], x['request_id'], x['client_attempt']) == (run, key, n)]
                assert str(entry['status']) == a['http_code']
                query = a['query'] or extra.get('query')
                attempts.append(dict(status=entry['status'], flags=entry['flags'],
                    upstream=entry['upstream_attempts'], result=end['result'],
                    start=a['started_at'][11:26], time=(a.get('query_at') or extra.get('query_at') or '')[11:26],
                    read=None if query is None else f"{query['orders']}/{query['outbox']}",
                    order=query['order_id'] if query else None))
            row = orders.get(key)
            yield dict(batch=batch, scene=scene, path=path, ledger=ledger, run=run, key=key,
                       attempts=attempts, final=None if not row else
                       f"{row['order_id']} 号 · {row['quantity']} 件 · {row['event_id']} · v{row['aggregate_version']}")


def build(target):
    with TemporaryDirectory() as temp:
        stage = Path(temp)
        for folder in ['data', 'src']:
            shutil.copytree(ROOT / folder, stage / folder)
        for file in ['render.json', 'work.css']:
            shutil.copyfile(ROOT / file, stage / file)
        script = (ROOT / 'work.js').read_text(encoding='utf8')
        evidence = json.dumps(list(records()), ensure_ascii=False)
        (stage / 'work.js').write_text('const records = ' + evidence + ';\n' + script, encoding='utf8')
        text = (ROOT / 'content.md').read_text(encoding='utf8')
        start = '- **甲**'
        assert text.count(start) == 1
        insert = ('先做甲、乙、丙，再切到两批 L2 历史记录。用纸记录预测和反证。'
                  '请在推演后打开下方「纸面线索与原件索引」下载核对并填写诊断卡。'
                  '没有脚本时直接展开，逐行遮答。\n\n## 纸面线索与原件索引\n\n')
        (stage / 'content.md').write_text(text.replace(start, insert + start), encoding='utf8')
        for command in ['check', 'build']:
            args = ['learning-toolkit', command, 'content.md', '--mode', 'single',
                    '--resource-root', '.', '--render', 'render.json', '--json']
            if command == 'build':
                args.extend(['-o', str(target)])
            subprocess.run(args, cwd=stage, check=True)


if __name__ == '__main__':
    build(Path(sys.argv[1]).resolve())
