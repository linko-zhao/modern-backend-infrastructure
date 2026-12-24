function mount(container, data) {
  const outcomes = ["未提交", "已提交", "未知"]
  const reasons = ["入口报 504", "回滚确认且窗口内为 0/0", "提交确认且窗口内为 1/1", "终态与合格读数缺失"]

  function make(tag, text = "", cls = "") {
    const el = document.createElement(tag)
    el.textContent = text
    el.className = cls
    return el
  }

  function choice(parent, prompt, choices) {
    const label = make("label", prompt)
    const select = make("select")
    for (const text of choices) select.append(make("option", text))
    label.append(select)
    parent.append(label)
    return select
  }

  function action(parent, text, onClick) {
    const button = make("button", text)
    button.type = "button"
    button.onclick = onClick
    parent.append(button)
    return button
  }

  const panel = make("div", "", "panel")
  panel.setAttribute("role", "group")
  panel.setAttribute("aria-label", "首次尝试取证")
  panel.append(make("strong", data.level + " · 首次尝试的事务提交了吗？"),
    make("p", data.scope),
    make("p", "甲设 fault=before，两行都写入后、调用提交前才触发等待。乙只改为 fault=after，若提交返回成功才触发等待。其余实验条件不变。注入点是配置，是否到达要看记录。丙做删证练习，遮去部分记录，检验还能排除哪种结果。"),
    make("p", "预测可留空，选「未知」表示你预测证据不足。回退保留预测，清除作答。换案或复位清空本轮，复位保留当前案。请先手抄对照。"))
  const setup = make("div", "", "row")
  const scene = choice(setup, "盲案", data.cases.map(c => c.name))
  const prediction = choice(setup, "预测", ["未预测", ...outcomes])
  const identity = make("code")
  const controls = make("div", "", "row")
  const back = action(controls, "上一步", () => move(-1))
  const next = action(controls, "下一步", () => move(1))
  action(controls, "复位", () => restart("已复位"))
  const status = make("p")
  status.setAttribute("role", "status")
  const trail = make("div")
  const diagnosis = make("div")
  const answer = choice(diagnosis, "结论", ["请选择", ...outcomes])
  const evidence = make("fieldset")
  evidence.append(make("legend", "依据（订单数 / 关联事件数）"))
  const options = reasons.map(reason => {
    const label = make("label")
    const radio = make("input")
    radio.type = "radio"
    radio.name = "basis"
    label.append(radio, reason)
    evidence.append(label)
    return radio
  })
  diagnosis.append(evidence)
  const check = action(diagnosis, "核对判断", verify)
  check.className = "primary"
  const feedback = make("p")
  feedback.setAttribute("role", "status")
  diagnosis.append(feedback)
  panel.append(setup, identity, controls, status, trail, diagnosis)
  container.append(panel)

  let step = 0
  const current = () => data.cases[scene.selectedIndex]
  const hints = [
    "从客户端开始，可直接步进。",
    "区分进程退出与 HTTP 响应。再核对是谁给了这个状态码。",
    "入口的等待结束了。找同一次尝试的事务终态。",
    "把最后一条阶段和终态对齐。下一步检查读数的窗口。",
    "取证结束。对照预测，选择结论与依据。"
  ]

  function render(message) {
    const c = current()
    identity.textContent = `run_id=${c.run_id} · request_id=${c.request_id} · attempt=${c.attempt}`
    prediction.disabled = step > 0
    back.setAttribute("aria-disabled", String(step === 0))
    next.setAttribute("aria-disabled", String(step === 4))
    next.className = step < 4 ? "primary" : ""
    status.textContent = `${message} · ${c.name}案 ${step}/4　${step === 0 && prediction.selectedIndex ? "从客户端开始。" : hints[step]}`
    trail.replaceChildren()
    function show(title, value) {
      trail.append(make("strong", title), make("code", value))
    }
    if (step >= 1) show("客户端", `curl_exit=${c.client.curl_exit} · http_code=${c.client.http_code}`)
    if (step >= 2) show("Envoy", `status=${c.envoy.status} · flags=${c.envoy.flags} · details=${c.envoy.details}`)
    if (step >= 3) show("Go", c.phases.join(" → ") + (c.result ? `(result=${c.result})` : " · 其后记录缺失"))
    if (step === 4) {
      const q = c.query || c.observer
      show("MySQL · " + q.window, `订单 ${q.orders} 条 · 订单号 ${q.order_id ?? "无"} · 关联事件 ${q.outbox} 条` +
        (c.query ? "" : " · 终态后重发前读数缺失"))
    }
    diagnosis.hidden = step !== 4
    answer.selectedIndex = 0
    for (const option of options) option.checked = false
    feedback.textContent = ""
  }

  function move(delta) {
    if (step + delta < 0 || step + delta > 4) return
    step += delta
    render(delta > 0 ? "已查看" : "已回退")
  }

  function restart(message) {
    step = 0
    prediction.selectedIndex = 0
    render(message)
  }

  // 仅用于这组三个同键、单写者、首次购买的固定教学轨迹。
  function verify() {
    const selected = options.findIndex(radio => radio.checked)
    if (!answer.selectedIndex || selected < 0) {
      feedback.textContent = "请同时选择结论与依据，再核对。"
      return
    }
    const {phases, result, query} = current()
    const confirmed = phases.at(-1) === "attempt_end" && phases.includes(result)
    const matched = confirmed && query?.window === "终态后、重发前"
    let verdict, why
    if (matched && result === "rollback_ok" && query.orders === 0 && query.outbox === 0) {
      verdict = 0
      why = "显式回滚成功，重发前独立读也未见两行。入口超时本身无法证明回滚。"
    } else if (matched && result === "commit_ok" && query.orders === 1 && query.outbox === 1) {
      verdict = 1
      why = `等待前已确认提交，独立读见订单 ${query.order_id} 和一条关联事件。请求取消不能撤销这次提交。`
    } else {
      verdict = 2
      why = "commit_called 只标记调用前。早读为空仍可能随后提交。请补查同键终态和原窗口内的主库记录。"
    }
    const resultText = answer.selectedIndex === verdict + 1 ? "结论相符" : "结论需修正"
    const basisText = selected === verdict + 1 ? "依据相符" : "依据需修正"
    const forecast = prediction.selectedIndex ? `预测为「${prediction.value}」` : "未预测"
    feedback.textContent = `${resultText}，${basisText}。${forecast}，证据支持「${outcomes[verdict]}」。${why}`
  }

  scene.onchange = () => restart("已换案")
  prediction.onchange = () => render(prediction.selectedIndex ? "已预测" : "已清预测")
  diagnosis.onchange = () => { feedback.textContent = "已修改，请核对判断。" }
  restart("待取证")
}
