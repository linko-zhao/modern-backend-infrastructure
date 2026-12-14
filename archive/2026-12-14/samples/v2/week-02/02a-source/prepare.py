#!/usr/bin/env python3
"""Deterministic build preparation from the reviewed #6/#7 content and archived evidence.
Only this lesson's constrained Markdown dialect is supported; no runtime dependencies.
"""
import html
import json
import re
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
DOC=ROOT/'docs/v2/02a'
PIN='f6002f7785d8cf6b18aba45ea8954e2df62f491f7e5db27ae3e5ca9af33f2b45'
BASE='https://github.com/linko-zhao/modern-backend-infrastructure/blob/'+PIN+'/'
def esc(s): return html.escape(str(s),quote=True)
def inline(s, origin=DOC):
    # Process only known inline constructs; everything else is plain escaped text.
    pat=r'\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*'
    result=[]; end=0
    for m in re.finditer(pat,s):
        result.append(esc(s[end:m.start()]))
        label,url,code,bold=m.groups()
        if label:
            if url.startswith('https://'): target=url
            else:
                path,_,anchor=url.partition('#')
                resolved=(origin/path).resolve()
                target=BASE+resolved.relative_to(ROOT).as_posix()+('#'+anchor if anchor else '')
            result.append('<a href="'+esc(target)+'" rel="noopener noreferrer">'+inline(label,origin)+'</a>')
        elif code: result.append('<code>'+esc(code)+'</code>')
        else: result.append('<strong>'+inline(bold,origin)+'</strong>')
        end=m.end()
    result.append(esc(s[end:]))
    return ''.join(result)

def table(headers,rows,origin=DOC,prose=False):
    kind=' data-table-kind="prose"' if prose else ''
    return '<div class="table-scroll"'+kind+' role="region" tabindex="0" aria-label="数据或对象对照表，可横向滚动"><table><thead><tr>'+''.join('<th scope="col">'+inline(x,origin)+'</th>' for x in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+inline(x,origin)+'</td>' for x in row)+'</tr>' for row in rows)+'</tbody></table></div>'

def md(raw, origin=DOC):
    lines=raw.strip().splitlines(); out=[]; i=0
    while i<len(lines):
        line=lines[i].strip()
        if not line:i+=1;continue
        if line.startswith('##'):
            level=4 if line.startswith('###') else 3
            out.append(f'<h{level}>'+inline(line.lstrip('# '),origin)+f'</h{level}>');i+=1;continue
        if line.startswith('|'):
            group=[]
            while i<len(lines) and lines[i].strip().startswith('|'):
                group.append([x.strip() for x in lines[i].strip().strip('|').split('|')]);i+=1
            assert len(group)>=2 and all(len(x)==len(group[0]) for x in group),group
            out.append(table(group[0],group[2:],origin,prose=True));continue
        if re.match(r'(?:- |\d+\. )',line):
            ordered=bool(re.match(r'\d+\. ',line));tag='ol' if ordered else 'ul';items=[]
            while i<len(lines) and re.match(r'\d+\. ' if ordered else r'- ',lines[i].strip()):
                items.append('<li>'+inline(re.sub(r'^(?:- |\d+\. )','',lines[i].strip()),origin)+'</li>');i+=1
            out.append(f'<{tag}>'+''.join(items)+f'</{tag}>');continue
        if line.startswith('```'):
            i+=1;code=[]
            while i<len(lines) and not lines[i].startswith('```'): code.append(lines[i]);i+=1
            assert i<len(lines);i+=1
            out.append('<pre tabindex="0" aria-label="复现命令"><code>'+esc('\n'.join(code))+'</code></pre>');continue
        if line.startswith('> '):
            out.append('<blockquote><p>'+inline(line[2:],origin)+'</p></blockquote>');i+=1;continue
        # The actual prose is one paragraph per source line. Refuse raw HTML rather than interpreting it.
        assert not line.startswith('<'),line
        out.append('<p>'+inline(line,origin)+'</p>');i+=1
    return '\n'.join(out)+'\n'

def write(name,s):
    if name in {'envoy-intro.html','envoy-implementation.html','cache-intro.html','cache-tradeoffs.html','queue.html'}:
        labels='约束。|正常执行。|异常执行。|取舍和验证。|异常与反例。|固定版本差异。|推导。|反证。'
        s=re.sub(r'<p><strong>('+labels+r')</strong>\s*',r'<h3 class="mechanism-heading">\1</h3>\n<p>',s)
    (HERE/name).write_text(s,encoding='utf-8',newline='\n')
