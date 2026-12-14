import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createSourceEditor, fromSourceText, toSourceText } from '../src/source.mjs';

const dom = new JSDOM('<!doctype html><body></body>');
for (const name of ['document', 'getComputedStyle']) {
  Object.defineProperty(globalThis, name, {
    value: name === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : dom.window[name],
    configurable: true,
  });
}

function setup(t, text, onInput = () => {}) {
  const source = createSourceEditor(onInput);
  document.body.append(source.host);
  source.input.style.lineHeight = '24px';
  source.input.readOnly = false;
  source.setText(text);
  t.after(() => { source.destroy(); source.host.remove(); });
  return source;
}

function type(source, text) {
  source.input.dispatchEvent(new dom.window.InputEvent('beforeinput', { inputType: 'insertText', data: text }));
  source.input.setRangeText(text, source.input.selectionStart, source.input.selectionEnd, 'end');
  source.input.dispatchEvent(new dom.window.InputEvent('input', { inputType: 'insertText', data: text }));
}

test('saving relocates image destinations and cursor offsets through both source history stacks', t => {
  const original = '---\nlabel: "![x](a.png)"\n---\n\n![x](a.png) + `![x](a.png)`';
  const saved = original.replace('\n\n![x](a.png)', '\n\n![x](../a.png)');
  const source = setup(t, original);
  source.input.setSelectionRange(original.length, original.length);
  type(source, 'A'); source.replaceSelection('B'); source.undo();
  source.rewriteSavedImages(new Map([['a.png', '../a.png']]));
  assert.equal(source.getText(), saved + 'A');
  assert.equal(source.input.selectionStart, saved.length + 1);
  assert.equal(source.redo(), true); assert.equal(source.getText(), saved + 'AB');
  source.undo(); source.undo();
  assert.equal(source.getText(), saved);
  assert.equal(source.input.selectionStart, saved.length);
});

test('Save As rebases images present only in undo and redo while leaving the saved buffer alone', t => {
  const heading = '# Note\n\n';
  const original = heading + '![deleted](pic.png)';
  const source = setup(t, original);
  source.input.setSelectionRange(heading.length, original.length);
  source.replaceSelection('');
  source.replaceSelection('![future](../future%20photo.png)');
  source.undo();

  source.rewriteSavedImages(new Map(), '..');
  assert.equal(source.getText(), heading);
  assert.equal(source.undo(), true);
  assert.equal(source.getText(), heading + '![deleted](../pic.png)');
  assert.equal(source.input.selectionStart, heading.length);
  assert.equal(source.input.selectionEnd, source.getText().length);
  assert.equal(source.redo(), true);
  assert.equal(source.getText(), heading);
  assert.equal(source.redo(), true);
  assert.equal(source.getText(), heading + '![future](../../future%20photo.png)');
});

test('Save As rebases only local Markdown destinations from old snapshots without double encoding', t => {
  const header = '---\nlabel: "![x](pic.png)"\n---\n\n';
  const examples = '\n\n`![code](pic.png)` ![remote](https://example.org/a.png) ![invalid](bad%ZZ.png) ![root](/foo.png)';
  const source = setup(t, header + '![x](<pic (1).png>) ![other](../foo.png) ![live](a.png)' + examples);
  source.setText('![live](a.png)', { record: true });
  source.rewriteSavedImages(new Map([['a.png', '../my%20notes/a.png']]), '../my notes');
  assert.equal(source.getText(), '![live](../my%20notes/a.png)');
  source.undo();
  assert.equal(source.getText(), header + '![x](<../my%20notes/pic%20%281%29.png>) ![other](../foo.png) ![live](../my%20notes/a.png)' + examples);
});

test('Save As keeps the source drive when only a history snapshot references an image', t => {
  const source = setup(t, '![x](assets/pic.png)');
  source.setText('', { record: true });
  source.rewriteSavedImages(new Map(), 'D:/my notes');
  source.undo();
  assert.equal(source.getText(), '![x](D%3A/my%20notes/assets/pic.png)');
});

