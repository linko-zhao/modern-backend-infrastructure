import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { Blocked, nativePng, resolveByteRecord, selectionBytes, sha256, validHandoutEntry } from './m2-07-b-evidence.mjs';

export function cells(build, mode) {
  const native = mode.startsWith('native');
  const onlyWorkbench = mode === 'native-workbench';
  const widths = mode === 'full' ? [320, 390, 768, 1440] : native ? [1440] : [320, 1440];
  return build.products.filter(product => !native || (product.form === 'enhanced' && product.mode === 'single'))
    .flatMap(product => widths.flatMap(width => (onlyWorkbench ? [true] : [true, false]).map(scripted => ({
      product, width, scripted, native, onlyWorkbench, enhanced: product.form === 'enhanced',
      label: [product.form, product.mode, width, scripted ? 'js' : 'no-js'].join('-')
    }))));
}

export function plannedChecks(build, plan, mode, cases) {
  const rows = [{ id: 'environment.browser', rule: 'browser', applicability: 'required', basis: '浏览器启动证据', dependencies: [] }];
  for (const cell of cells(build, mode)) {
    const { product, width, scripted, native, onlyWorkbench, enhanced, label } = cell;
    const add = (name, rule = name, settings = {}) => {
      const { dependencies = [], applicability = 'required', basis = 'MBI #65 A2 隔离判例', expected, file, selectionCell } = settings;
      rows.push({ id: label + '.' + name, rule, expected, file, selectionCell, applicability, basis,
        dependencies: ['environment.browser', ...(name === 'environment.page' ? [] : [label + '.environment.page']),
          ...dependencies.map(dependency => label + '.' + dependency)] });
    };
    add('environment.page', 'page', { applicability: 'optional', basis: '当前浏览器格读取固定实物并确认离线',
      expected: { sha256: product.sha256, scripted } });
    const newNavigation = enhanced && !build.legacy;
    if (!onlyWorkbench) {
      add('T12.static-offline', 'offline', { expected: { enhanced, scripted, single: product.mode === 'single' } });
      if (newNavigation) {
        add('D03.explicit-teaching-toc', 'toc', { expected: { chapters: plan.teachingChapters, children: plan.childSections } });
        add('D07.handout-subtree-excluded', 'excludedTree', { expected: [plan.handout, ...plan.handoutChildren] });
        add('D07.independent-entry', 'entry', { expected: plan.handoutShortcut });
        add('T10.handout-access', 'handoutAccess', { expected: { scripted, handout: plan.handout, shortcut: plan.handoutShortcut } });
        add('D07.deep-links', 'deepLinks', { expected: { scripted, ids: [plan.handout, ...plan.handoutChildren, plan.source] } });
        add('D04.child-to-parent', 'parent', { expected: { ...plan.childSections, [plan.handoutShortcut]: plan.teachingChapters.at(-1) },
          ...(scripted ? {} : { applicability: 'excluded', basis: 'A2：无脚本仅核原生可达，动态当前项不适用。' }) });
      }
      if ([320, 1440].includes(width)) {
        const history = { plan, scripted, newNavigation, enhanced };
        for (const delay of native ? [350] : [350, 1250]) {
          add('F01.' + delay, 'history', { expected: { ...history, delay, withTab: false },
            dependencies: newNavigation ? ['D07.independent-entry'] : [] });
        }
        if (enhanced && product.mode === 'single' && scripted && width === 320) {
          add('F01.350-tab', 'history', { expected: { ...history, delay: 350, withTab: true },
            dependencies: newNavigation ? ['D07.independent-entry'] : [] });
        }
      }
      if (enhanced && (native || (product.mode === 'single' && width === 1440))) {
        const copyExcluded = { applicability: 'excluded', basis: 'A2：禁脚本没有可操作复制按钮，下载单列。' };
        for (const source of plan.sources) {
          for (const kind of ['download', 'dom', 'range', 'selection', 'button']) {
            add('lf.' + source.name + '.' + kind, kind === 'selection' ? 'selection' : kind === 'button' ? 'button' : 'bytes', {
              expected: ['download', 'button'].includes(kind) ? source.original : source.preview,
              ...(kind === 'selection' && { selectionCell: { headless: !native, scripted,
                operation: 'selectAllChildren', pageKey: label + '.environment.page' } }),
              file: kind === 'download' ? label + '.download-' + source.name :
                kind === 'button' ? label + '.clipboard-' + source.name : undefined,
              ...(kind === 'button' && !scripted ? copyExcluded : {})
            });
          }
        }
        if (native && scripted) {
          const single = plan.sources.find(source => source.name === 'single.txt');
          add('lf.single.txt.native-drag', 'selection', { expected: single.preview,
            selectionCell: { headless: false, scripted: true, operation: 'single-line-drag', pageKey: label + '.environment.page' } });
          add('lf.single.txt.ctrl-c', 'bytes', { expected: single.preview, applicability: 'optional',
            basis: 'A2：真实 Ctrl+C 原始证据单列，按钮/Selection 门禁各自独立。', file: label + '.native-ctrl-c-single.txt' });
        }
      }
    }
    if (enhanced && scripted && product.mode === 'single' && (width === 320 || native)) {
      for (const part of ['initial', 'pause-before-frame', 'painted-first-step', 'rapid-switch', 'fold-retains-state',
        'manual-terminal', 'automatic-terminal', 'visibility', 'focus-and-motion']) {
        add('workbench.' + part, part, { expected: part === 'manual-terminal' ? cases : undefined,
          dependencies: part === 'initial' ? [] : ['workbench.initial'] });
      }
    }
    if (native) add('native-zoom', 'zoom', { expected: pathToFileURL(product.entry).href, file: label + '-native-200.png' });
  }
  return rows;
}

