function mount(container, cases) {
  const interval = 800;
  container.className = "mbi-bench";
  container.innerHTML = `
    <p class="evidence">证据级别 L1 · 合成推演</p>
    <p id="condition"></p>
    <div class="choices">
      <label>案例 <select id="case" aria-describedby="condition"></select></label>
      <label>预测 <select id="prediction">
        <option value="">请选择</option><option>未知</option><option>未提交</option><option>已提交</option>
      </select></label>
      <button id="submit" type="button">提交预测</button>
    </div>
    <div class="actions" role="group" aria-label="演练操作">
      <button id="back" type="button">上一步</button>
      <button id="step" type="button">下一步</button>
      <button id="play" type="button" aria-pressed="false">播放</button>
      <button id="reset" type="button">复位</button>
      <button id="reveal" type="button">揭晓判断</button>
    </div>
    <p id="status" role="status"></p>
    <p id="trace"></p>
    <p id="judgment" hidden></p>`;
  const control = id => container.querySelector("#" + id);
  const scenario = control("case");
  const prediction = control("prediction");
  const submit = control("submit");
  const back = control("back");
  const step = control("step");
  const play = control("play");
  const reset = control("reset");
  const reveal = control("reveal");
  const trace = control("trace");
  const judgment = control("judgment");
  const status = control("status");
  const condition = control("condition");
  const root = container.getRootNode();
  let selected = cases[0];
  let frame = 0;
  let committed = "";
  let answer = false;
  let playing = false;
  let timer;
  let generation = 0;

  for (const item of cases) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.name;
    scenario.append(option);
  }

  function keepFocusInView() {
    const active = root.activeElement;
    if (!active || !container.contains(active)) return;
    const bounds = active.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > innerHeight || bounds.left < 0 || bounds.right > innerWidth) {
      active.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
  }

  function render(message = "") {
    const active = root.activeElement;
    const last = frame === selected.steps.length;
    condition.textContent = selected.condition;
    trace.textContent = frame ? `${frame}/${selected.steps.length} ${selected.steps[frame - 1]}` : "0/4 · 等待预测";
    judgment.hidden = !answer;
    judgment.textContent = answer ? `${selected.outcome}。${selected.basis}` : "";
    status.textContent = message || (last ? "推演结束，可复位或回看。" : playing ? "播放中" :
      committed ? `已提交预测「${committed}」· 已暂停` : "选择并提交预测后可以推演。");

    const blocked = !committed || last;
    const canSubmit = Boolean(prediction.value && prediction.value !== committed);
    const canReveal = Boolean(committed && frame > 0 && !answer);
    if (!blocked) step.disabled = false;
    if ((active === submit && !canSubmit) || (active === back && frame === 0) ||
      ((active === step || active === play) && blocked) || (active === reveal && !canReveal)) {
      const next = active === reveal || last ? reset : blocked ? prediction : step;
      next.focus({ preventScroll: true });
    }
    submit.disabled = !canSubmit;
    back.disabled = frame === 0;
    step.disabled = blocked;
    play.disabled = blocked;
    play.setAttribute("aria-pressed", String(playing));
    play.textContent = playing ? "暂停" : "播放";
    reveal.disabled = !canReveal;
    keepFocusInView();
  }

  function pause() {
    clearTimeout(timer);
    timer = undefined;
    generation += 1;
    playing = false;
  }

  function advance() {
    if (frame >= selected.steps.length || !committed || document.hidden) return;
    frame += 1;
    if (frame === selected.steps.length) pause();
    render();
  }

  function schedule() {
    if (timer !== undefined) return;
    const scheduled = generation;
    timer = setTimeout(() => {
      if (scheduled !== generation) return;
      timer = undefined;
      if (!playing || document.hidden) {
        pause();
        render();
        return;
      }
      advance();
      if (playing) schedule();
    }, interval);
  }

  function resetAttempt() {
    pause();
    frame = 0;
    committed = "";
    prediction.value = "";
    answer = false;
    render();
  }

  scenario.addEventListener("change", () => {
    selected = cases.find(item => item.id === scenario.value);
    resetAttempt();
  });
  prediction.addEventListener("change", () => render());
  submit.addEventListener("click", () => {
    if (!prediction.value || prediction.value === committed) return;
    pause();
    committed = prediction.value;
    frame = 0;
    answer = false;
    render();
  });
  back.addEventListener("click", () => {
    if (frame === 0) return;
    pause();
    frame -= 1;
    answer = false;
    render();
  });
  step.addEventListener("click", () => {
    pause();
    advance();
  });
  play.addEventListener("click", () => {
    if (playing) {
      pause();
      render();
    } else if (committed && frame < selected.steps.length && !document.hidden) {
      playing = true;
      render();
      schedule();
    }
  });
  reset.addEventListener("click", resetAttempt);
  reveal.addEventListener("click", () => {
    if (!committed || frame === 0) return;
    answer = true;
    render();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) {
      pause();
      render("页面已隐藏，返回后请明确继续播放。");
    }
  });
  addEventListener("pagehide", () => {
    if (playing) {
      pause();
      render();
    }
  });
  addEventListener("resize", () => requestAnimationFrame(keepFocusInView));
  render();
}
