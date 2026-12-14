import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { closeHistory } from '@tiptap/pm/history';
const dom = new JSDOM('<!doctype html><body><main></main></body>', { url: 'https://moye.local' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'DOMParser', 'MutationObserver', 'KeyboardEvent', 'getComputedStyle']) {
  Object.defineProperty(globalThis, name, { value: name === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : dom.window[name], configurable: true });
}
const editorTools = await import('../src/editor.js');
const { createEditor } = editorTools;
test('an image heading and plain heading with the same label retain distinct outline destinations', async () => {
  const { markdownToMindmap, findRenderedHeading } = await import('../src/mindmap-outline.mjs');
  const text = '# Parent\n\n## ![Alpha](a.png)\n\n## Alpha';
  const editor = createEditor(document.createElement('div'), text, { imageURL: src => src });
  try {
    const root = editor.view.dom, [first, second] = root.querySelectorAll('h2');
    assert.ok(first.querySelector('.image-error'));
    const map = markdownToMindmap(text, { file: 'C:/notes/book.md' });
    for (const extraHeading of [false, true]) {
      if (extraHeading) root.append(document.createElement('h3'));
      assert.equal(findRenderedHeading(root, map.nodes[1].headingPath, text) === first, true, 'first occurrence is the image heading');
      assert.equal(findRenderedHeading(root, map.nodes[2].headingPath, text) === second, true, 'second occurrence is the plain heading');
    }
  } finally { editor.destroy(); }
});
const { imageMarkdown } = await import('../src/image-transfer.mjs');
const fixture = '# 我的文档\n\n这是 **粗体** 和 *斜体*，~~删除线~~，以及 [网页](https://example.com)。\n\n- 项目\n  - 子项目\n\n1. 第一项\n2. 第二项\n\n- [x] 完成\n- [ ] 未完成\n\n> 引用文字\n\n| 名称 | 数量 |\n| --- | --- |\n| 中文 | 2 |\n\n![图片](assets/photo.png)\n\n```js\nconst answer = 42;\n```\n\n第一行  \n第二行\n';

test('repeated source image insertion creates valid independent image blocks', () => {
  let text = 'Before\n\n';
  for (const src of ['one.png', 'two.png']) {
    text += imageMarkdown([{ src, alt: '' }], { before: text, after: '' }) + '\n';
  }
  const editor = createEditor(document.createElement('div'), text);
  try {
    assert.doesNotThrow(() => editor.state.doc.check(), 'block images must not become invalid children of a paragraph');
    assert.deepEqual(editor.getJSON().content.map(node => node.type), ['paragraph', 'image', 'image']);
    assert.equal(editor.getJSON().content[0].content[0].text, 'Before');
    assert.deepEqual(editor.getJSON().content.filter(node => node.type === 'image').map(node => node.attrs.src), ['one.png', 'two.png']);
  } finally { editor.destroy(); }
});

test('source image insertion within prose retains both text sides around a valid image block', () => {
  const before = 'Left side', after = 'right side';
  const text = before + imageMarkdown([{ src: 'middle.png', alt: 'Middle' }], { before, after }) + after;
  const editor = createEditor(document.createElement('div'), text);
  try {
    assert.doesNotThrow(() => editor.state.doc.check());
    const nodes = editor.getJSON().content;
    assert.deepEqual(nodes.map(node => node.type), ['paragraph', 'image', 'paragraph']);
    assert.equal(nodes[0].content[0].text, before);
    assert.equal(nodes[1].attrs.src, 'middle.png');
    assert.equal(nodes[2].content[0].text, after);
  } finally { editor.destroy(); }
});