def htmlblock(file):return {'type':'html','file':file}
def section(id,title,roles,blocks):
    labels={'guide':'课程导读','system':'系统定位','envoy':'连接池机制','cache':'网络与命令执行','queue':'容量与尾延迟','experiment':'机制工作台','verification':'工程证据与取舍','review':'理解验收'}
    nav=dict(tocLabel=labels[id]) if id in labels else dict(tocParent='cache')
    return dict(id=id,**nav,title=title,roles=roles,blocks=blocks)
content=(DOC/'content.md').read_text(encoding='utf-8')
def part(a,b):return content[content.index(a)+len(a):content.index(b,content.index(a)+len(a))].strip()
guide=part('## 1. 导读：从一个反常的订单查询开始','## 2. 系统定位')
write('guide.html',md(guide)+'''<h3 id="guide-learning-path">学习路径与产出 · 约 50–65 分钟</h3>
<ol><li>读懂三层资源归属与容量，复述正常、等待及拒绝路径（约 25 分钟）。</li><li>用相同到达率、单变量完成三组模型对照（约 15–20 分钟）。</li><li>读真实探针与公开实验，选择一个指标与可推翻结论的反证；完成诊断卡（约 10–20 分钟）。</li></ol>
<p class="support">前置 K01 截止时间 / 结果未知；本课 K02 排队与饱和；承接 K03 资源争用、K04 背压。无需先操作高级参数。可直接阅读 <a href="#lesson-handout" data-open-details="lesson-handout">独立讲义</a>。</p>''')
system=part('## 2. 系统定位：等待属于哪个节点？','## 3. 核心机制与实现解剖').replace('插图 D1（见 [图示设计](diagram-design.md)）。','下图 D1。')
write('system.html',md(system))
envoy=part('### 机制一：连接池是带所有权的有限资源，不是一张全局连接表','### 机制二：')
# Insert graph immediately after motivation and before object/method table.
a,b=envoy.split('| 对象（Envoy v1.40.2）',1)
write('envoy-intro.html',md(a))
write('envoy-implementation.html',md('| 对象（Envoy v1.40.2）'+b)+ '<p><a href="#envoy-block-4" data-open-details="envoy-block-4">展开固定版本源码与证据 E01–E09</a></p>')
cache=part('### 机制二：并行网络读写，不等于并行修改数据库状态','### 机制三：')
intro,rest=cache.split('#### Redis 8.12.1：客户端的运行所有权在 I/O 线程和主线程间交接',1)
redis,rest=rest.split('#### Valkey 9.2.1：共享 I/O 任务队列与完成队列',1)
valkey,tail=rest.split('**异常与反例。**',1)
write('cache-intro.html',md(intro))
write('redis.html',md(redis)+'<p><a href="#redis-block-3" data-open-details="redis-block-3">展开 Redis 固定版本源码与证据 RE01–RE09</a></p>')
write('valkey.html',md(valkey)+'<p><a href="#valkey-block-3" data-open-details="valkey-block-3">展开 Valkey 固定版本源码与证据 V01–V08</a></p>')
write('cache-tradeoffs.html',md('**异常与反例。**'+tail))
queue=part('### 机制三：排队、余量与尾分位——把前两种实现连接起来','## 4. 机制工作台')
write('queue.html',md(queue))
# Keep the guide actionable without exposing golden answers before running. Full comparison questions in review.
write('experiment.html','''<p>在默认引导模式按编号选择配对场景，不需要打开高级参数。每组先预测首个等待点、时限，再逐步观察：第一条到达 → 首个等待 → 哨兵 request-13 → 停止到达并排空 → 终态揭晓。可用播放/暂停，上一步或复位。</p>
<ol><li><strong>池：</strong>A@200 → B（只降槽 8→1）。A 默认是 100/s，不能直接与 B 作严格单变量归因。</li><li><strong>I/O：</strong>C → C/4 I/O（只加 I/O 道）。</li><li><strong>执行：</strong>D → D/无慢命令（只改命令代价）；再 D/2 I/O → D（预判反例）。</li><li><strong>失败分母：</strong>B → B/慢命令（只改变命令代价）；预测成功 p99 与失败是否同向。</li></ol>
<p>每轮走到最后一步才可暂存；切换场景清当前预测并重建初态，保留上轮；普通复位不改参数或预测。自由实验提供四个原始预设及全部 144 种组合，进阶参数默认折叠。</p>''')
write('verification.html',md(part('## 5. 工程验证与设计取舍','## 6. 独立讲义入口').replace('#7 细化可运行的证据方案；','#7 已细化可运行的证据方案；'))+'''<p>以下真实资料呈现与模型独立。先看数据，再展开解释；不能把改变模型参数当作重新执行真实实验。</p>''')
source=(DOC/'source-evidence.md').read_text(encoding='utf-8')
versions=source[source.index('| 实现 |'):source.index('## 关键主张')]
source_rows=[x.strip().strip('|').split('|') for x in source.splitlines() if re.match(r'\| (E\d{2}|RE\d{2}|V\d{2}) \|',x)]
assert len(source_rows)==26
for prefix,name in [('E','envoy'),('RE','redis'),('V','valkey')]:
    matched=[r for r in source_rows if re.fullmatch(prefix+r'\d{2}',r[0].strip())]
    parts=[]
    for raw in matched:
        ident,kind,claim,anchors,boundary=[x.strip() for x in raw]
        parts.append('<h4>'+esc(ident)+' · '+esc(kind)+'</h4><p>'+inline(claim)+'</p><p>'+inline(anchors)+'</p><p class="support">观测边界：'+inline(boundary)+'</p>')
    # Keep supplemental primary-source links and both version identities within appropriate fold.
    version_lines=[x for x in versions.splitlines() if x.startswith('| '+name)]
    parts.insert(0,md('\n'.join(['| 实现 | tag / 发布记录 | 精确 commit | 发布 UTC |','|---|---|---|---|']+version_lines)))
    extra=next(line for line in source.splitlines() if line.startswith({'E':'- EN2', 'RE':'- RV1/RV2', 'V':'- RV1/RV3'}[prefix]))
    parts.append(md(extra))
    parts.append('<p>研究索引：源文件和测试断言已阅读，未执行上游测试，不作为本地实测。完整源码请打开对应固定 commit 行链接；无需读源码才能理解正文。</p>')
    write(name+'-sources.html','\n'.join(parts))
