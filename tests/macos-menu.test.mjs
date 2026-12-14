import test from 'node:test';
import assert from 'node:assert/strict';
import { createMacMenuTemplate, updateMacMenuForDocument } from '../src/macos-menu.mjs';
import { createTranslator } from '../src/i18n-core.mjs';
import app from '../src/locales/app.mjs';
import platform from '../src/locales/platform.mjs';
import feedback from '../src/locales/feedback.mjs';

function menu(t = value => value) {
  const commands = [], template = createMacMenuTemplate({ t, dispatch: command => commands.push(command) });
  const items = template.flatMap(item => item.submenu || []);
  return { template, items, commands, item: command => items.find(item => item.id === 'md-' + command) };
}

test('native actions dispatch one fixed renderer command including save-as and close-tab', () => {
  const f = menu();
  for (const command of ['new', 'new-mindmap', 'open', 'save', 'save-as', 'close-tab', 'undo', 'redo', 'settings', 'check-updates', 'help']) {
    assert.ok(f.item(command), command); f.item(command).click();
  }
  assert.deepEqual(f.commands, ['new', 'new-mindmap', 'open', 'save', 'save-as', 'close-tab', 'undo', 'redo', 'settings', 'check-updates', 'help']);
  assert.equal(f.item('close-tab').role, undefined, 'Cmd+W closes a document tab rather than the native window');
  assert.equal(f.item('close-tab').accelerator, 'Command+W');
  assert.equal(f.item('save-as').accelerator, 'Command+Shift+S');
  assert.equal(f.item('undo').role, undefined, 'shared editor history stays renderer-owned');
});

test('localized menu preserves standard native editing and app lifecycle roles', () => {
  const f = menu(value => 'translated:' + value);
  assert.equal(f.template[0].label, 'MD');
  assert.equal(f.item('settings').label, 'translated:设置');
  assert.equal(f.item('open').label, 'translated:打开');
  for (const role of ['about', 'hide', 'hideOthers', 'unhide', 'quit', 'cut', 'copy', 'paste', 'selectAll', 'minimize', 'zoom']) {
    assert.ok(f.items.some(item => item.role === role), role);
  }
});

test('the Mac menu dispatches Find and Export editable ZIP once each with localized labels', () => {
  const translator = createTranslator({ ...platform, ...feedback });
  translator.setLocale('en');
  const f = menu(translator.t);
  assert.equal(f.items.filter(item => item.accelerator === 'Command+F').length, 1);
  assert.equal(f.item('find').accelerator, 'Command+F');
  assert.equal(f.item('find').label, 'Find…');
  assert.equal(f.item('share-project').label, 'Export editable ZIP…');
  f.item('find').click(); f.item('share-project').click();
  assert.deepEqual(f.commands, ['find', 'share-project']);
});

test('File and View menus dispatch localized document actions without taking F2 from map nodes', () => {
  const translator = createTranslator({ ...app, ...platform, ...feedback });
  translator.setLocale('en');
  const f = menu(translator.t);
  const groups = {
    File: ['rename', 'skill-template', 'outline-to-mindmap'],
    View: ['mode', 'view-render', 'view-source', 'view-compare', 'zoom-in', 'zoom-out', 'zoom-reset'],
  };
  for (const [label, actions] of Object.entries(groups)) {
    const group = f.template.find(section => section.label === label);
    for (const name of actions) {
      const item = f.item(name);
      assert.ok(item && group?.submenu.includes(item), name);
      assert.doesNotMatch(item.label, /\p{Script=Han}/u);
      item.click();
    }
  }
  assert.deepEqual(f.commands, Object.values(groups).flat());
  const accelerators = f.items.map(item => item.accelerator).filter(Boolean);
  assert.equal(new Set(accelerators).size, accelerators.length);
  assert.equal(accelerators.includes('F2'), false);
  assert.equal(f.item('mode').accelerator, 'Command+Shift+E');
  assert.equal(f.item('zoom-in').accelerator, 'Command+=');
  assert.equal(f.item('zoom-out').accelerator, 'Command+-');
  assert.equal(f.item('zoom-reset').accelerator, 'Command+0');
});

test('switching to maps disables Markdown-only menu items and returning re-enables them', () => {
  const f = menu(), nativeMenu = { getMenuItemById: id => f.items.find(item => item.id === id) };
  for (const type of ['markdown', 'mindmap', 'markdown']) {
    updateMacMenuForDocument(nativeMenu, type);
    for (const name of ['view-render', 'view-source', 'view-compare', 'outline-to-mindmap']) {
      assert.equal(f.item(name).enabled, type === 'markdown', name);
    }
    for (const name of ['mode', 'rename', 'skill-template', 'find', 'zoom-in', 'zoom-out', 'zoom-reset']) {
      assert.notEqual(f.item(name).enabled, false, name);
    }
  }
});
