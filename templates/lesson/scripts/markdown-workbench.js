(() => {
  for (const root of document.querySelectorAll('[data-mbi-workbench]')) {
    const config = JSON.parse(root.querySelector('[data-mbi-workbench-config]').textContent);
    const selector = root.querySelector('[data-mbi-scenario]');
    const prediction = root.querySelector('[data-mbi-prediction]');
    const diagnostic = root.querySelector('[data-mbi-diagnostic]');
    const result = root.querySelector('[data-mbi-result]');
    const status = root.querySelector('[data-workbench-status]');
    const feedback = root.querySelector('[data-workbench-feedback]');
    const next = root.querySelector('[data-workbench-next]');
    const previous = root.querySelector('[data-workbench-previous]');
    const play = root.querySelector('[data-workbench-play]');

    // LDS uses native disabled buttons. Wait until all controls have been
    // updated before moving focus, and never reclaim it after a user Tab.
    root.addEventListener('focusout', ({target}) => {
      if (!target.matches('button:disabled')) return;
      queueMicrotask(() => {
        if (document.activeElement !== document.body) return;
        const destination = [previous, next, play].find(button => !button.disabled);
        destination?.focus();
      });
    });

    let final;
    const showPrediction = () => {
      result.hidden = !final || !prediction.value;
      result.textContent = result.hidden ? '' : `你的预测：${prediction.value}。请对照当前证据解释预测与结果的差异。`;
    };
    const current = () => config.scenarios.find(scenario => scenario.id === selector.value);
    const controller = window.LearningWorkbench.create(root, {
      steps: current().steps,
      onChange(snapshot, state) {
        diagnostic.replaceChildren();
        if (snapshot.topology) {
          const topology = document.createElement('p');
          topology.textContent = `订单拓扑：${snapshot.topology}。`;
          diagnostic.append(topology);
        }
        if (snapshot.metrics?.length) {
          const list = document.createElement('dl');
          for (const metric of snapshot.metrics) {
            const label = document.createElement('dt');
            const value = document.createElement('dd');
            label.textContent = metric.label;
            value.textContent = `${metric.value ?? '未记录'} ${metric.unit || ''}`;
            list.append(label, value);
          }
          diagnostic.append(list);
        }
        if (snapshot.diagnostic) {
          const note = document.createElement('p');
          note.textContent = snapshot.diagnostic;
          diagnostic.append(note);
        }
        final = state.index === current().steps.length - 1 ? snapshot : null;
        // Native form reset does not dispatch change for the LDS value outputs.
        for (const field of [selector, prediction]) {
          document.getElementById(field.dataset.valueOutput).textContent = field.selectedOptions[0].textContent;
        }
        if (final) {
          feedback.textContent = '已到末步，可返回上一步或复位。';
        } else if (next.disabled) {
          status.textContent = `自动播放 · ${config.states[snapshot.status]}`;
          feedback.textContent = '可暂停或复位。切换到其他页面时会自动暂停。';
        }
        showPrediction();
      },
    });
    selector.addEventListener('change', () => controller.replaceSteps(current().steps));
    prediction.addEventListener('change', showPrediction);
    root.querySelector('[data-mbi-interaction]').hidden = false;
  }
})();