handout=(DOC/'handout.md').read_text(encoding='utf-8').split('\n',1)[1]
handout=handout.replace('实际运行留给后续实验，不把教学抽象说成生产测量。','完整订单链路运行留给后续实验，不把教学抽象说成生产测量。')
write('handout.html',md(handout)+'<h3>真实证据怎样补充理解？</h3><p>在本轮隔离 Redis 8.12.1 CI 探针中，两轮基线、注入、恢复共 3,544 次 PING 均成功。慢脚本执行时另一个连接的最大 RTT 为 8.467 / 9.866 ms，而各自基线及恢复最大值低于 0.5 ms。单次尖峰并不必然改变成功 p99，闭环也不能证明固定负载的容量。Valkey 官方博客的四核设备上，作者报告减少 I/O 线程数后吞吐提高；精确版本、p99、失败数与重复结果未提供。完整链路仍需 W02B 的读接口和单变量实验。见正文「工程证据与取舍」。</p>')
# Actual records: never fabricate or modify raw observation. Derive table from #7 archived JSON.
run=DOC/'evidence/runs/47611386275'
manifest=json.loads((run/'manifest.json').read_text(encoding='utf-8'));samples=json.loads((run/'summary.json').read_text(encoding='utf-8'))
assert manifest['status']=='observed' and sum(r['attempts'] for r in samples)==3544
rows=[[str(r['repeat']),{'baseline':'基线','slow':'注入','recovery':'恢复'}[r['phase']],f"{r['success']} / {r['attempts']}",f"{r['timeouts']} / {r['other_errors']}",f"{r['p95_ms']:.3f}",f"{r['p99_ms']:.3f}",f"{r['max_ms']:.3f}",str(r['eval_slowlog_us'][0]) if r['eval_slowlog_us'] else '—',str(r['overlap_count'])+' / '+(f"{r['overlap_max_ms']:.3f}" if r['overlap_max_ms'] is not None else '—')] for r in samples]
write('probe-summary.html','<h3 id="verification-redis-probe">真实证据一 · Redis：一个慢命令会影响另一个连接吗？</h3><p>先预测：单个短暂干扰是否足以让整轮 p99 明显变化？比较三类窗口，先看最大值与重叠样本，再看 p99、成功样本和失败。</p>'+table(['重复','窗口','成功 / 尝试','超时 / 其他错误','p95 ms','p99 ms','max ms','EVAL μs','相交数 / max ms'],rows)+'''<details><summary>揭示诊断与结论边界</summary><div class="details-content"><p>两个注入窗口都只有一个相交 PING，且刚好是本轮最大 RTT；恢复后下降，支持局部干扰。第 2 轮 recovery p99 反而高于 slow；1 个尖峰占 590 样本不到 1%，nearest rank p99 不一定反映。这不是端到端订单 p99，也不是证明固定负载吞吐或普通命令队列长度。</p><p>全部 3,544 次成功，0 超时、0 其他错误。没有 HTTP 请求或真实订单，因此拒绝与业务真值不适用，不能填为零。EVAL SLOWLOG 是执行范围，PING 相交是客户端区间，不证明精确跨进程时序。</p></div></details>''')
record=(DOC/'evidence/run-record.md').read_text(encoding='utf-8')
record_meta=record[record.index('**证据 ID：L2-CI'):record.index('### 实际观测')]
write('probe-details.html',md(record_meta,DOC/'evidence')+ '<p>7 个文件哈希和统计复算已核对，但哈希非来源认证。实际工作流状态、触发 SHA 与 artifact 另有核对。</p>')
public=json.loads((DOC/'evidence/runs/valkey-public-cm4.json').read_text(encoding='utf-8'))
write('public-summary.html','<h3 id="verification-valkey-case">真实证据二 · 公开 Valkey 案例：线程越多一定越快吗？</h3><p>四核 CM4 服务端，另一 CM4 生成负载。固定列出的请求参数：SET/GET 各计划 1000 万次、pipeline 16、benchmark 线程 5；作者展示两种 I/O 线程数的结果。</p>'+table(['配置 io-threads','命令','作者报告 req/s','作者报告 p50 ms','p99'],[[str(r['io_threads_config']),r['command'],f"{r['reported_requests_per_second']:.2f}",f"{r['reported_p50_ms']:.3f}",'未公开'] for r in public['rows']])+'''<details><summary>揭示反证与缺口</summary><div class="details-content"><p>5→2 的报告吞吐更高，与作者关于线程超额竞争的解释一致，但没有独立复现、重复波动、真实二进制版本、镜像 digest、样本和失败数。前一组单线程请求数不同，不能作严格单变量。不是本课 9.2.1 或本机实测；缺失 p99 不从 p50 推算。用它构造你自己的反证，而不是为生产设置线程数。</p></div></details>''')
write('public-details.html',md(f"- [{public['title']}]({public['source_url']}) · {public['author']} · {public['published_date']}\n- 原文章节：The test environment / Setting up our environment / Adding IO Threading。镜像 tag 为 valkey/valkey:latest，实际版本不详；作者的设备及实验不构成本地复现。\n- [课内归档公开案例元数据]({BASE}docs/v2/02a/evidence/runs/valkey-public-cm4.json)"))
write('repro.html','<details><summary>完整链路实验步骤（待 W02B）</summary><div class="details-content">'+md((DOC/'evidence/experiment-plan.md').read_text(encoding='utf-8').split('\n',1)[1],DOC/'evidence')+'</div></details><details><summary>指标字典、分桶及导入验证边界</summary><div class="details-content">'+md((DOC/'evidence/data-dictionary.md').read_text(encoding='utf-8').split('\n',1)[1],DOC/'evidence')+'</div></details>')
questions=[]
review=content[content.index('## 7. 理解验收'):]
# Separate lines and explicit answer content; each answer is natural prose without code fences.
for m in re.finditer(r'^\*\*(.+?)\*\*：([^\n]+)\n<details><summary>参考答案</summary>\n\n(.+?)\n\n</details>',review,re.M|re.S):
    title, question, answer=m.groups();questions.append({'question':title+'：'+question.replace('`',''),'answer':answer.replace('`','')})
