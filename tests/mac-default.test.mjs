import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { t, setLocale } from '../src/i18n.mjs';
import { createPlatformUI } from '../src/platform-ui.mjs';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const resourcesPath = '/Applications/MD 中文.app/Contents/Resources';
const load = () => import('../src/mac-default.mjs');
const fixture = (extra = {}) => ({
  platform: 'darwin', isPackaged: true, resourcesPath,
  confirm: async () => true, execute: async () => ({ stdout: 'confirmed\n' }),
  ...extra,
});

test('Mac settings offer separate Markdown and map choices and retain Finder guidance', () => {
  const { document } = new JSDOM(html).window;
  const panel = document.querySelector('#mac-default-app');
  createPlatformUI({ document, platform: 'darwin' }).refresh();
  assert.equal(panel.hidden, false);
  assert.match(panel.textContent, /Finder/);
  for (const type of ['markdown', 'mindmap']) {
    const button = panel.querySelector('#mac-default-' + type);
    assert.ok(button);
    assert.equal(button.type, 'button');
  }
  assert.match(panel.querySelector('#mac-default-markdown').textContent, /\.md .*\.markdown/);
  assert.match(panel.querySelector('#mac-default-mindmap').textContent, /\.mdmap/);
  createPlatformUI({ document, platform: 'win32' }).refresh();
  assert.equal(panel.hidden, true);
});

test('only a packaged Mac and an explicitly confirmed, known type can invoke the helper', async () => {
  const { createMacDefaultRequest } = await load();
  const prompts = [], calls = [];
  const opts = fixture({
    confirm: async label => { prompts.push(label); return false; },
    execute: async (...args) => { calls.push(args); return { stdout: 'confirmed\n' }; },
  });
  const request = createMacDefaultRequest(opts);
  for (const kind of ['__proto__', 'public.data', '--check', '/tmp/app', null, 1, ['markdown']]) {
    assert.equal((await request(kind)).status, 'unsupported');
  }
  for (const overrides of [{ platform: 'win32' }, { isPackaged: false }, { resourcesPath: '/tmp' }]) {
    assert.equal((await createMacDefaultRequest({ ...opts, ...overrides })('markdown')).status, 'unsupported');
  }
  assert.deepEqual(prompts, []);
  assert.equal((await request('markdown')).status, 'canceled');
  assert.deepEqual(prompts, ['.md / .markdown']);
  assert.deepEqual(calls, []);
  const approved = createMacDefaultRequest({ ...opts, confirm: async label => { prompts.push(label); return true; } });
  assert.equal((await approved('mindmap')).status, 'confirmed');
  assert.equal(prompts.at(-1), '.mdmap');
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], resourcesPath + '/md-default-app');
  assert.deepEqual(calls[0][1], ['--set', 'mindmap']);
  assert.equal(calls[0][2].shell, false);
});

test('pending requests cannot overlap, missing helpers and unverified results never report success', async () => {
  const { createMacDefaultRequest } = await load();
  let release;
  const request = createMacDefaultRequest(fixture({ confirm: () => new Promise(resolve => { release = resolve; }) }));
  const first = request('markdown');
  assert.equal((await request('mindmap')).status, 'busy');
  release(true);
  assert.equal((await first).status, 'confirmed');
  for (const execute of [async () => { throw new Error('ENOENT'); }, async () => ({ stdout: '' }), async () => ({ stdout: 'unknown' })]) {
    assert.equal((await createMacDefaultRequest(fixture({ execute }))('markdown')).status, 'unconfirmed');
  }
});

test('Mac settings do not request a change on load or language switches and localize fallback and confirmation', async () => {
  const { createMacDefaultUI } = await import('../src/mac-default-ui.mjs');
  const dom = new JSDOM(html), { document } = dom.window, $ = id => document.getElementById(id);
  const calls = [], tick = () => new Promise(resolve => setImmediate(resolve));
  const api = { setMacDefaultApp: async type => { calls.push(type); return { status: type === 'markdown' ? 'confirmed' : 'unconfirmed' }; } };
  try {
    const ui = createMacDefaultUI({ document, api, t });
    ui.refreshLanguage();
    $('settings-dialog').setAttribute('open', '');
    assert.deepEqual(calls, []);
    $('mac-default-markdown').click();
    assert.equal($('mac-default-mindmap').disabled, true);
    await tick();
    assert.deepEqual(calls, ['markdown']);
    assert.match($('mac-default-status').textContent, /已.*\.md.*\.markdown/);
    $('mac-default-mindmap').click();
    await tick();
    assert.match($('mac-default-status').textContent, /Finder/);
    setLocale('en'); ui.refreshLanguage();
    assert.match($('mac-default-status').textContent, /\.mdmap.*Finder/);
    ui.setLocked(true);
    $('mac-default-mindmap').click();
    assert.deepEqual(calls, ['markdown', 'mindmap']);
  } finally { setLocale('zh-CN'); dom.window.close(); }
});
