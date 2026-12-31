"""MBI #30: pinned 01B archive, historical identity and protected objects."""
import os
from pathlib import Path
import re

import toolkit_evidence_external as external
import toolkit_evidence_inputs as io
from toolkit_evidence_inputs import require


REPOSITORY = 'https://github.com/linko-zhao/modern-backend-infrastructure'
BASE = '3672bdedd06860b6efdc70f0aec021a6d1dceacab485f6f3d0ac3a6ae581ebfd'
ARCHIVE = 'd2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b'
RECORD = '0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137'
CANDIDATE = 'bb820ce6cbea08dd445887e1154f12e35d147f96878c4b029a43d0d931bebfe9'
MANIFEST_SHA = '3bc748dbeda052cd3e8983117c2872b95987ca660b2d45b7e9bdaa3f668e6fbc'
AUTOMATION_ID_SHA256 = '52cb2d6fa71c7aab7bf7c53e9aa30465223dd5a7e4f4d0e6990d715ba93a5229'
EXTERNAL = ('TOOLKIT_PR', 'TOOLKIT_AUTOMATION', 'TOOLKIT_PREVIEW', 'TOOLKIT_CLOUD_PREVIEW_ROOT')
ROOT = 'content/01B'
RECORDS = 'docs/acceptance/01B'
MANIFEST = RECORDS + '/inputs.sha256'
WATCH = sorted("""
content content/01A content/01B content/STATUS.md docs/acceptance docs/acceptance/01A
docs/acceptance/01B archive labs labs/week-01 index.html lessons previews curriculum-spec.md
curriculum-roadmap.md knowledge-map.md lesson-spec.md design.md research-sources.md AGENT.md
README.md docs/production docs/markdown-render-contract.md scripts extensions templates samples
vendor/lds package.json package-lock.json learning.yaml .learning-toolkit learning-toolkit.lock.json
toolkit .github/workflows tools/learning-toolkit
""".split())


def blob(repo, commit, path):
    return io.git(repo, 'cat-file', 'blob', f'{commit}:{path}')


def archive(repo, source):
    raw = blob(repo, RECORD, MANIFEST)
    manifest = io.file_info(MANIFEST, raw)
    require(manifest['sha256'] == MANIFEST_SHA, 'wrong inputs.sha256')
    require(io.git_tree(repo, ARCHIVE, ROOT) == io.git_tree(repo, RECORD, ROOT),
            'archive and record disagree')
    files = io.extract(repo, ARCHIVE, ROOT)
    lines = [f"{f['sha256']}  {ROOT}/{f['path']}" for f in files]
    require(len(files) == 33 and raw.decode().splitlines() == lines, '01B manifest mismatch')

    # Reconstruct the 42-item teaching snapshot independently of the 33 conversion files.
    candidate = io.decode(blob(repo, RECORD, RECORDS + '/candidate.json'))
    require(candidate.pop('candidateId') == io.digest(candidate) == CANDIDATE,
            'wrong historical identity')
    teaching = [dict(path=ROOT + '/' + f['path'], sha256=f['sha256']) for f in files]
    for name in ('experiment.md', 'research.md'):
        path = RECORDS + '/' + name
        data = blob(repo, ARCHIVE, path)
        require(data == blob(repo, RECORD, path), path)
        teaching.append(dict(path=path, sha256=io.sha(data)))
    for item in io.extract(repo, BASE, 'labs/week-01'):
        path = 'labs/week-01/' + item['path']
        require(item['sha256'] == io.sha(blob(repo, ARCHIVE, path))
                == io.sha(blob(repo, RECORD, path)), path)
        teaching.append(dict(path=path, sha256=item['sha256']))
    require(len(teaching) == 42 and candidate == dict(lessonId='01B', sourceCommit=ARCHIVE,
                                                    files=teaching), '01B snapshot mismatch')
    reference = blob(repo, RECORD, RECORDS + '/toolkit-38.md').decode()
    require(all(s in reference for s in (REPOSITORY, ARCHIVE, CANDIDATE, ROOT)), 'toolkit-38')
    body = blob(repo, ARCHIVE, ROOT + '/content.md').decode()
    require(body.splitlines().count('```mermaid') == 2, '01B diagrams')
    if source is not None:
        require(io.extract(repo, ARCHIVE, ROOT, source) == files, '01B extraction')
    origin = dict(repository=REPOSITORY, baseCommit=BASE, archiveCommit=ARCHIVE,
                  recordCommit=RECORD, resourceRoot=ROOT, lessonId='01B',
                  candidateId=CANDIDATE, kind='historical', manifest=manifest)
    return origin, files, True


