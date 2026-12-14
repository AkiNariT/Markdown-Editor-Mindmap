const { _electron: electron } = require('playwright');
const { mkdtemp, mkdir, writeFile, readFile } = require('node:fs/promises');
const { spawn, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const net = require('node:net');
const path = require('node:path');
const assert = require('node:assert/strict');

const execute = promisify(execFile), running = new Set();
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
async function until(read, predicate, label, timeout = 15000) {
  const deadline = Date.now() + timeout; let latest;
  while (Date.now() < deadline) {
    try { latest = await read(); if (predicate(latest)) return latest; } catch (error) { latest = error.message; }
    await sleep(50);
  }
  throw new Error(label + ': ' + JSON.stringify(latest));
}
async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve)); return port;
}
async function connectInspector(port) {
  const target = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json())[0], value => value?.webSocketDebuggerUrl, 'Finder-launched main inspector');
  const socket = new WebSocket(target.webSocketDebuggerUrl), pending = new Map(); let next = 0;
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data), task = pending.get(message.id); if (!task) return;
    pending.delete(message.id); clearTimeout(task.timer);
    if (message.error || message.result?.exceptionDetails) task.reject(new Error(JSON.stringify(message)));
    else task.resolve(message.result?.result?.value);
  });
  return {
    evaluate(expression) {
      const id = ++next;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(id); reject(new Error('Inspector command timed out')); }, 10000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }));
      });
    },
    close() { socket.close(); },
  };
}

// LaunchServices delivers the document as a real early open-file event. This
// separate instance has its own profile and is closed before Playwright starts.
async function finderColdStart(appPath, directory) {
  const profile = path.join(directory, 'finder-profile'), file = path.join(directory, 'Finder 冷启动.md');
  await writeFile(file, '# Finder cold start\n');
  const port = await freePort();
  const launcher = spawn('/usr/bin/open', ['-n', '-W', '-a', appPath, file, '--args', '--user-data-dir=' + profile, '--inspect=127.0.0.1:' + port], { stdio: 'ignore' });
  const launcherExit = new Promise((resolve, reject) => { launcher.once('error', reject); launcher.once('exit', code => resolve(code)); });
  let inspector, ownedPid;
  try {
    inspector = await connectInspector(port);
    ownedPid = await inspector.evaluate('process.pid');
    const session = await until(async () => JSON.parse(await readFile(path.join(profile, 'session.json'), 'utf8')), value => value.documents?.some(document => document.path === file), 'Finder cold-start document');
    assert.equal(session.documents.filter(document => document.path === file).length, 1);
    const info = await inspector.evaluate('({ platform: process.platform, arch: process.arch })');
    assert.equal(info.platform, 'darwin'); assert.equal(info.arch, process.arch);
    // The main process persists opened files before the renderer installs its
    // close-state responder. Wait for the renderer's completed session handshake
    // and first visible paint before testing an explicit Quit.
    await until(() => inspector.evaluate(`(async () => {
      const window = process.getBuiltinModule('node:module').createRequire(process.execPath)('electron').BrowserWindow.getAllWindows()[0];
      if (!window || window.isDestroyed() || window.webContents.isLoading()) return false;
      return window.webContents.executeJavaScript("performance.getEntriesByName('md-document-ready', 'mark').length > 0");
    })()`), Boolean, 'Finder cold-start renderer ready', 30000);
    await inspector.evaluate("setImmediate(() => process.getBuiltinModule('node:module').createRequire(process.execPath)('electron').app.quit()); true");
    inspector.close(); inspector = null;
    let quitTimer;
    const code = await Promise.race([launcherExit, new Promise((_, reject) => { quitTimer = setTimeout(() => reject(new Error('Finder cold-start app did not quit')), 15000); })]).finally(() => clearTimeout(quitTimer));
    assert.equal(code, 0); ownedPid = null;
    console.log('PASS real Finder cold-start file event, isolated profile, and guarded application quit');
  } finally {
    inspector?.close();
    // Only this test's inspector-verified child PID is eligible for cleanup.
    if (Number.isSafeInteger(ownedPid) && ownedPid > 0) { try { process.kill(ownedPid, 'SIGTERM'); } catch {} }
    if (launcher.exitCode === null) launcher.kill();
    await launcherExit.catch(() => {});
  }
}