assert len(questions)==4,len(questions)
questions += [{'question':'反例：所有 GET 执行都很快，p99 为什么仍然高？','answer':'GET 执行不包含入执行位前的等待；其他慢命令、I/O 或入口池都可能拉长 RTT。联合端到端耗时与 slowlog；阻塞命令挂起等待条件不等于持续占用主执行位。'},
              {'question':'实测辨别：第 2 轮 Redis 注入 max 明显升高，为何 recovery p99 反而更高？','answer':'单个尖峰低于样本的 1%，nearest rank p99 不包含最大这一点；本实验是闭环单实例局部探针，不能证明固定发压 p99。需要完整链路开环与业务对账作验证。'}]
def sourceblock(name,title,ids,location):
    return dict(type='source',title=title,evidenceId=ids,status='固定版本文件及测试断言已读（未执行上游测试）',location=location,file=name+'-sources.html')
def scene(id,label,desc,rate,slots,io,longcmd):
    return dict(id=id,label=label,description=desc,guided=True,params=dict(rate=rate,slots=slots,io=io,longcmd=longcmd))
scenes=[
 scene('baseline','A · 默认基线','100/s、8 槽、1 道、2 ms：建立低负载直觉。随后与 A@200 区分。',100,8,1,0),
 scene('baseline-200','① A@200 · 同速率基线','200/s、8 槽；先完成并暂存，再选择 B。',200,8,1,0),
 scene('pool','① B · 池受限','同 A@200，仅槽 8→1；不要与 A 默认直接归因。',200,1,1,0),
 scene('io','② C · I/O 受限','500/s、32 槽、1 道；完成暂存后对照 C/4。',500,32,1,0),
 scene('io-four','② C/4 · 提升 I/O','同 C，仅 I/O 道 1→4。',500,32,4,0),
 scene('slow','③ D · 慢命令','500/s、32 槽、4 道；仅 #12 为 40ms。暂存后移除慢命令。',500,32,4,1),
 scene('slow-off','③ D/无慢命令','同 D，仅命令模式改为全部 2ms。',500,32,4,0),
 scene('slow-io-two','④ D/2 · I/O 反例','同 D，仅 I/O 从 4 改 2；与 D 对照，不先猜数字。',500,32,2,1),
 scene('pool-slow','⑤ B/慢命令 · 分母反例','同 B，仅 #12 改慢；对照 B 的成功分位与失败数。',200,1,1,1)]