test('image paste and drop handlers can claim file transfers without replacing ordinary paste behavior', () => {
  const host = document.createElement('div'); document.body.append(host);
  const editor = createEditor(host, 'Before', {
    handlePaste(view, event) {
      if (!event.clipboardData.files.length) return false;
      view.dispatch(view.state.tr.replaceSelectionWith(view.state.schema.nodes.image.create({ src: 'pasted.png' })));
      return true;
    },
    handleDrop(view, event) {
      if (!event.dataTransfer.files.length) return false;
      view.dispatch(view.state.tr.replaceSelectionWith(view.state.schema.nodes.image.create({ src: 'dropped.png' })));
      return true;
    },
  });
  try {
    const claimed = editor.view.someProp('handlePaste', handler => handler(editor.view, { clipboardData: { files: [{}], getData: () => '' } }));
    assert.equal(claimed, true);
    assert.match(editor.getMarkdown(), /pasted\.png/);
    const ignored = editor.view.someProp('handlePaste', handler => handler(editor.view, { clipboardData: { files: [], getData: () => '' } }));
    assert.ok(!ignored, 'ordinary paste remains available to the existing editor');
    const dropped = editor.view.someProp('handleDrop', handler => handler(editor.view, { dataTransfer: { files: [{}] } }));
    assert.equal(dropped, true);
    assert.match(editor.getMarkdown(), /dropped\.png/);
  } finally { editor.destroy(); host.remove(); }
});

test('a delayed multi-image insertion restores its captured range and has one isolated undo step', () => {
  const editor = createEditor(document.createElement('div'), 'LEFT target RIGHT');
  try {
    editor.commands.setTextSelection(1); editor.commands.insertContent('x');
    const beforeImages = editor.getMarkdown();
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editorTools.insertEditorImages(editor, { from: 7, to: 13 }, [{ src: 'one.png', alt: 'one' }, { src: 'two.png', alt: 'two' }]);
    const withImages = editor.getMarkdown();
    assert.doesNotMatch(withImages, /target/); assert.match(withImages, /^xLEFT/);
    assert.ok(withImages.indexOf('one.png') < withImages.indexOf('two.png'));
    assert.ok(withImages.indexOf('two.png') < withImages.indexOf('RIGHT'));
    editor.commands.setTextSelection(editor.state.doc.content.size - 1); editor.commands.insertContent('!');
    assert.equal(editor.commands.undo(), true); assert.equal(editor.getMarkdown(), withImages, 'following text is a separate step');
    assert.equal(editor.commands.undo(), true); assert.equal(editor.getMarkdown(), beforeImages, 'all imported images undo together');
    assert.equal(editor.commands.undo(), true); assert.equal(editor.getMarkdown(), 'LEFT target RIGHT', 'preceding text remains independently undoable');
    editor.commands.redo(); editor.commands.redo(); assert.equal(editor.getMarkdown(), withImages);
  } finally { editor.destroy(); }
});