async function launch(profile, files) {
  const executablePath = process.env.MOYE_EXE || require('electron');
  const args = [...(process.env.MOYE_EXE ? [] : [path.resolve(__dirname, '..')]), ...files, '--user-data-dir=' + profile];
  const app = await electron.launch({ executablePath, args, timeout: 30000 });
  const item = { app, page: await app.firstWindow(), errors: [], profile, directory: path.dirname(profile) }; running.add(item);
  item.page.setDefaultTimeout(15000); item.page.on('pageerror', error => item.errors.push(error.message));
  await item.page.waitForFunction(() => document.querySelectorAll('[role=tab]').length > 0 && !document.querySelector('#mode').disabled);
  await app.evaluate(({ dialog }) => {
    globalThis.macErrors = []; globalThis.macPrompts = []; globalThis.macMenuDispatches = [];
    dialog.showErrorBox = (_title, message) => globalThis.macErrors.push(message);
    dialog.showMessageBox = async (_window, options) => { globalThis.macPrompts.push(options.message); return { response: 2 }; };
    // Consume exactly one destination per test action. Unexpected or duplicate
    // requests must fail the test without opening a blocking native save panel.
    dialog.showSaveDialog = async () => {
      const filePath = globalThis.macSaveDestination;
      globalThis.macSaveDestination = undefined;
      if (!filePath) globalThis.macErrors.push('Unexpected save dialog');
      return { canceled: !filePath, filePath };
    };
  });
  await item.page.evaluate(() => {
    window.macNativeCommandEvents = [];
    window.moye.onCommand(command => {
      const tab = document.querySelector('[role="tab"][aria-selected="true"]');
      window.macNativeCommandEvents.push({ command, time: performance.now(),
        renameDisabled: document.querySelector('#rename')?.disabled,
        modeDisabled: document.querySelector('#mode')?.disabled,
        activeTabId: tab?.dataset.documentId, activeTabName: tab?.getAttribute('aria-label'),
        documentName: document.querySelector('#document-name')?.textContent,
        dialogs: [...document.querySelectorAll('dialog[open]')].map(node => node.id) });
      if (window.macNativeCommandEvents.length > 100) window.macNativeCommandEvents.shift();
    });
  });
  return item;
}
const ready = item => item.page.evaluate(() => window.moye.ready());
const visible = item => item.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible());
async function command(item, name) {
  // Main-process tab state changes before the renderer's action finally unlocks
  // controls. Native commands are intentionally ignored while it is still busy.
  // Keep naming dialogs eligible so Undo/Redo can exercise ordinary input history.
  await until(() => item.page.evaluate(async () => {
    const backend = await window.moye.ready();
    const tab = document.querySelector('[role="tab"][aria-selected="true"]');
    const mode = document.querySelector('#mode'), rename = document.querySelector('#rename');
    const expectedName = backend.path?.split(/[\\/]/).pop() || backend.suggestedName;
    const documentName = document.querySelector('#document-name')?.textContent;
    return { interactive: Boolean(mode && rename && !mode.disabled && !rename.disabled && tab && !tab.disabled
      && tab.dataset.documentId === backend.id
      && (!expectedName || (tab.getAttribute('aria-label') === expectedName && documentName === expectedName))),
      backendId: backend.id, activeTabId: tab?.dataset.documentId, expectedName, documentName,
      activeTabName: tab?.getAttribute('aria-label'), modeDisabled: mode?.disabled, renameDisabled: rename?.disabled };
  }), value => value.interactive, 'renderer interactive before native ' + name);
  await item.app.evaluate(({ Menu }, name) => {
    const menuItem = Menu.getApplicationMenu().getMenuItemById('md-' + name);
    if (!menuItem) throw new Error('Missing native menu command ' + name);
    globalThis.macMenuDispatches.push({ name, id: menuItem.id, enabled: menuItem.enabled, visible: menuItem.visible });
    if (!menuItem.enabled || !menuItem.visible) throw new Error('Unavailable native menu command ' + name);
    menuItem.click();
  }, name);
}