test('source replacement keeps context and scroll while refreshing once before notifying the document', t => {
  const changes = [];
  const source = setup(t, 'one SELECT tail', context => changes.push({
    context, text: source.getText(), position: source.host.querySelector('.source-position').textContent,
    gutter: source.host.querySelector('.source-gutter').textContent,
  }));
  const context = { lossy: true };
  source.setText('one SELECT tail', { context });
  source.input.setSelectionRange(4, 10);
  source.input.scrollTop = 96;
  source.input.scrollLeft = 37;

  source.replaceSelection('![x](a.png)\nline');

  assert.equal(source.getText(), 'one ![x](a.png)\nline tail');
  assert.equal(source.input.selectionStart, 20);
  assert.equal(source.input.selectionEnd, 20);
  assert.equal(source.input.scrollTop, 96);
  assert.equal(source.input.scrollLeft, 37);
  assert.deepEqual(changes, [{ context, text: 'one ![x](a.png)\nline tail', position: '2 行 · 5 列', gutter: '1\n2' }]);
  assert.equal(source.undo(), true);
  assert.equal(source.getText(), 'one SELECT tail');
  assert.equal(source.input.selectionStart, 4);
  assert.equal(source.input.selectionEnd, 10);
  assert.equal(source.input.scrollTop, 96);
  assert.equal(source.input.scrollLeft, 37);
  assert.equal(changes[1].context, context);
  assert.equal(source.redo(), true);
  assert.equal(source.getText(), 'one ![x](a.png)\nline tail');
  assert.equal(source.input.selectionStart, 20);
  assert.equal(source.input.selectionEnd, 20);
});

test('captured ranges replace their original selection even while the source is temporarily read-only', t => {
  const source = setup(t, 'before target after');
  source.input.setSelectionRange(7, 13);
  const captured = { start: source.input.selectionStart, end: source.input.selectionEnd };
  source.input.setSelectionRange(0, 0);
  source.input.readOnly = true;

  source.replaceSelection('![photo](assets/photo.png)', captured);

  assert.equal(source.getText(), 'before ![photo](assets/photo.png) after');
  assert.equal(source.input.selectionStart, 33);
  assert.equal(source.input.selectionEnd, 33);
  assert.equal(source.input.readOnly, true);
});

test('source image insertion is a single undo step separate from typing on both sides', t => {
  const source = setup(t, 'base');
  source.input.setSelectionRange(4, 4);
  type(source, 'A');
  type(source, 'B');
  source.replaceSelection('![x](a.png)');
  type(source, 'C');
  type(source, 'D');
  assert.equal(source.getText(), 'baseAB![x](a.png)CD');

  for (const expected of ['baseAB![x](a.png)', 'baseAB', 'base']) {
    assert.equal(source.undo(), true);
    assert.equal(source.getText(), expected);
  }
  assert.equal(source.undo(), false);
  for (const expected of ['baseAB', 'baseAB![x](a.png)', 'baseAB![x](a.png)CD']) {
    assert.equal(source.redo(), true);
    assert.equal(source.getText(), expected);
  }
  assert.equal(source.redo(), false);
});

test('source insertion separates adjacent visual history and clears the abandoned redo branch', t => {
  const source = setup(t, 'base');
  source.setText('base visual', { record: true });
  source.input.setSelectionRange(11, 11);
  source.replaceSelection('![x](a.png)');
  source.setText('base visual![x](a.png) next', { record: true });

  for (const expected of ['base visual![x](a.png)', 'base visual', 'base']) {
    assert.equal(source.undo(), true);
    assert.equal(source.getText(), expected);
  }
  assert.equal(source.redo(), true);
  assert.equal(source.getText(), 'base visual');
  source.replaceSelection(' replacement', { start: 4, end: 11 });
  assert.equal(source.getText(), 'base replacement');
  assert.equal(source.redo(), false);
});

test('source insertion retains the document BOM and CRLF convention when the edited text is serialized', t => {
  const original = '\ufeffbefore\r\nafter\r\n';
  const source = setup(t, toSourceText(original));

  source.replaceSelection('![x](a.png)\n', { start: 7, end: 7 });

  assert.equal(fromSourceText(source.getText(), original), '\ufeffbefore\r\n![x](a.png)\r\nafter\r\n');
  assert.equal(source.undo(), true);
  assert.equal(fromSourceText(source.getText(), original), original);
});
