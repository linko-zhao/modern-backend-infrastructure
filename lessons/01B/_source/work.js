// build.py supplies the historical records from this lesson’s read-only files.
function mount(container) {
  const ownership = ["已提交", "已回滚", "证据不足"];
  const expectations = ["0/0", "1/1", "1/0", "证据不足"];
  const writers = ["首发", "第二发", "均未建单", "证据不足"];
  const entry = {
    title: "入口", question: "只凭这次 HTTP 响应，首发事务的提交状态是？",
    options: ownership, correct: "证据不足",
    reason: "响应码只记录入口结果。即便收到成功响应，也可能读到了既有订单。请核对同一次 Go 处理的终态。"
  };
  const forecast = (text, correct, reason) => ({
    title: "终态", text, question: "终态后、重发前，新会话查主库。你预计订单数 / 关联待办数是多少？",
    options: expectations, correct, reason
  });
  const cards = [
    ["甲", "两表已插入，提交前等待。请求取消后，Go 收到回滚成功确认。", "0/0",
      "两次插入都在同一事务内，确认回滚后均不生效。同键重发若成功提交，才会建单。",
      "若看到 1/1，先排查旧单、串键或其他写者。"],
    ["乙", "两表已插入，提交成功后等待。请求取消，Go 没有写回订单号。", "1/1",
      "提交已经成功，响应丢失不会撤回两条记录。同键同意图重发应复读原号。",
      "若读到 0/0，检查库、键、快照和后续删除。读到 1/0，还得查漏写。"],
    ["丙", "处理尚未结束时主库读到 0/0，后续日志缺失。", "证据不足",
      "早读之后仍可能提交或回滚。要拿到同次终态，再查重发前的独立主读。",
      "若窗口已过，晚读只能说明后来状态，不能补作首读。"]
  ].map(([name, text, read, reason, check]) => ({
    name: "L1 · 盲案" + name, source: "L1 假设推演 · 不计实测",
    frames: [
      {...entry, text: "新键首发收到 504。没有并发写入、修改或删除。"},
      forecast(text, read, reason),
      {title: "反证", text: "主读预测：" + read + "。这是推演，没有实际查询数据。" + check}
    ]
  }));

  function history(record) {
    const {batch, scene, path, run, key, attempts, final, ledger} = record;
    const [first, second] = attempts;
    const rollback = first.result === "rollback_ok";
    const count = q => q.read + (q.order ? "，" + q.order + " 号" : "");
    const sample = first.read
      ? "原采 " + first.time + " UTC，读到 " + count(first) + "。"
      : "首发原采查询缺失，留空。" + (scene === "before"
        ? "r1-additional.txt 后来补读为 0/0，不能回填这个窗口。" : "不能用末账回填。");
    const retry = second
      ? (scene === "conflict" ? "同键数量从 1 改成 2。" : "同键同意图。") +
        "HTTP " + second.status + " · " + second.result + "。二发原采查询缺失。" +
        (second.read ? 'supplement["2"] 追加读为 ' + count(second) + "，不增加发数。" : "")
      : "原件中没有第二发。不要把场景名当作已发生的动作。";
    const writer = rollback ? (second ? "第二发" : "均未建单") : "首发";
    const explanation = {
      duplicate_read: "同键复读已有订单，不会再建一单。",
      commit_ok: "第一发已回滚，第二发正常提交才写入。",
      conflict: "改量触发冲突，原单数量仍为 1。"
    };
    return {
      name: batch + " · " + scene,
      source: "L2 历史记录 · 2026-12-24 UTC · " + path,
      identity: run + "\n" + key,
      frames: [
        {...entry, text: "尝试 1 · HTTP " + first.status + " · flags " + first.flags +
          " · 上游尝试 " + first.upstream + " 次。按运行号、购买键、尝试号查入口。" +
          (batch === "B1" ? "入口取自 r1-envoy.txt。" : "")},
        forecast("首发 Go · attempt_end.result = " + first.result + "。新键，无并发写入、修改或删除。",
          rollback ? "0/0" : "1/1",
          rollback ? "事务回滚，两表写入都撤销。预测不能替代读数。" : "两表同事务提交。还须查读数和查询窗口。"),
        {title: "首读", text: sample + (second ? "第二发开始于 " + second.start + " UTC。对照先后顺序，再看重发。" : "核对文件内实际发数。")},
        {title: "重发", text: retry, question: "综合前述终态和读数，这个购买键由哪一发建单？",
          options: writers, correct: writer, reason: second ? explanation[second.result] :
            "仅一次尝试，Go 记录为 " + first.result + "。终态可用于判断，但保留原采首读缺口。"},
        {title: "末账", text: ledger + " · " + (final || "未找到此键") +
          "。末账只证明最终状态。两批之间换了空卷，不能跨卷拼单号。订单与 outbox 同写也不能证明送达、成交或结算。"}
      ]
    };
  }

  const scenarios = [...cards, ...records.map(history)];
  container.className = "diagnostic";
  container.innerHTML = `
    <header><strong>逐证诊断</strong><label>切换案例 <select id="scenario"></select></label></header>
    <p class="hint">切换或复位会清空本轮预测。回退只重看证据。请在纸上保留各案对照。</p>
    <div id="source"></div>
    <details id="ids"><summary>核对运行号与购买键</summary><code></code></details>
    <ol aria-label="证据顺序"></ol>
    <section aria-live="polite" aria-atomic="true">
      <strong id="title"></strong>
      <p id="trace"></p>
      <p id="question"></p>
    </section>
    <div id="predict">
      <label>预测 <select id="choice" aria-describedby="question"></select></label>
      <button id="submit">提交预测</button>
    </div>
    <p role="status" id="feedback"></p>
    <footer><button id="back">上一步</button><button id="next">下一步</button><button id="reset">复位</button></footer>
  `;
  const get = selector => container.querySelector(selector);
  const scenario = get("#scenario");
  const choice = get("#choice");
  const submit = get("#submit");
  const next = get("#next");
  const back = get("#back");
  const reset = get("#reset");
  const feedback = get("#feedback");
  scenarios.forEach((item, index) => scenario.add(new Option(item.name, index)));
  let item, position, predictions;

  function draw(focus) {
    const frame = item.frames[position];
    const saved = predictions[position];
    const last = position === item.frames.length - 1;
    get("ol").replaceChildren(...item.frames.map((step, i) => {
      const li = document.createElement("li");
      li.textContent = step.title;
      if (i === position) li.setAttribute("aria-current", "step");
      if (i < position) li.className = "past";
      return li;
    }));
    get("#title").textContent = "第 " + (position + 1) + " / " + item.frames.length + " 步 · " + frame.title;
    get("#trace").textContent = frame.text;
    get("#question").textContent = frame.question || "";
    get("#predict").hidden = !frame.question;
    choice.replaceChildren(new Option("请选择", ""));
    if (frame.question) {
      for (const value of [...frame.options, "暂不作答"]) choice.add(new Option(value));
    }
    choice.value = saved || "";
    choice.disabled = !!saved;
    submit.disabled = true;
    back.disabled = position === 0;
    next.disabled = last || (!!frame.question && !saved);
    if (saved) {
      const verdict = saved === "暂不作答" ? "未作答" : saved === frame.correct ? "预测符合" : "请修正判断";
      feedback.textContent = verdict + " · " + frame.correct + "。" + frame.reason;
    } else {
      feedback.textContent = frame.question ? "提交预测或选择「暂不作答」后继续。" :
        last ? "已到末步。复位重练，或切换案例继续核证。" : "先记下原采读数或缺口，再继续。";
    }
    if (focus) {
      const target = last ? reset : next.disabled ? choice : next;
      target.focus({preventScroll: true});
      get("section").scrollIntoView({block: "nearest", behavior: "instant"});
      target.scrollIntoView({block: "nearest", behavior: "instant"});
    }
  }
  function start() {
    item = scenarios[scenario.selectedIndex];
    position = 0;
    predictions = [];
    get("#source").textContent = item.source;
    get("#ids").open = false;
    get("#ids").hidden = !item.identity;
    get("code").textContent = item.identity || "";
    draw(false);
  }
  scenario.onchange = start;
  reset.onclick = () => { start(); choice.focus(); };
  choice.onchange = () => { submit.disabled = !choice.value; };
  submit.onclick = () => {
    if (!choice.value || predictions[position]) return;
    predictions[position] = choice.value;
    draw(true);
  };
  back.onclick = () => { if (position > 0) { position--; draw(true); } };
  next.onclick = () => { if (!next.disabled) { position++; draw(true); } };
  start();
}