async function checkMarkdownMenu(item, enabled) {
  const names = ['view-render', 'view-source', 'view-compare', 'outline-to-mindmap'];
  const states = await item.app.evaluate(({ Menu }, names) =>
    names.map(name => Menu.getApplicationMenu().getMenuItemById('md-' + name)?.enabled), names);
  assert.deepEqual(states, names.map(() => enabled), 'Markdown menu state follows the active tab');
}

async function chooseDestination(item, filePath) {
  await item.app.evaluate((_, filePath) => {
    if (globalThis.macSaveDestination) throw new Error('Previous save dialog did not open');
    globalThis.macSaveDestination = filePath;
  }, filePath);
}

// The workflow opts in only for its disposable GitHub-hosted Mac job. Local
// and self-hosted runs use synthetic paste events and never touch the pasteboard.
function canUseHostedClipboard(platform = process.platform, env = process.env) {
  return platform === 'darwin' && env.GITHUB_ACTIONS === 'true' && env.RUNNER_OS === 'macOS' &&
    env.MD_CI_DISPOSABLE_MAC === 'github-hosted' &&
    (!env.RUNNER_ENVIRONMENT || env.RUNNER_ENVIRONMENT === 'github-hosted');
}

async function pasteFixture(item, source, fixture) {
  assert.ok(canUseHostedClipboard(), 'System clipboard requires a disposable GitHub-hosted Mac');
  await source.focus();
  await item.page.waitForFunction(() => document.activeElement.matches('.source-input:not([readonly])'));
  await item.app.evaluate(async ({ BrowserWindow, clipboard, ClipboardItem }, data) => {
    const [window] = BrowserWindow.getAllWindows();
    if (typeof data === 'string') await clipboard.writeText(data);
    else await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(data)], { type: 'image/png' }) })]);
    window.webContents.paste();
  }, fixture);
}

async function checkImageSave(item, nativePaste = false) {
  const { page } = item, originalId = (await ready(item)).id;
  const directory = nativePaste ? path.join(item.directory, 'native-clipboard') : item.directory;
  const first = path.join(directory, '截图 Mac.md'), copy = path.join(directory, 'copy', '副本.md');
  await mkdir(path.dirname(copy), { recursive: true });
  await command(item, 'new');
  await page.locator('.tiptap[contenteditable=true]').waitFor();
  await command(item, 'view-source');
  const source = page.locator('.source-input'), query = page.locator('#find-query');
  await source.waitFor({ state: 'visible' });
  const heading = '# Mac 图片\n\n';
  if (nativePaste) {
    await pasteFixture(item, source, heading);
    await page.waitForFunction(text => document.querySelector('.source-input').value === text, heading);
  } else await source.fill(heading);
  await source.press('Meta+f'); await query.fill('图片');
  await page.waitForFunction(() => document.querySelector('#find-count').textContent === '1 / 1');
  assert.equal(await page.locator('.find-source-line mark').textContent(), '图片');
  await query.press('Escape'); await page.locator('#find-bar').waitFor({ state: 'hidden' });
  assert.equal(await source.inputValue(), heading);

  const png = await item.app.evaluate(({ nativeImage }) => {
    // Opaque black and white stripes survive pasteboard PNG re-encoding.
    const bitmap = Buffer.alloc(8 * 8 * 4, 255);
    for (let offset = 0; offset < bitmap.length; offset += 8) bitmap.fill(0, offset, offset + 3);
    return [...nativeImage.createFromBitmap(bitmap, { width: 8, height: 8 }).toPNG()];
  });
  await source.evaluate(input => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); });
  if (nativePaste) await pasteFixture(item, source, png);
  else await source.evaluate((input, bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], 'paste.png', { type: 'image/png' }));
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, png);
  await until(() => source.inputValue(), text => text.includes('md-draft-image:'), 'paste creates a draft image');
  const save = async (name, file) => {
    await chooseDestination(item, file); await command(item, name);
    await page.waitForFunction(file => document.querySelector('#file-path').textContent === file &&
      document.querySelector('#dirty-dot').hidden && !document.querySelector('#save').disabled, file);
    const saved = await readFile(file, 'utf8');
    assert.equal(await source.inputValue(), saved);
    return saved;
  };
  const saved = await save('save', first);
  assert.match(saved, /^# Mac 图片\n\n!\[[^\]\n]*\]\([^)]+\)$/);
  if (!nativePaste) assert.ok(saved.includes('![paste]'));
  const link = saved.match(/\(([^)]+)\)/)[1], relative = decodeURIComponent(link);
  assert.match(relative, /^截图 Mac\.assets\/[\w-]+\.png$/);
  const asset = path.join(directory, relative);
  if (nativePaste) {
    const matches = await item.app.evaluate(({ nativeImage }, { asset, png }) => {
      const saved = nativeImage.createFromPath(asset), expected = nativeImage.createFromBuffer(Buffer.from(png));
      return !saved.isEmpty() && saved.toBitmap().equals(expected.toBitmap());
    }, { asset, png });
    assert.ok(matches, 'The saved PNG must match the clipboard fixture pixel for pixel');
  } else assert.deepEqual(await readFile(asset), Buffer.from(png));
  assert.equal(await save('save-as', copy), saved.replace(link, '../' + link));
  assert.equal(await readFile(first, 'utf8'), saved, 'Save As keeps the first Markdown intact');
  await command(item, 'view-compare');
  await page.locator('[data-view="compare"][aria-pressed=true]').waitFor();
  await page.waitForFunction(() => document.querySelector('.tiptap img')?.naturalWidth === 8);
  await page.screenshot({ path: path.join(directory, 'image-save-as.png') });
  await command(item, 'view-render');
  await page.locator('[data-view="render"][aria-pressed=true]').waitFor();
  await command(item, 'close-tab');
  await until(() => ready(item), value => value.id === originalId && value.documents.length === 1, 'close saved image document');
  console.log(nativePaste
    ? 'PASS GitHub-hosted macOS system clipboard text and PNG via webContents.paste, saved pixels and cross-directory Save As; arch=' + process.arch
    : 'PASS DOM Command+F, synthetic PNG paste, native view switches, Save and Save As with relative image preview');
}