const inViewport = row => Number.isFinite(row.top) && Number.isFinite(row.bottom) &&
  row.top >= row.headerBottom - 1 && row.bottom <= row.viewportHeight + 1 && row.bottom > row.top;

export function decide({ rule, expected, file, selectionCell }, view, prior, evidenceDir) {
  assert(view && typeof view === 'object' && Object.keys(view).length > 0, 'missing observations');
  if (['bytes', 'selection', 'button'].includes(rule)) {
    if (file) assert.equal(view.file, file, 'the planned raw evidence file is required');
    const actual = resolveByteRecord(view.actual);
    const reference = Buffer.from(expected);
    if (rule === 'button') {
      assert.equal(view.clickTrusted, true, 'trusted button click is missing');
      assert.equal(view.clipboardSha256, sha256(actual), 'X11 clipboard digest differs from observed bytes');
    }
    if (rule !== 'selection') return actual.equals(reference);
    const execution = prior('environment.browser').identity;
    const page = prior(selectionCell.pageKey);
    const { headless, scripted, operation } = selectionCell;
    assert.equal(execution.headless, headless, 'browser identity does not match the planned execution');
    assert.equal(page.scripted, scripted, 'page script state does not match the planned cell');
    const { selection } = view.environment;
    assert.equal(selection.text, actual.toString('utf8'), 'Selection endpoints and bytes disagree');
    const environment = { ...execution, scripted, selection, operation };
    const expectedKeys = ['browser', 'product', 'binarySha256', 'os', 'arch', 'headless', 'protocol', 'scripted', 'operation'];
    if (operation === 'single-line-drag') {
      const { startX, endX, y, targetBounds } = view.environment;
      Object.assign(environment, page.viewport, { display: execution.display, startX, endX, y, targetBounds });
      expectedKeys.push('width', 'height', 'dpr', 'display');
    }
    for (const key of expectedKeys) assert.deepEqual(view.environment[key], environment[key],
      'Selection environment contradicts recorded execution: ' + key);
    const result = selectionBytes(reference, actual, environment);
    assert.deepEqual(view.expected, result.expected, 'Selection reference differs from frozen preview');
    assert.equal(view.match, result.match, 'Selection exact comparison disagrees');
    assert.equal(view.exception, result.exception, 'Selection exception disagrees');
    assert.equal(view.pass, result.pass, 'Selection verdict disagrees');
    return result.pass;
  }
  switch (rule) {
    case 'browser': return typeof view.identity?.browser === 'string' && view.identity.browser.length > 0;
    case 'page': return view.sha256 === expected.sha256 && view.scripted === expected.scripted && view.offline === 'net::ERR_INTERNET_DISCONNECTED' && view.online === false;
    case 'offline': return [view.utf8, view.noPageOverflow, view.hasQuestion, view.visibleMechanism].every(value => value === true) &&
      Boolean(view.staticCard) && (!expected.enhanced || (view.handoutClosed && view.answerClosed)) &&
      (!expected.enhanced || !expected.single || view.inline) && (expected.scripted || view.unmounted) &&
      view.offline === 'net::ERR_INTERNET_DISCONNECTED' && view.external.length === 0 && view.errors.length === 0;
    case 'toc': {
      const chapters = [];
      const children = [];
      for (const [tag, id] of view.outline) {
        if (tag === 'H2') chapters.push(id);
        else children.push([id, chapters.at(-1)]);
      }
      return isDeepStrictEqual(view.actual, expected.chapters) && isDeepStrictEqual(chapters, expected.chapters) &&
        isDeepStrictEqual(children, Object.entries(expected.children));
    }
    case 'excludedTree': return isDeepStrictEqual(view.existing.map(item => item.id), expected) &&
      view.existing.every(item => /^H[2-6]$/.test(item.tag) && !view.actual.includes(item.id));
    case 'entry': return validHandoutEntry(view, expected);
    case 'handoutAccess': return view.state.fragment === expected.shortcut && inViewport(view.state) && view.opened && view.closed &&
      view.title === expected.handout && view.focusAfterClose && (!expected.scripted || view.focused);
    case 'deepLinks': return isDeepStrictEqual(view.observations.map(row => row.fragment), expected.ids) &&
      view.observations.every(row => inViewport(row) && (!expected.scripted || row.panelOpen !== false));
    case 'parent': return isDeepStrictEqual(view.observations.map(row => row.fragment), Object.keys(expected)) &&
      view.observations.every(row => inViewport(row) && isDeepStrictEqual(row.current, [expected[row.fragment]]));
    case 'history': return historyPassed(view, expected);
    case 'initial': return view.frames.length === 2 && view.frames.every(frame => frame.startsWith('0/4')) &&
      view.pointDisabled && view.playDisabled && view.revealDisabled;
    case 'pause-before-frame': return view.frame.startsWith('0/4') && view.revealDisabled;
    case 'painted-first-step': return view.firstFrame.startsWith('1/4') && view.revealed && view.afterBack.startsWith('0/4') &&
      view.revealDisabled && view.hiddenJudgment && view.prediction === '未提交';
    case 'rapid-switch': return view.frame.startsWith('0/4') && view.case === 'C' && view.prediction === '' && view.revealDisabled;
    case 'fold-retains-state': return view.before === view.after && view.focus && view.prediction === '未知' && view.opened && view.closed;
    case 'manual-terminal': {
      const truth = expected.flatMap(entry => ['未知', '未提交', '已提交'].map(choice => ({
        case: entry.id, choice, observed: entry.steps.map((step, index) => `${index + 1}/4 ${step}`), focused: true,
        judgment: entry.outcome + '。' + entry.basis, resetCase: entry.id, resetPrediction: '', resetFrame: '0/4 · 等待预测'
      })));
      return isDeepStrictEqual(view.rows, truth);
    }
    case 'automatic-terminal': return view.frame.startsWith('4/4') && view.focus;
    case 'visibility': return isDeepStrictEqual(view.frames.map(row => row.frame), [0, 1]) &&
      view.frames.every(row => row.hidden && !row.returnedHidden && row.during.startsWith(row.frame + '/')
        && row.returned === row.during && row.playing === 'false');
    case 'focus-and-motion': return view.sizes.length >= 8 &&
      view.sizes.every(({ width, height }) => width >= 44 && height >= 44) &&
      view.geometry.visible && view.geometry.focus && view.geometry.reduced && view.geometry.outline && view.same;
    case 'zoom': {
      if (view.screenshot?.name !== file) throw new Blocked('缺少对应实页的原生窗口 PNG');
      const { name, ...record } = view.screenshot;
      if (!isDeepStrictEqual(nativePng(join(evidenceDir, name)), record) ||
        record.width < view.after.width * view.after.dpr - 2 || record.height < view.after.height * view.after.dpr - 2) {
        throw new Blocked('原生窗口 PNG 与实测记录不符');
      }
      const browser = prior('environment.browser').identity;
      if (view.after.url !== expected || view.after.hidden || !view.after.title ||
        view.activeWindow?.pid !== browser.pid || !view.activeWindow.title.includes(view.after.title)) {
        throw new Blocked('原生窗口与实际受验页面不符');
      }
      return view.nativeKeys === 5 && view.after.dpr === view.before.dpr * 2 &&
        Math.abs(view.after.width * 2 - view.before.width) <= 2 && !view.after.overflow;
    }
    default: throw Error('unknown check rule: ' + rule);
  }
}