def fixed(repo):
    return {key: dict(source=commit + ':' + root, kind='tree', value=io.git_tree(repo, commit, root))
            for key, commit, root in [('archiveTree', ARCHIVE, ROOT), ('recordTree', RECORD, RECORDS)]}


def check_local(repo):
    # Check against the course baseline as well as comparing the two live snapshots.
    for path in ('index.html', 'content/STATUS.md', 'docs/acceptance/01A/baseline.json'):
        require(io.read(repo / path) == blob(repo, BASE, path), path)
    index = io.read(repo / 'index.html')

    def section(name):
        matches = re.findall(rb'<script type="application/json" id="' + name + rb'">(.*?)</script>',
                             index, re.DOTALL)
        require(len(matches) == 1, 'index section')
        return io.decode(matches[0])

    weeks = [week['week'] for module in section(b'course-catalog') for week in module['weeks']]
    require(weeks == [f'{i:02d}' for i in range(1, 33)]
            and section(b'published-lessons') == {}, 'catalog drift')
    require(io.inventory(repo / 'labs/week-01') == io.extract(repo, BASE, 'labs/week-01'),
            'lab topology')


def protect(repo, phase):
    proof = fixed(repo)
    for key, variable, reader in [('candidatePR', 'TOOLKIT_PR', io.state),
                                  ('schedule', 'TOOLKIT_AUTOMATION', external.capture_schedule),
                                  ('oldPreview', 'TOOLKIT_PREVIEW', io.preview)]:
        path = Path(os.environ[variable])
        require(path.is_absolute() and path.resolve() == path and not path.is_relative_to(repo)
                and not repo.is_relative_to(path), variable)
        if 'TOOLKIT_RUN_ROOT' in os.environ:
            runs = Path(os.environ['TOOLKIT_RUN_ROOT']).resolve()
            require(not path.is_relative_to(runs) and not runs.is_relative_to(path), variable)
        if key == 'oldPreview':
            external.check_preview(path, repo)
        proof[key] = reader(path)
    if phase == 'before':
        check_local(repo)
    return proof


def validate(repo, proof):
    expected = fixed(repo)
    require(set(proof) == set(expected) | {'candidatePR', 'schedule', 'oldPreview'}, 'MBI scope')
    for key, value in expected.items():
        require(value == proof[key], key)
    pr = dict(number=25, state='open', draft=True, head=dict(sha=RECORD), base=dict(ref='main'))
    require(proof['candidatePR']['kind'] == 'state'
            and io.encode(proof['candidatePR']['value']) == io.encode(pr), 'PR #25 drift')
    external.validate_schedule(proof['schedule'], AUTOMATION_ID_SHA256)
    preview = proof['oldPreview']
    path = Path(preview['source'])
    if preview['kind'] == 'absent':
        require(preview['value'] is None and preview['proof'] ==
                dict(directory=str(path.parent), missing=path.name), 'absence proof')
    else:
        require(preview['kind'] in ('file', 'tree') and preview['value'], 'old preview')


def native_archive(repo, source, native):
    """Reopen the S3 objects in the adapter's Git, never copy the working draft."""
    import course_engine as engine

    selection, frozen = native["selection"], native["candidate"]
    origin = frozen["origin"]
    io.require(origin["kind"] == "new" and selection["contract"] == "m2.v1"
               and origin["archiveCommit"] != ARCHIVE and origin["recordCommit"] != RECORD
               and origin["candidateId"] != CANDIDATE, "S3: historical substitution")
    engine.m2_archive(repo, selection, frozen)
    files = io.extract(repo, origin["archiveCommit"], origin["resourceRoot"], source)
    io.require(files == frozen["files"], "S3: changed archive")
    return origin, files, frozen["evidence"]["mermaid"]