async function checkMapShare(item, mapFile, note, content) {
  const { page, directory } = item, query = page.locator('#find-query');
  await command(item, 'find'); await query.fill('已改名');
  await page.waitForFunction(() => document.querySelector('#find-count').textContent === '1 / 1' &&
    document.querySelector('[data-node-id="linked"]')?.getAttribute('aria-pressed') === 'true');
  await query.press('Escape'); await page.locator('#find-bar').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#dirty-dot').isVisible(), false);
  const zip = path.join(directory, '分享.zip'), extracted = path.join(directory, 'unpacked');
  await chooseDestination(item, zip); await command(item, 'share-project');
  await until(() => readFile(zip), bytes => bytes.length > 0, 'native export writes a ZIP');
  await page.waitForFunction(() => !document.querySelector('#save').disabled);
  await execute('/usr/bin/ditto', ['-x', '-k', zip, extracted]);
  const map = JSON.parse(await readFile(path.join(extracted, path.basename(mapFile)), 'utf8'));
  const linked = map.nodes.find(node => node.id === 'linked');
  assert.equal(linked.file, 'documents/' + path.basename(note));
  assert.equal(await readFile(path.join(extracted, linked.file), 'utf8'), content);
  console.log('PASS native map Find and exported ZIP containing the linked document');
}

