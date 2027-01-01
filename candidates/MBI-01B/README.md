# 01B · 下单收到 504，哪一次请求写入了订单？

完整解压并保留目录结构，在 Markdown 阅读器中打开 [正文](content.md)。先遮住文末参考答案和讲义，按正文给出的索引在纸上预测，再查两批历史记录。无需启动数据库或执行脚本。系统图是正文内的 Mermaid 源码，若阅读器不支持渲染，可直接打开随附的独立 HTML。

## 冻结材料与原址

- 课程仓库 modern-backend-infrastructure，冻结归档 `b384e4b6e7ad32875737f911d98693ce4bbb2079b2bacfd3a132452c92d4fdb2`。
- `src/` 下四件源码对应 `0958d6d757fe:labs/week-01/`。main.go、envoy.yaml、schema.sql 同名，lab-run.py 对应原 run.py，内容未改动。
- `data/` 内十四件记录对应 `d2f5648d239f:content/01B/evidence/` 下同相对路径。B1 位于 round1/，B2 位于 data/ 直属文件。两批独立查证，不能相互补缺。

## 阅读辅助

打开 HTML 后，从目录「三张遮答卡」开始。按案切换、预测、逐步查证。切换与复位清空预测，回退仅复查本轮，纸面另留对照。L1 三案没有实际读数。L2 两批十组来自既有原件，不触发新请求。入口按运行号、键和尝试号匹配，B1 取 r1-envoy.txt，B2 取首发原采和二发追加。Go 结果取相应 attempt_end，主读取原采或 B2 二发追加，首发缺失保留。工作台下方可展开纸面线索与原件索引。禁脚本也可使用这部分。

content.md 和 18 件材料保持冻结字节。README.md、render.json、work.js、work.css、build.py 为配套文件。使用 Python 3、PATH 中的 Learning Toolkit 1.1.0 候选（内置 LDS 0.3.0）及其 Mermaid 构建依赖，在解压目录运行下列命令。build.py 在临时副本加练习提示、折叠纸面线索和原件索引，提取证据供章节绑定，再依次 check、build。请选择未占用路径。直接阅读无需安装工具。

```sh
python3 build.py ../MBI-01B.html
```

正文提及的追加采集顺序可在下方核对。摘自历史提交 `d2f5648d239f:content/01B/evidence/observe.py` 第 37–61 行，供只读对照，不是独立执行脚本。

```python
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

```
