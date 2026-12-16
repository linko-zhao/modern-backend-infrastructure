"""One-off controller dispatch for the explicitly requested LDS token test migration."""
import course as c
a=c.arguments()
session=c.Session(c.at(c.safe(a.root),a.run),a)
session.lock_dir=c.safe(c.REPO/c.git('rev-parse','--path-format=absolute','--git-common-dir').decode().strip()/'course-locks')
with c.safe(session.lock_dir/'transactions.lock').open('a') as lock:
 c.fcntl.flock(lock,c.fcntl.LOCK_EX|c.fcntl.LOCK_NB)
 session.run_command()
 old,=session.current()
 target='scripts/verify-design-tokens.cjs'
 r=session.run
 assert old['taskId']=='page-fix-fa04120f58a3' and not old['receipt'] and old['execution']=='assigned'
 assert old['round']==2 and old['role']=='page-fix' and r['budgets']['page']=={'used':2,'limit':3}
 assert c.within(target,r['authorization']['writeRoots']) and not c.within(target,c.workspace(r))
 assert target in c.domain.build_inputs(c.REPO,r['lessonId']) and target not in [i['path'] for i in session.obj('candidate')['files']]
 assert any(target in i['location'] for i in session.fix_issues('page'))
 old['execution']='cancelled'
 session.state['valid'].remove(old['taskId'])
 session.note('invalidate','No worker bound. Renderer-only scope cannot resolve the LDS token test. User sections 5 and 8 explicitly authorize obsolete test assertion migration, preserving all checks. Reassign same round exclusively to scripts/verify-design-tokens.cjs.')
 session.dispatch(('page-fix',),'S7',[target])
 session.save()
 print(session.current())