async function captureFailure(item, error) {
  const state = { error: { name: error.name, message: error.message, stack: error.stack },
    profile: item.profile, pageErrors: item.errors };
  try {
    state.renderer = await item.page.evaluate(() => {
      const summarize = node => node && ({ tag: node.tagName, id: node.id, type: node.type,
        disabled: node.disabled, readOnly: node.readOnly, hidden: node.hidden, role: node.getAttribute('role') });
      return { title: document.title, visibility: document.visibilityState, focused: document.hasFocus(),
        readyMarks: performance.getEntriesByName('md-document-ready', 'mark').map(mark => mark.startTime),
        documentName: document.querySelector('#document-name')?.textContent,
        activeElement: summarize(document.activeElement),
        buttons: [...document.querySelectorAll('button[id], #filename')].map(summarize),
        tabs: [...document.querySelectorAll('[role="tab"]')].map(node => ({ id: node.dataset.documentId,
          name: node.getAttribute('aria-label'), selected: node.getAttribute('aria-selected'), disabled: node.disabled })),
        dialogs: [...document.querySelectorAll('dialog')].map(node => ({ id: node.id, open: node.open,
          hidden: node.hidden, display: getComputedStyle(node).display })),
        nativeCommands: window.macNativeCommandEvents || [] };
    });
  } catch (failure) { state.rendererCaptureError = failure.message; }
  try {
    state.main = await item.app.evaluate(({ app, BrowserWindow }) => ({ profile: app.getPath('userData'),
      windows: BrowserWindow.getAllWindows().map(window => ({ visible: window.isVisible(), focused: window.isFocused() })),
      errors: globalThis.macErrors, prompts: globalThis.macPrompts, menuDispatches: globalThis.macMenuDispatches }));
  } catch (failure) { state.mainCaptureError = failure.message; }
  try { await item.page.screenshot({ path: path.join(item.directory, 'failure.png'), timeout: 5000 }); }
  catch (failure) { state.screenshotError = failure.message; }
  await writeFile(path.join(item.directory, 'failure-state.json'), JSON.stringify(state, null, 2) + '\n');
  console.error('Mac smoke failure evidence: ' + item.directory);
}

