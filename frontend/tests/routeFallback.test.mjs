import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';

function harness(pathname, mode) {
  let visible = false;
  let effect;
  let callback;
  let delay;
  let cleared;
  const loader = () => null;
  const modules = {
    react: {
      useState: () => [visible, value => { visible = value; }],
      useEffect: fn => { effect = fn; },
    },
    'react-router-dom': { useLocation: () => ({ pathname }) },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }) },
    './HellomLoading': { default: loader },
  };
  const source = readFileSync(new URL('../src/components/RouteFallback.tsx', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const sandbox = {
    exports: {},
    require: name => modules[name],
    window: {
      setTimeout(fn, ms) { callback = fn; delay = ms; return 42; },
      clearTimeout(id) { cleared = id; },
    },
  };
  vm.runInNewContext(code, sandbox);
  const render = () => sandbox.exports.default({ mode });
  return {
    render,
    start: () => effect(),
    finishDelay: () => callback(),
    getDelay: () => delay,
    getCleared: () => cleared,
    loader,
  };
}

test('fast route loading stays invisible and cancels its pending timer', () => {
  const h = harness('/tentang', 'inline');
  assert.equal(h.render(), null);
  const cleanup = h.start();
  assert.equal(h.getDelay(), 500);
  assert.equal(h.render(), null);
  cleanup();
  assert.equal(h.getCleared(), 42);
});

test('slow routes display the correct loading indicator', () => {
  for (const [path, mode, label] of [
    ['/pos/orders', 'page', 'Memuat POS...'],
    ['/tentang', 'inline', 'Menyiapkan halaman...'],
    ['/posisi', 'page', 'Menyiapkan halaman...'],
  ]) {
    const h = harness(path, mode);
    h.render();
    h.start();
    h.finishDelay();
    const result = h.render();
    assert.equal(result.type, h.loader);
    assert.equal(result.props.mode, mode);
    assert.equal(result.props.label, label);
  }
});