function historyPassed(view, { plan, scripted, newNavigation, enhanced, delay, withTab }) {
  const handout = newNavigation ? plan.handoutShortcut : plan.handout;
  const path = [['question', plan.question], ['handout', handout], ['source', plan.source],
    ['back', handout], ['forward', plan.source], ['refresh', plan.source], ['reselect', plan.source],
    ['back-again', handout], ['recover', handout]];
  return view.delay === delay && view.withTab === withTab && view.observations.length === path.length &&
    view.observations.every((row, index) => {
      const [action, target] = path[index];
      const current = target === handout && newNavigation ? plan.teachingChapters.at(-1) : target;
      const focus = ['question', 'handout', 'source', 'forward', 'reselect', 'recover'].includes(action);
      const isDisclosure = enhanced && [handout, plan.source].includes(target);
      const opened = target === handout ? row.handoutOpen === true : row.sourceOpen > 0;
      const initial = action === 'handout' || action === 'source';
      const disclosed = row.disclosure;
      const manual = disclosed?.after.open === true && disclosed.after.readable === true &&
        (disclosed.before.open ? !initial && disclosed.gesture === null :
          disclosed.gesture === (delay === 350 ? 'Space' : 'click')) &&
        (target !== handout || row.handoutOpen === disclosed.before.open);
      const structural = !isDisclosure || (!scripted && newNavigation ? manual : opened);
      return row.action === action && row.fragment === target && inViewport(row) && structural &&
        (!scripted || (isDeepStrictEqual(row.current, [current]) && (!focus || row.focus === target))) &&
        (!withTab || (row.afterTab?.focusIndex >= 0 && row.afterTab?.focusIndex !== row.focusIndex &&
          row.afterTab?.focusVisible === true));
    });
}