def param(id,label,unit,options):
 return dict(id=id,label=label,unit=unit,options=[dict(value=v,label=t) for v,t in options])
params=[param('rate','到达率','请求/s',[(x,str(x)) for x in [100,200,250,500]]),param('slots','H1 槽','个',[(x,str(x)) for x in [1,2,8,32]]),param('io','I/O 道','条',[(x,str(x)) for x in [1,2,4]]),param('longcmd','命令模式','',[(0,'全部 2 ms'),(1,'#12 40 ms'),(2,'全部 6 ms')])]
def pred(id,question,options,optional=False):return dict(id=id,question=question,options=options,optional=optional)
where=['无等待','连接池','缓存 I/O','命令执行']
workbench=dict(type='workbench',id='queue-02a',model='queue-02a',title='追踪 100 条订单命中请求',goal='先预测，再步进到哨兵与终态；暂存、切换一项因素并复核失败分母。',assumptions='L1 确定性抽象：100 条、等间隔；单 H1 池 FIFO 24、槽占到返回；独立 I/O 道每次 4 ms，串行执行 2/6/40 ms，回复 1 ms。60 ms 客户端截止；不传播取消、不重试，省略真实 CPU、TLS、建连、网络/调度、磁盘、脚本中断。先释放再处理到达，同刻等待上游优先。真实单 I/O 可能与执行共享线程。各数值仅模型。',guideScenario='baseline',scenarios=scenes,parameters=params,prediction='先做预测：不需要猜具体数值（终态才揭晓）',predictions=[pred('first','哪一处最先等待？',where),pred('deadline','会有调用超过 60 ms 吗？',['没有','有']),pred('peak','历史最大等待队列在哪里？',where,True),pred('effect','相对暂存轮，失败数会怎么变？',['减少','增多','不变'],True)],detailTitle='全部已到达请求 · 当前模型快照',intervalMs=750)
def evidence(level,status,id,summary,fields,file=None):
 d=dict(type='evidence',level=level,status=status,evidenceId=id,summary=summary,fields=[dict(label=k,value=v) for k,v in fields])
 if file:d['file']=file
 return d
