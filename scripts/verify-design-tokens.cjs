// Read-only V2 and LDS 0.3.0 design specification audit. Run from repository root:
// node scripts/verify-design-tokens.cjs
// Checks the documented palette, not actual DOM, opacity, focus geometry or WCAG conformance.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');

const fixed = {
  'bg-page': '#FAFAFA',
  'bg-surface': '#FFFFFF',
  'bg-subtle': '#F4F4F4',
  'bg-hover': '#EEEEEE',
  'text-heading': '#383838',
  'text-primary': '#525252',
  'text-secondary': '#737373',
  'text-disabled': '#A3A3A3',
  'border-default': '#E5E5E5',
  'border-strong': '#D4D4D4',
  'theory-bg': '#EFF2EF',
  'theory-border': '#DCE3DC',
  'theory-text': '#536B58',
  'architecture-bg': '#EDF1F4',
  'architecture-border': '#DCE3E9',
  'architecture-text': '#536979',
  'practice-bg': '#F3F0EB',
  'practice-border': '#E5DFD5',
  'practice-text': '#77674F',
  'warning-bg': '#F4EEEC',
  'warning-border': '#E7DAD6',
  'warning-text': '#8B6159',
  'extension-bg': '#F0EDF3',
  'extension-border': '#E2DCE8',
  'extension-text': '#71617F',
};

const doc = fs.readFileSync('design.md', 'utf8');
const root = doc.match(/```css\s*\n:root\s*\{([^}]+)\}\s*\n```/);
assert(root, 'Missing canonical CSS :root block in design.md');
const tokens = new Map();
for (const [, name, value] of root[1].matchAll(/^\s*--([\w-]+):\s*([^;]+);/gm)) {
  assert(!tokens.has(name), 'Duplicate token: ' + name);
  tokens.set(name, value.trim());
}
for (const [key, value] of Object.entries(fixed)) {
  assert.equal(tokens.get(key), value, 'Fixed token changed: --' + key);
}
console.log('Fixed tokens:', Object.keys(fixed).length, 'PASS');

const {version} = JSON.parse(fs.readFileSync('vendor/lds/vendor-lock.json', 'utf8'));
const lds = execFileSync('unzip', ['-p', `vendor/lds/learning-design-system-${version}.zip`, 'styles/tokens.css'], {encoding:'utf8'});
const ldsTokens = new Map([...lds.matchAll(/^\s*--([\w-]+):\s*([^;]+);/gm)].map(([,key,value]) => [key,value.trim()]));
// LDS 0.3.0 retains 21 V2 colors and revises four. Pin the accent roles too.
assert.equal(version, '0.3.0', 'Review the pinned palette for the new LDS version');
const ldsFixed = {
  ...fixed,
  'text-heading': '#20242B',
  'text-primary': '#373B42',
  'text-secondary': '#626B77',
  'border-default': '#DFE3EB',
  'text-secondary-tinted': '#60697A',
  'reading-heading': '#20242B',
  'reading-body': '#373B42',
  'reading-emphasis': '#4057A7',
  'action-bg': '#4057A7',
  'action-hover': '#334889',
  'action-active': '#25386F',
  'action-text': '#FFFFFF',
  'focus-ring': '#4057A7',
  'link-text': '#4057A7',
  'toc-current': '#4057A7',
  'toc-marker': '#4057A7',
};
for (const [key, value] of Object.entries(ldsFixed)) {
  assert.equal(ldsTokens.get(key), value, 'LDS fixed token changed: --' + key);
}
console.log('Pinned LDS fixed tokens:', Object.keys(ldsFixed).length, 'PASS');

function resolve(name, palette, chain = []) {
  assert(!chain.includes(name), 'Circular alias: ' + [...chain, name].join(' -> '));
  const value = palette.get(name);
  assert(value, 'Unknown color token: --' + name);
  const alias = value.match(/^var\(--([\w-]+)\)$/);
  if (alias) return resolve(alias[1], palette, [...chain, name]);
  assert(/^#[0-9A-Fa-f]{6}$/.test(value), name + ': expected opaque six-digit sRGB color');
  return value;
}
function luminance(hex) {
  const channel = index => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
function ratio(a, b, palette = tokens) {
  const x = luminance(resolve(a, palette));
  const y = luminance(resolve(b, palette));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const themes = ['theory', 'architecture', 'practice', 'warning', 'extension'];
const light = ['bg-page', 'bg-surface', 'bg-subtle', 'bg-hover', ...themes.map(t => t + '-bg')];
function auditContrast(palette, isV2) {
  const checks = [];
  function requireContrast(fg, bgs, min, label = fg) {
    const ratios = bgs.map(bg => ({ bg, value: ratio(fg, bg, palette) }));
    for (const { bg, value } of ratios) {
      assert(value >= min, `--${fg} on --${bg}: ${value.toFixed(4)} < ${min}`);
      checks.push({ fg, bg, value, min });
    }
    const worst = ratios.reduce((a, b) => a.value <= b.value ? a : b);
    console.log(`${label}: min ${worst.value.toFixed(2)}:1 on ${worst.bg} (threshold ${min}:1, ${bgs.length} pair(s))`);
  }

  for (const fg of ['text-heading', 'text-primary', 'text-secondary-tinted', 'link-text']) {
    requireContrast(fg, light, 4.5);
  }
  requireContrast('text-secondary', isV2 ? ['bg-surface', 'bg-page'] : light, 4.5);
  for (const theme of themes) {
    requireContrast(theme + '-text', [theme + '-bg'], 4.5);
  }
  requireContrast('action-text', ['action-bg', 'action-hover', 'action-active'], 4.5, 'primary action text (all states)');
  for (const fg of ['action-bg', 'action-hover', 'action-active', isV2 ? 'control-border' : 'border-control', 'focus-ring']) {
    requireContrast(fg, light, 3);
  }
  for (const state of ['success', 'wait', 'error', 'unknown', 'running']) {
    requireContrast('state-' + state + '-text', ['state-' + state + '-bg'], 4.5);
  }
  if (isV2) {
    for (let i = 1; i <= 6; i++) requireContrast('chart-' + i, light, 4.5);
  } else {
    for (const fg of ['reading-heading', 'reading-body', 'reading-emphasis', 'toc-current']) {
      requireContrast(fg, light, 4.5);
    }
    requireContrast('toc-marker', light, 3);
  }
  requireContrast('graph-neutral', light, 3);

  console.log('Required contrast pair checks:', checks.length, 'PASS');
}
auditContrast(tokens, true);
auditContrast(ldsTokens, false);

const restricted = [
  ...light.filter(bg => bg !== 'bg-page' && bg !== 'bg-surface').map(bg => ['text-secondary', bg, 4.5]),
  ['text-disabled', 'bg-surface', 4.5],
  ['border-default', 'bg-surface', 3],
  ['border-strong', 'bg-surface', 3],
  ...themes.map(t => [t + '-border', t + '-bg', 3]),
];
for (const [fg, bg, min] of restricted) {
  const actual = ratio(fg, bg);
  assert(actual < min, `Re-evaluate documented restriction: ${fg} / ${bg}`);
  console.log(`RESTRICTED ${fg} / ${bg}: ${actual.toFixed(2)}:1 < ${min}:1; not an allowed meaningful contrast pair`);
}
console.log('Documented restricted pairs:', restricted.length, 'PASS (use restrictions, not AA passes)');
console.log('Specification-level check only. Actual browser visual/keyboard/zoom/reflow checks remain required.');
