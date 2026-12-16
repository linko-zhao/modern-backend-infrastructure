(() => {
  for (const root of document.querySelectorAll('[data-mbi-workbench]')) {
    const config = JSON.parse(root.querySelector('[data-mbi-workbench-config]').textContent);
    const panel = root.querySelector('[data-mbi-interaction]');
    const selector = panel.querySelector('[data-mbi-scenario]');
    const prediction = panel.querySelector('[data-mbi-prediction]');
    const diagnostic = panel.querySelector('[data-mbi-diagnostic]');
    const line = panel.querySelector('.lds-workbench-line');
    const result = panel.querySelector('[data-mbi-result]');
    const feedback = panel.querySelector('[data-workbench-feedback]');
    const current = () => config.scenarios.find(scenario => scenario.id === selector.value);

    function renderCanvas(canvas, snapshot) {
      canvas.replaceChildren();
      const add = (parent, tag, text) => {
        const child = document.createElement(tag);
        if (text) child.textContent = text;
        parent.append(child);
        return child;
      };
      const node = (row, label) => {
        const part = add(row, 'div');
        part.className = 'lds-workbench-flow-part';
        add(part, 'b', label).className = 'lds-workbench-node';
      };
      if (snapshot.objects.length) {
        const objects = add(canvas, 'div');
        objects.className = 'lds-workbench-slots';
        for (const name of snapshot.objects) node(objects, name);
      }
      for (const route of snapshot.routes) {
        const row = add(canvas, 'div');
        row.className = 'lds-workbench-slots';
        node(row, route.from);
        add(row, 'span', '→').className = 'lds-workbench-arrow';
        node(row, route.to);
        add(canvas, 'small', `${route.label} · ${route.async ? '异步' : '同步'}`);
      }
      if (snapshot.topology) {
        canvas.setAttribute('aria-label', snapshot.topology);
        canvas.setAttribute('role', 'group');
      } else {
        canvas.removeAttribute('aria-label');
        canvas.removeAttribute('role');
      }
      if (snapshot.metrics?.length) {
        const list = add(canvas, 'dl');
        for (const metric of snapshot.metrics) {
          const row = add(list, 'div');
          add(row, 'dt', metric.label);
          add(row, 'dd', `${metric.value ?? '未记录'} ${metric.unit}`);
        }
      }
      if (snapshot.diagnostic) add(canvas, 'p', snapshot.diagnostic);
      if (!canvas.childElementCount) add(canvas, 'strong', config.states[snapshot.status]);
    }

    // Size only the changing regions against this scenario at the actual text
    // width. The live controls, focus and playback survive every reflow.
    function reserveSpace() {
      const probe = diagnostic.cloneNode(false);
      const text = line.querySelector('p').cloneNode(false);
      probe.style.visibility = text.style.visibility = 'hidden';
      panel.append(probe);
      line.append(text);
      let canvasHeight = 0, explanationHeight = 0;
      probe.style.minHeight = text.style.minHeight = '';
      for (const snapshot of current().steps) {
        renderCanvas(probe, snapshot);
        text.textContent = snapshot.explanation;
        canvasHeight = Math.max(canvasHeight, Math.ceil(probe.getBoundingClientRect().height));
        explanationHeight = Math.max(explanationHeight, Math.ceil(text.getBoundingClientRect().height));
      }
      probe.remove();
      text.remove();
      diagnostic.style.minHeight = canvasHeight + 'px';
      line.querySelector('p').style.minHeight = explanationHeight + 'px';
    }

    function syncLabels() {
      for (const field of [selector, prediction]) {
        const output = document.getElementById(field.dataset.valueOutput);
        output.textContent = field.selectedOptions[0].textContent;
        // Show the full value only when the native select would truncate it.
        output.hidden = false;
        output.hidden = output.offsetWidth > output.textContent.length * parseFloat(getComputedStyle(field).fontSize) + 40;
      }
    }

    const question = prediction.form.getAttribute('aria-describedby');
    prediction.setAttribute('aria-describedby', `${question} ${prediction.dataset.valueOutput}`);
    panel.hidden = false;
    const controller = window.LearningWorkbench.create(panel, {
      steps: current().steps,
      onChange(snapshot, state) {
        renderCanvas(diagnostic, snapshot);
        syncLabels();
        const final = state.index === current().steps.length - 1;
        if (final) feedback.textContent = '已到末步，可返回上一步或复位。';
        result.hidden = !final || !prediction.value;
        result.textContent = result.hidden ? '' : `你的预测：${prediction.value}。请对照轨迹中的证据核验。`;
      },
    });
    selector.addEventListener('change', event => {
      // replaceSteps already resets parameters. Avoid a second form-level reset.
      event.stopPropagation();
      controller.replaceSteps(current().steps);
      reserveSpace();
    });
    prediction.addEventListener('change', syncLabels);
    let width;
    new ResizeObserver(([entry]) => {
      if (width === entry.contentRect.width) return;
      width = entry.contentRect.width;
      syncLabels();
      reserveSpace();
    }).observe(panel);
  }
})();