data=dict(schemaVersion=1,meta=dict(id='02A',type='A',title='CPU 还没满，为什么 p99 先失控？',intro='一次正常 cache hit 的订单查询，为什么会卡在入口池、网络 I/O 或普通命令执行？把资源归属、排队、尾分位与实际证据放在同一条因果链上。',preview=True,duration='约 50–65 分钟',knowledge='K02 排队与饱和'),models=['model.js'],sections=[
section('guide','导读 · 从现象到三个假设',['guide'],[htmlblock('guide.html')]),
section('system','系统定位 · 等待如何传播',['system'],[dict(type='system-map',caption='D1 · 同步缓存命中读路径，MySQL 为权威真值，事件链为背景',activeNodes=['client','envoy','api','cache'],activeEdges=['client-envoy','envoy-api','api-cache']),htmlblock('system.html')]),
section('envoy','机制一 · 连接池不是全局连接表',['mechanism','implementation'],[htmlblock('envoy-intro.html'),htmlblock('envoy-graph.html'),htmlblock('envoy-implementation.html'),sourceblock('envoy','Worker 本地池 / H1-H2 与 breaker','E01–E09','Envoy v1.40.2 / v1.39.6')]),
section('cache','机制二 · 网络并行与命令串行',['mechanism'],[htmlblock('cache-intro.html')]),
section('redis','Redis · client 所有权交接',['implementation'],[htmlblock('redis-graph.html'),htmlblock('redis.html'),sourceblock('redis','client / IOThread 与主线程','RE01–RE09','Redis 8.12.1 / 8.10.0')]),
section('valkey','Valkey · I/O job 与结果队列',['implementation'],[htmlblock('valkey-graph.html'),htmlblock('valkey.html'),sourceblock('valkey','共享 inbox/outbox 与普通命令','V01–V08','Valkey 9.2.1 / 8.1.0'),htmlblock('cache-tradeoffs.html')]),
section('queue','机制三 · 容量、余量与尾延迟',['mechanism'],[htmlblock('queue-graph.html'),htmlblock('queue.html')]),
section('experiment','机制工作台 · 预测、观察、对照',['experiment'],[htmlblock('experiment.html'),workbench]),
section('verification','工程证据与设计取舍',['verification'],[htmlblock('verification.html'),
 evidence('L1','教学模拟','L1-02A','先用模型证伪资源假设：p99 只含按时成功，截止/拒绝和成功样本数另计。',[('状态','144 组合及 9 关键场景回归；不是实测'),('单位','ms / 条；等间隔开环教学抽象')]),
 htmlblock('probe-summary.html'),evidence('L2','CI 原始观测（局部）','L2-CI-REDIS-SLOW','已取得真实 Redis 探针；闭环 PING，不代表完整订单链路。',[('来源','GitHub Actions 47611386275 · attempt 1 · 2026-12-06'),('run_id',manifest['run_id']),('版本','Redis 8.12.1 / io-threads=1'),('隔离','4 逻辑核 runner / 2 CPU quota / 512 MiB 容器'),('原始记录','6 窗口；3544 次 PING；与原始 artifact 字节一致')],'probe-details.html'),
 htmlblock('public-summary.html'),evidence('L2','公开作者报告（不完整）','L2-PUBLIC-VALKEY-CM4','Valkey 官方博客作者的基准输出；不是本仓 CI 或本机实测。',[('作者 / 日期',public['author']+' · '+public['published_date']),('环境','两台 CM4；server 四核、8GB；镜像 latest'),('未公开','精确版本/digest、run_id、p99、失败数、重复波动')],'public-details.html'),
 evidence('L3','已执行局部 / 全链路待复现','L3-CI-REDIS-SLOW','课程 CI 执行过同一探针，不能替代学习者复现。完整 GET/cache 链路尚未实现，W01 只写入与 healthz。',[('局部','Redis 空实例，DBSIZE 0 → 0；容器确认移除'),('学员','待复现：独立环境运行 probe.py，保留 manifest 与原始记录'),('全链路','待 W02B：POOL / IO / SLOW / SLOW-IO；10s 预热 + 30s 窗口；至少 2 轮')]),htmlblock('repro.html')]),
section('review','理解验收 · 先复述，再核对',['review'],[dict(type='review',questions=questions),dict(type='reflection',workbench='queue-02a',filename='w02-02a-review.md',checks=['我能说出三处等待及所有者，并选择能区分它们的真实指标。','我能完成三组单变量，并预测增加 I/O 仍不能解决慢命令的反例。','我能解释 p99、成功样本、超时、拒绝的统计口径及如何对账。'])])
],handout=dict(file='handout.html',duration='约 12–18 分钟（估计）'))
write('lesson.json',json.dumps(data,ensure_ascii=False,indent=2)+'\n')