(async () => {
  assert.equal(process.platform, 'darwin', 'Native macOS smoke must run on a Mac.');
  const base = path.resolve('.desktop-test'); await mkdir(base, { recursive: true });
  const directory = await mkdtemp(path.join(base, 'macos-' + process.arch + '-'));
  const appPath = process.env.MOYE_APP && path.resolve(process.env.MOYE_APP);
  if (appPath) await finderColdStart(appPath, directory);
  else console.log('SKIP real Finder cold start: MOYE_APP is required for packaged-app association testing');

  const original = path.join(directory, '原文 with spaces.md'), later = path.join(directory, 'Finder 后续.md');
  await writeFile(original, '# Original\n'); await writeFile(later, '# Finder later\n');
  const item = await launch(path.join(directory, 'profile'), [original]), page = item.page;
  const info = await page.evaluate(() => ({ platform: window.moye.platform, arch: window.moye.arch }));
  assert.deepEqual(info, { platform: 'darwin', arch: process.arch });
  assert.equal((await page.evaluate(() => window.moye.getAppInfo())).platform, 'darwin');

  await page.keyboard.press('Meta+n');
  await until(() => ready(item), value => value.documents.length === 2, 'DOM Command+N opens one tab');
  await sleep(150); assert.equal((await ready(item)).documents.length, 2, 'DOM Command+N opens exactly one tab');
  await page.keyboard.press('Meta+w');
  await until(() => ready(item), value => value.documents.length === 1 && value.path === original, 'DOM Command+W closes only the new tab');
  assert.equal(await visible(item), true);
  await checkImageSave(item);
  const hostedClipboard = canUseHostedClipboard();
  if (process.env.MD_CI_DISPOSABLE_MAC) assert.ok(hostedClipboard, 'Expected the dedicated GitHub-hosted Mac clipboard test');
  if (hostedClipboard) {
    try { await checkImageSave(item, true); }
    finally { await item.app.evaluate(({ clipboard }) => clipboard.clear()); }
  } else console.log('SKIP system clipboard: reserved for disposable GitHub-hosted macOS jobs');

  await command(item, 'settings'); await page.locator('#settings-dialog').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#default-app').isVisible(), false, 'Windows registration control stays hidden on macOS');
  assert.equal(await page.locator('#default-app-settings').isVisible(), false, 'Windows settings shortcut stays hidden on macOS');
  assert.equal(await page.locator('#mac-default-app').isVisible(), true, 'Mac Finder guidance is visible');
  for (const id of ['mac-default-markdown', 'mac-default-mindmap', 'mac-default-status']) {
    assert.equal(await page.locator('#' + id).count(), 1, 'Mac settings include ' + id);
  }
  assert.match(await page.locator('#mac-default-app').textContent(), /Finder/);
  await page.screenshot({ path: path.join(directory, 'settings-zh.png') });
  await page.locator('#language-select').selectOption('en');
  await until(() => item.app.evaluate(({ Menu }) => Menu.getApplicationMenu().getMenuItemById('md-open').label), value => value === 'Open', 'localized native menu');
  assert.equal(await page.locator('#default-app').isVisible(), false);
  assert.equal(await page.locator('#mac-default-app').isVisible(), true);
  assert.doesNotMatch(await page.locator('#mac-default-app').textContent(), /\p{Script=Han}/u);
  await page.screenshot({ path: path.join(directory, 'settings-en.png') });
  await page.locator('#language-select').selectOption('zh-CN');
  await page.locator('#settings-dialog button.primary').click();

  await checkMarkdownMenu(item, true);
  for (const [name, expected] of [['zoom-in', '110%'], ['zoom-out', '100%'], ['zoom-in', '110%'], ['zoom-reset', '100%']]) {
    await command(item, name);
    await page.waitForFunction(value => document.querySelector('#zoom-reset').textContent === value, expected);
  }
  await command(item, 'view-source');
  await page.locator('.source-input').waitFor({ state: 'visible' });
  await command(item, 'mode');
  const input = page.locator('.source-input'); await input.fill('# Command saved\n');
  await input.press('Meta+s');
  await until(() => readFile(original, 'utf8'), value => value === '# Command saved\n', 'DOM Command+S saves the document');
  const draft = '# Draft retained after close\n'; await input.fill(draft);
  await command(item, 'undo'); await until(() => input.inputValue(), value => value === '# Command saved\n', 'native Undo uses source history');
  await command(item, 'redo'); await until(() => input.inputValue(), value => value === draft, 'native Redo uses source history');

  await command(item, 'rename'); await page.locator('#name-dialog').waitFor({ state: 'visible' });
  const filename = page.locator('#filename'), initialName = await filename.inputValue();
  await filename.focus();
  await filename.evaluate(node => node.setSelectionRange(node.value.length, node.value.length));
  await page.keyboard.insertText('-native-undo');
  assert.equal(await filename.inputValue(), initialName + '-native-undo');
  await command(item, 'undo');
  await until(() => filename.inputValue(), value => value === initialName, 'native Undo edits ordinary naming input');
  assert.equal(await input.inputValue(), draft, 'ordinary input Undo does not consume document history');
  await page.screenshot({ path: path.join(directory, 'naming-native-undo.png') });
  await command(item, 'redo');
  await until(() => filename.inputValue(), value => value === initialName + '-native-undo', 'native Redo edits ordinary naming input');
  await page.locator('#name-cancel').click();
  assert.equal(await input.inputValue(), draft);
  await page.screenshot({ path: path.join(directory, 'source-draft.png') });

  // Exercise the packaged safe-rename helper through the real naming dialog.
  // A separate saved document keeps the existing unsaved/quit scenario intact.
  const draftId = (await ready(item)).id;
  const beforeRename = path.join(directory, '待改名 Markdown.md');
  const afterRename = path.join(directory, 'Mac 改名完成.md');
  const renamedContent = '# Packaged Mac rename\n\nPreserve the original bytes.\n';
  await writeFile(beforeRename, renamedContent);
  if (appPath) await execute('/usr/bin/open', ['-a', appPath, beforeRename]);
  else await item.app.evaluate(({ app }, file) => app.emit('open-file', { preventDefault() {} }, file), beforeRename);
  const renameState = await until(() => ready(item), value => value.path === beforeRename, 'Finder opens rename fixture');
  await page.waitForFunction(name => document.querySelector('#document-name').textContent === name && !document.querySelector('#rename').disabled, path.basename(beforeRename));
  await page.locator('#rename').click(); await page.locator('#name-dialog').waitFor({ state: 'visible' });
  await page.locator('#filename').fill(path.basename(afterRename));
  await page.locator('#name-confirm').click();
  await page.locator('#name-dialog').waitFor({ state: 'hidden' });
  await until(() => ready(item), value => value.id === renameState.id && value.path === afterRename, 'safe rename updates the same document');
  await page.waitForFunction(file => document.querySelector('#file-path').textContent === file && !document.querySelector('#rename').disabled, afterRename);
  assert.equal(await page.getByRole('tab', { name: path.basename(afterRename), exact: true }).count(), 1, 'renamed tab displays the new file name');
  await assert.rejects(readFile(beforeRename), { code: 'ENOENT' }, 'safe rename removes the original directory entry');
  assert.equal(await readFile(afterRename, 'utf8'), renamedContent, 'safe rename preserves saved content');
  await page.screenshot({ path: path.join(directory, 'renamed-document.png') });

  const mapFile = path.join(directory, 'Mac 文件关联.mdmap');
  await writeFile(mapFile, JSON.stringify({ format: 'md-mindmap', version: 1, root: 'root', nodes: [
    { id: 'root', parent: null, text: 'Mac 文件关联', file: null, collapsed: false },
    { id: 'linked', parent: 'root', text: '打开已改名的 Markdown', file: path.basename(afterRename), collapsed: false },
  ] }));
  if (appPath) await execute('/usr/bin/open', ['-a', appPath, mapFile]);
  else await item.app.evaluate(({ app }, file) => app.emit('open-file', { preventDefault() {} }, file), mapFile);
  const mapState = await until(() => ready(item), value => value.path === mapFile && value.type === 'mindmap', 'Finder opens the mind map');
  const linkedNode = page.locator('[data-node-id="linked"]'); await linkedNode.waitFor({ state: 'visible' });
  await page.waitForFunction(() => !document.querySelector('#save').disabled);
  await checkMarkdownMenu(item, false);
  await checkMapShare(item, mapFile, afterRename, renamedContent);
  await page.screenshot({ path: path.join(directory, 'mindmap-linked-file.png') });
  await linkedNode.dblclick();
  const linkedState = await until(() => ready(item), value => value.path === afterRename && value.id === renameState.id, 'mind map double-click reuses the renamed Markdown tab');
  await page.waitForFunction(name => document.querySelector('#document-name').textContent === name && !document.querySelector('#save').disabled, path.basename(afterRename));
  assert.equal(linkedState.documents.length, mapState.documents.length, 'linked file opens without a duplicate Markdown tab');
  assert.equal(await page.locator('.tiptap h1').textContent(), 'Packaged Mac rename');
  await checkMarkdownMenu(item, true);
  console.log('PASS native view, mode, zoom, rename and Markdown menu availability across mind map navigation');
  await page.locator('#return-to-map').click();
  await until(() => ready(item), value => value.id === mapState.id, 'return to the source mind map');
  await page.locator('[data-node-id="linked"][aria-pressed=true]').waitFor();
  await page.waitForFunction(() => !document.querySelector('#save').disabled);
  await page.evaluate(id => window.moye.activateTab(id), draftId);
  await until(() => ready(item), value => value.id === draftId && value.path === original, 'return to original unsaved draft');
  await until(() => input.inputValue(), value => value === draft, 'rename and mind map navigation retain the original draft');
  console.log('PASS packaged safe rename through UI and Finder mind map linking to the renamed Markdown');

  await item.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await until(() => visible(item), value => value === false, 'red close hides workspace');
  assert.equal(await item.app.evaluate(() => globalThis.macPrompts.length), 0, 'red close keeps draft without a save prompt');
  await item.app.evaluate(({ app }) => app.emit('activate'));
  await until(() => visible(item), Boolean, 'Dock activation shows workspace');
  assert.equal(await input.inputValue(), draft);

  await item.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  if (appPath) await execute('/usr/bin/open', ['-a', appPath, later]);
  else await item.app.evaluate(({ app }, file) => app.emit('open-file', { preventDefault() {} }, file), later);
  await until(() => ready(item), value => value.documents.some(document => document.path === later), 'Finder warm file event');
  await until(() => visible(item), Boolean, 'Finder file shows hidden workspace');
  const state = await ready(item), originalId = state.documents.find(document => document.path === original).id;
  await page.evaluate(id => window.moye.activateTab(id), originalId);
  await until(() => input.inputValue(), value => value === draft, 'Finder open preserves background draft');
  if (appPath) await execute('/usr/bin/open', ['-a', appPath, original]);
  await sleep(150); assert.equal((await ready(item)).documents.filter(document => document.path === original).length, 1);

  await item.app.evaluate(({ app }) => app.quit());
  await until(() => item.app.evaluate(() => globalThis.macPrompts.length), value => value === 1, 'Quit asks about retained draft');
  await page.waitForFunction(() => !document.querySelector('.source-input').readOnly);
  assert.equal(await visible(item), true); assert.equal(await input.inputValue(), draft);
  await item.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await until(() => visible(item), value => value === false, 'canceled Quit resets ordinary red-close behavior');
  await item.app.evaluate(({ app }) => app.emit('activate'));

  assert.deepEqual(item.errors, []); assert.deepEqual(await item.app.evaluate(() => globalThis.macErrors), []);
  // Drive the Cocoa action used by the Quit role. This does not inject a
  // physical Command+Q or require Accessibility permissions.
  const roles = await item.app.evaluate(({ Menu }) => {
    const collect = menu => menu.items.flatMap(item => [item, ...(item.submenu ? collect(item.submenu) : [])]);
    return collect(Menu.getApplicationMenu()).filter(item => item.visible && ['paste', 'quit'].includes(item.role)).map(item => item.role).sort();
  });
  assert.deepEqual(roles, ['paste', 'quit'], 'application menu retains native Paste and Quit roles');
  await until(() => visible(item), Boolean, 'Dock activation restores window before native Quit');
  await item.app.evaluate(({ Menu }) => Menu.sendActionToFirstResponder('terminate:'));
  await until(() => item.app.evaluate(() => globalThis.macPrompts.length), value => value === 2, 'Cocoa Quit asks about the draft');
  await page.waitForFunction(() => !document.querySelector('.source-input').readOnly);
  assert.equal(await visible(item), true); assert.equal(await input.inputValue(), draft);
  console.log('PASS native macOS Quit action (terminate:) and Cancel preserve the visible draft');
  await item.app.evaluate(({ dialog }) => {
    dialog.showMessageBox = (_window, options) => new Promise(resolve => {
      globalThis.macPrompts.push(options.message);
      globalThis.macConfirmQuit = () => resolve({ response: 1 });
    });
  });
  await item.app.evaluate(({ app }) => app.quit());
  await until(() => item.app.evaluate(() => globalThis.macPrompts.length), value => value === 3, 'app.quit asks again after Cocoa Quit was canceled');
  const closed = page.waitForEvent('close');
  await item.app.evaluate(() => { setImmediate(() => globalThis.macConfirmQuit()); });
  await closed;
  await item.app.close().catch(() => {}); running.delete(item);
  assert.equal(await readFile(original, 'utf8'), '# Command saved\n', 'Discard on Quit leaves saved original intact');
  await writeFile(path.join(directory, 'result.json'), JSON.stringify({ platform: process.platform, arch: process.arch,
    finderColdStart: Boolean(appPath), nativeMenuCommands: true, nativeQuitRole: true,
    platformSettings: true, sourceAndNativeInputHistory: true, domCommandShortcuts: ['N', 'W', 'S', 'F'],
    imagePaste: hostedClipboard ? 'synthetic ClipboardEvent and system clipboard' : 'synthetic ClipboardEvent',
    systemClipboardTextAndPng: hostedClipboard, imageSaveAndSaveAs: true, nativeMapFind: true,
    nativeViewModeZoomRename: true, nativeMarkdownMenuState: true, cocoaQuitCancel: true,
    nativeMapShareZip: true, returnToSourceMap: true,
    systemCommandQ: 'not-tested', packagedSafeRename: true, finderMindmapLinkedFile: true,
    hideAndReactivate: true, quitCancelAndConfirmViaAppQuit: true }, null, 2) + '\n');
  console.log('MACOS PASS: native menu command dispatch and language, DOM Command+N/W/S/F, synthetic PNG paste and Save As, source history, packaged safe rename, mind map Find, ZIP export and linked file round trip, hide/reactivate, Finder warm open, native Quit role, app.quit Cancel then confirmed Discard; system Command+Q not tested; arch=' + process.arch);
})().catch(async error => {
  console.error(error); process.exitCode = 1;
  for (const item of running) await captureFailure(item, error).catch(failure => console.error('Failure evidence could not be saved:', failure));
}).finally(async () => {
  for (const item of running) {
    await item.app.evaluate(({ BrowserWindow }) => { for (const window of BrowserWindow.getAllWindows()) window.destroy(); }).catch(() => {});
    await item.app.close().catch(() => {});
  }
});