test('image insertion into a code block leaves its source and history intact', () => {
  const editor = createEditor(document.createElement('div'), '```js\nconst answer = 42;\n```');
  try {
    const before = editor.getMarkdown();
    assert.throws(() => editorTools.insertEditorImages(editor, { from: 2, to: 2 }, [{ src: 'one.png', alt: '' }]), /代码块/);
    assert.equal(editor.getMarkdown(), before); assert.equal(editor.commands.undo(), false);
  } finally { editor.destroy(); }
});
test('visual editor renders formats and roundtrip retains meaningful Markdown content', () => {
  const element = document.createElement('div'); document.body.append(element);
  const editor = createEditor(element, fixture);
  try {
    const html = editor.getHTML();
    assert.match(html, /<h1>我的文档<\/h1>/);
    assert.match(html, /<strong>粗体<\/strong>/);
    assert.match(html, /<table/);
    assert.match(html, /data-type="taskList"/);
    assert.match(html, /src="assets\/photo.png"/);
    assert.match(html, /<br/);
    const output = editor.getMarkdown();
    assert.match(output, /# 我的文档/);
    assert.match(output, /\*\*粗体\*\*/);
    assert.match(output, /\[x\] 完成/);
    assert.match(output, /\| 中文\s*\| 2\s*\|/);
    assert.match(output, /assets\/photo\.png/);
    assert.match(output, /```js\nconst answer = 42;/);
    const restored = createEditor(document.createElement('div'), output);
    try { assert.equal(restored.getText(), editor.getText()); } finally { restored.destroy(); }
  } finally { editor.destroy(); element.remove(); }
});
test('Save As relocates a deleted image on undo without relocating a new same-name image', t => {
  const editor = createEditor(document.createElement('div'), '# Source\n\n![x](pic.png)\n\n![y](../pic.png)');
  t.after(() => editor.destroy());
  const pos = editor.state.doc.firstChild.nodeSize;
  editor.commands.deleteRange({ from: pos, to: pos + 1 });
  const replacements = new Map([['../pic.png', '../../pic.png']]);
  editorTools.rewriteEditorImageHistory(editor, replacements, '..');
  const saved = closeHistory(editor.state.tr).setNodeAttribute(pos, 'src', '../../pic.png');
  editor.view.dispatch(saved.setMeta('addToHistory', false).setMeta('preventUpdate', true));
  const sources = () => editor.getJSON().content.filter(node => node.type === 'image').map(node => node.attrs.src);
  for (let round = 0; round < 2; round++) {
    assert.equal(editor.commands.undo(), true);
    assert.deepEqual(sources(), ['../pic.png', '../../pic.png']);
    assert.equal(editor.commands.redo(), true);
    assert.deepEqual(sources(), ['../../pic.png']);
  }
  editorTools.insertEditorImages(editor, { from: pos, to: pos }, [{ src: 'pic.png', alt: 'new' }]);
  editor.commands.undo();
  editor.commands.redo();
  assert.deepEqual(sources(), ['pic.png', '../../pic.png']);
});

test('an inline image in redo follows consecutive Save As moves without adding history events', t => {
  const editor = createEditor(document.createElement('div'), 'Before after');
  t.after(() => editor.destroy());
  editor.commands.insertContentAt(8, { type: 'inlineImage', attrs: { src: 'pic.png', alt: 'x' } });
  editor.commands.undo();
  editorTools.rewriteEditorImageHistory(editor, new Map(), '..');
  editorTools.rewriteEditorImageHistory(editor, new Map(), '..');
  assert.equal(editor.commands.undo(), false);
  assert.equal(editor.commands.redo(), true);
  assert.equal(editor.getMarkdown(), 'Before ![x](../../pic.png)after');
  assert.equal(editor.commands.undo(), true);
  assert.equal(editor.getMarkdown(), 'Before after');
  assert.equal(editor.commands.redo(), true);
  assert.equal(editor.getMarkdown(), 'Before ![x](../../pic.png)after');
});

test('editing another paragraph keeps literal block markers as prose after reopening', t => {
  const source = [
    'Intro', '\\# 不是标题', '1\\. 有编号', '2\\) 不是列表', '\\- 文本', '\\+ 文本', '\\---',
    'first\n\\## second', 'third  \n\\- fourth', 'fifth\n\\===',
    'A\\. text', 'XIII\\) text', '# Heading', '1. Item', '- Bullet', 'End',
  ].join('\n\n');
  const editor = createEditor(document.createElement('div'), source);
  t.after(() => editor.destroy());
  editor.commands.insertContentAt(2, '!');
  const reopened = createEditor(document.createElement('div'), editor.getMarkdown());
  t.after(() => reopened.destroy());
  const blocks = reopened.getJSON().content;
  assert.deepEqual(blocks.map(block => block.type), [
    ...Array(12).fill('paragraph'), 'heading', 'orderedList', 'bulletList', 'paragraph',
  ]);
  assert.deepEqual(blocks.slice(1, 8).map(block => block.content[0].text), [
    '# 不是标题', '1. 有编号', '2) 不是列表', '- 文本', '+ 文本', '---', 'first\n## second',
  ]);
  assert.deepEqual(blocks[8].content, [{ type: 'text', text: 'third' }, { type: 'hardBreak' }, { type: 'text', text: '- fourth' }]);
  assert.equal(blocks[9].content[0].text, 'fifth\n===');
  assert.deepEqual(blocks.slice(10, 12).map(block => block.content[0].text), ['A. text', 'XIII) text']);
});

test('editing another paragraph preserves link destinations with spaces and quoted titles', t => {
  const source = 'Intro\n\n[笔记](<file with space.md> "笔记") and [Guide](<docs (2026).md> \'say "hi"\')';
  const editor = createEditor(document.createElement('div'), source);
  t.after(() => editor.destroy());
  editor.commands.insertContentAt(2, '!');
  const reopened = createEditor(document.createElement('div'), editor.getMarkdown());
  t.after(() => reopened.destroy());
  const links = reopened.getJSON().content[1].content.filter(node => node.marks?.[0].type === 'link');
  assert.deepEqual(links.map(({ text, marks: [{ attrs }] }) => [text, attrs.href, attrs.title]), [
    ['笔记', 'file with space.md', '笔记'], ['Guide', 'docs (2026).md', 'say "hi"'],
  ]);
});

test('editing another paragraph preserves clickable Markdown images when reopened', () => {
  const source = 'Intro\n\n[![Build](badge.png "Badge")](https://example.test/status "Status")\n\n' +
    'Visit [the ![icon](small.png) guide](docs/guide.md) today.';
  const host = document.createElement('div');
  const editor = createEditor(host, source, { imageURL: src => '/assets/' + src });
  try {
    editor.state.doc.check();
    assert.equal(host.querySelector('a[href="https://example.test/status"] img').getAttribute('alt'), 'Build');
    editor.commands.insertContentAt(2, '!');
    const saved = editor.getMarkdown();
    assert.ok(saved.includes(source.slice(source.indexOf('['))));
    const reopened = createEditor(document.createElement('div'), saved);
    try {
      reopened.state.doc.check();
      assert.equal(reopened.getMarkdown(), saved);
      assert.equal(reopened.view.dom.querySelector('a[title="Status"] img').title, 'Badge');
    } finally { reopened.destroy(); }
  } finally { editor.destroy(); }
});

test('editing another paragraph preserves nested code fences and their entire literal content', () => {
  const body = ['```js', 'const answer = 42;', '```', '  `````', '# Still literal'].join('\n');
  const source = ['Intro', '', '~~~~markdown', body, '~~~~', '', 'After'].join('\n');
  const editor = createEditor(document.createElement('div'), source);
  try {
    editor.commands.insertContentAt(2, '!');
    const saved = editor.getMarkdown();
    const reopened = createEditor(document.createElement('div'), saved);
    try {
      const blocks = reopened.getJSON().content;
      assert.deepEqual(blocks.map(node => node.type), ['paragraph', 'codeBlock', 'paragraph']);
      assert.equal(blocks[1].attrs.language, 'markdown');
      assert.equal(blocks[1].content[0].text, body);
      assert.equal(blocks[2].content[0].text, 'After');
    } finally { reopened.destroy(); }
  } finally { editor.destroy(); }
});

test('the link tool creates or retargets inline and standalone image links without nesting', () => {
  for (const source of ['Left ![badge](badge.png) right', '![badge](badge.png)', 'Left [a ![badge](badge.png)](https://old.test "Original") right']) {
    const editor = createEditor(document.createElement('div'), source);
    try {
      let imagePos;
      editor.state.doc.descendants((node, pos) => { if (['image', 'inlineImage'].includes(node.type.name)) imagePos = pos; });
      editor.commands.setNodeSelection(imagePos);
      const target = editorTools.editorLinkTarget(editor);
      assert.equal(target.href, source.includes('old.test') ? 'https://old.test' : '');
      assert.equal(editorTools.applyEditorLink(editor, target, 'https://new.test', ''), true);
      editor.state.doc.check();
      const saved = editor.getMarkdown();
      assert.doesNotMatch(saved, /old\.test/);
      const reopened = createEditor(document.createElement('div'), saved);
      try {
        const anchors = reopened.view.dom.querySelectorAll('a');
        assert.equal(anchors.length, 1);
        assert.equal(anchors[0].getAttribute('href'), 'https://new.test');
        assert.equal(anchors[0].querySelector('img').getAttribute('src'), 'badge.png');
        if (source.includes('old.test')) assert.equal(anchors[0].getAttribute('title'), 'Original');
      } finally { reopened.destroy(); }
    } finally { editor.destroy(); }
  }
});

test('the link tool keeps selected text and updates the existing text link at a caret', () => {
  const editor = createEditor(document.createElement('div'), 'words');
  try {
    editor.commands.setTextSelection({ from: 1, to: 6 });
    editorTools.applyEditorLink(editor, editorTools.editorLinkTarget(editor), 'https://old.test', '');
    editor.commands.setTextSelection(3);
    const target = editorTools.editorLinkTarget(editor);
    assert.equal(target.href, 'https://old.test');
    editorTools.applyEditorLink(editor, target, 'https://new.test', '');
    assert.equal(editor.getMarkdown(), '[words](https://new.test)');
    editor.commands.setContent('blank', { contentType: 'markdown' });
    editor.commands.setTextSelection(1);
    editorTools.applyEditorLink(editor, editorTools.editorLinkTarget(editor), 'https://insert.test', 'new');
    assert.equal(editor.getMarkdown(), '[new](https://insert.test)blank');
  } finally { editor.destroy(); }
});

test('linking mixed text and images across paragraphs replaces previous targets and undoes in one step', () => {
  const source = 'Before\n\nStart [badge ![One](one.png)](https://old.test) and ![Two](two.png).\n\nAfter';
  const editor = createEditor(document.createElement('div'), source);
  try {
    editor.commands.selectAll();
    const original = editor.getMarkdown();
    assert.equal(editor.commands.setLink({ href: 'https://new.test' }), true);
    editor.state.doc.check();
    const saved = editor.getMarkdown();
    assert.doesNotMatch(saved, /old\.test/);
    const reopened = createEditor(document.createElement('div'), saved);
    try {
      const anchors = [...reopened.view.dom.querySelectorAll('a')];
      assert.equal(anchors.length, 3);
      assert.ok(anchors.every(anchor => anchor.getAttribute('href') === 'https://new.test'));
      assert.equal(anchors[1].querySelectorAll('img').length, 2);
      assert.equal(anchors[1].querySelectorAll('a').length, 0);
    } finally { reopened.destroy(); }
    assert.equal(editor.commands.undo(), true);
    assert.equal(editor.getMarkdown(), original);
  } finally { editor.destroy(); }
});
test('format buttons change rich text and serialize normal Markdown', () => {
  const editor = createEditor(document.createElement('div'), '直接编辑');
  try {
    editor.commands.selectAll(); editor.commands.toggleBold();
    assert.equal(editor.getMarkdown(), '**直接编辑**');
    editor.commands.toggleBold(); editor.commands.setHeading({ level: 2 });
    assert.equal(editor.getMarkdown().trimEnd(), '## 直接编辑');
  } finally { editor.destroy(); }
});
test('image serialization survives spaces, parentheses and brackets in paths and alt text', () => {
  const editor = createEditor(document.createElement('div'), '');
  try {
    editor.commands.setImage({ src: '我的 笔记.assets/图片(1).png', alt: '示例[一]' });
    const output = editor.getMarkdown();
    const restored = createEditor(document.createElement('div'), output);
    try {
      assert.match(restored.getHTML(), /<img/);
      assert.match(restored.getHTML(), /alt="示例\[一\]"/);
      assert.match(restored.getHTML(), /%20/);
    } finally { restored.destroy(); }
  } finally { editor.destroy(); }
});

test('code blocks highlight explicit languages and update colors as code changes without altering Markdown', () => {
  const markdown = '```js\nconst answer = 42;\n```\n\n```python\ndef hello():\n    return "你好"\n```';
  const element = document.createElement('div'); document.body.append(element);
  const editor = createEditor(element, markdown);
  try {
    assert.equal(element.querySelector('code.language-js .hljs-keyword')?.textContent, 'const');
    assert.equal(element.querySelector('code.language-python .hljs-keyword')?.textContent, 'def');
    assert.equal(element.querySelector('code.language-python .hljs-string')?.textContent, '"你好"');
    editor.commands.setTextSelection({ from: 1, to: 19 });
    editor.commands.insertContent('const answer = "changed";');
    assert.equal(element.querySelector('code.language-js .hljs-string')?.textContent, '"changed"');
    const output = editor.getMarkdown();
    assert.match(output, /```js\nconst answer = "changed";/);
    assert.match(output, /```python\ndef hello\(\):\n    return "你好"/);
    assert.doesNotMatch(output, /hljs-|<span/);
  } finally { editor.destroy(); element.remove(); }
});

test('automatic code highlighting retains an untagged block and language changes survive reopening', () => {
  const element = document.createElement('div'); document.body.append(element);
  const editor = createEditor(element, '```\ndef greet(name):\n    return "Hello " + name\n```');
  try {
    assert.ok(element.querySelector('pre .hljs-keyword'), 'untagged code should be highlighted automatically');
    assert.match(editor.getMarkdown(), /^```\n/);
    editor.commands.setTextSelection(1);
    editor.commands.updateAttributes('codeBlock', { language: 'python' });
    assert.match(editor.getMarkdown(), /^```python\n/);
    const restored = createEditor(document.createElement('div'), editor.getMarkdown());
    try {
      assert.equal(restored.state.doc.firstChild.attrs.language, 'python');
      assert.equal(restored.getText(), editor.getText());
    } finally { restored.destroy(); }
    editor.commands.updateAttributes('codeBlock', { language: 'plaintext' });
    assert.equal(element.querySelectorAll('pre .hljs-keyword').length, 0);
  } finally { editor.destroy(); element.remove(); }
});

test('Tab and Shift-Tab on a selection spanning code and prose do not remove document formatting', () => {
  const editor = createEditor(document.createElement('div'), '```js\nconst answer = 42;\n```\n\n# Heading\n\n**Important** text');
  try {
    const before = editor.getMarkdown();
    editor.commands.setTextSelection({ from: 1, to: editor.state.doc.content.size - 1 });
    for (const key of ['Tab', 'Shift-Tab']) {
      editor.commands.keyboardShortcut(key);
      assert.equal(editor.getMarkdown(), before, key);
    }
  } finally { editor.destroy(); }
});

test('background editor state can recover and serialize before mounting, then release its view without losing selection or undo', () => {
  const host = document.createElement('div'); document.body.append(host);
  const editor = createEditor(null, '# Original\n\nBefore recovery');
  try {
    assert.equal(host.childElementCount, 0);
    editor.commands.setContent('# Recovered\n\nSaved draft\n\n```js\nconst answer = 42;\n```', { contentType: 'markdown', emitUpdate: false });
    assert.match(editor.getMarkdown(), /# Recovered\n\nSaved draft/);
    editor.mount(host);
    assert.equal(host.querySelector('h1').textContent, 'Recovered');
    assert.equal(host.querySelector('.hljs-keyword').textContent, 'const');
    editor.commands.setTextSelection(15); editor.commands.insertContent('UNSAVED');
    const modified = editor.getMarkdown(), selection = editor.state.selection.from;
    editor.unmount();
    assert.equal(host.childElementCount, 0);
    assert.equal(editor.getMarkdown(), modified);
    editor.mount(host);
    assert.equal(editor.state.selection.from, selection);
    assert.equal(editor.commands.undo(), true);
    assert.doesNotMatch(editor.getMarkdown(), /UNSAVED/);
    assert.equal(editor.commands.redo(), true);
    assert.equal(editor.getMarkdown(), modified);
  } finally { editor.destroy(); host.remove(); }
});
