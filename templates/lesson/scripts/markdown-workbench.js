(() => {
  for (const root of document.querySelectorAll('[data-mbi-workbench]')) {
    const config = JSON.parse(root.querySelector('[data-mbi-workbench-config]').textContent);
    const selector = root.querySelector('[data-mbi-scenario]');
    const prediction = root.querySelector('[data-mbi-prediction]');
    const diagnostic = root.querySelector('[data-mbi-diagnostic]');
    const result = root.querySelector('[data-mbi-result]');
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
        showPrediction();
      },
    });
    selector.addEventListener('change', () => controller.replaceSteps(current().steps));
    prediction.addEventListener('change', showPrediction);
    root.querySelector('[data-mbi-interaction]').hidden = false;
  }
})();
