const { _electron: electron } = require('playwright');
const { mkdir, mkdtemp, readFile, rename, rmdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const base = path.resolve(__dirname, '../.desktop-test');
  await mkdir(base, { recursive: true });
  const dir = await mkdtemp(path.join(base, 'save-as-'));
  const profile = path.join(dir, 'profile'), notes = path.join(dir, 'notes'), copy = path.join(notes, 'copy');
  await mkdir(copy, { recursive: true });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9AAAAABJRU5ErkJggg==', 'base64');
  for (const folder of [notes, dir]) await writeFile(path.join(folder, 'pic.png'), png);
  const original = path.join(notes, 'original.md'), saved = path.join(copy, 'new.md');
  const before = '# Original\n\n![first](pic.png)\n\n![second](../pic.png)\n';
  await writeFile(original, before);
  const args = process.env.MOYE_EXE ? [original] : [path.resolve(__dirname, '..'), original];
  const app = await electron.launch({ executablePath: process.env.MOYE_EXE || require('electron'),
    args: [...args, '--user-data-dir=' + profile], timeout: 45000 });
  try {
    const page = await app.firstWindow(); page.setDefaultTimeout(30000);
    page.on('pageerror', error => console.error(error));
    const input = page.locator('.source-input');
    const choose = file => app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, file);
    const waitSaved = name => page.waitForFunction(name => document.querySelector('#document-name').textContent === name &&
      document.querySelector('#dirty-dot').hidden && !document.querySelector('#save').disabled, name);
    await page.waitForSelector('.tiptap h1');
    await page.locator('[data-view=source]').click();
    await page.locator('#mode').click();
    await input.fill(before.replace('Original', 'Edited'));
    await choose(saved);
    // Block only the recovery file, inside this test's unique profile.
    const blocked = path.join(profile, 'session.json');
    await rename(blocked, blocked + '.previous').catch(error => { if (error.code !== 'ENOENT') throw error; });
    await mkdir(blocked);
    try {
      await input.press('Control+Shift+s');
      await waitSaved('new.md');
      assert.match(await page.locator('#toast').textContent(), /文件已保存.*备份失败|File saved.*backup failed/i);
      assert.equal(await readFile(saved, 'utf8'), '# Edited\n\n![first](../pic.png)\n\n![second](../../pic.png)\n');
    } finally { await rmdir(blocked); }
    await page.waitForFunction(() => !document.querySelector('#recovery-state').classList.contains('recovery-error') &&
      /会话已保留|Session saved/i.test(document.querySelector('#recovery-state').textContent));
    await page.locator('[data-view=render]').click();
    await page.waitForSelector('.tiptap[contenteditable=true] h1');
    assert.deepEqual(await page.locator('.tiptap img').evaluateAll(images =>
      images.map(img => decodeURIComponent(new URL(img.src).pathname.slice(1)))), ['../pic.png', '../../pic.png']);
    await page.locator('.tiptap h1').click();
    await page.keyboard.press('End'); await page.keyboard.type('!');
    await page.locator('#save').click(); await waitSaved('new.md');
    assert.equal(await readFile(saved, 'utf8'), '# Edited!\n\n![first](../pic.png)\n\n![second](../../pic.png)\n');
    assert.equal(await readFile(original, 'utf8'), before);

    await page.locator('[data-view=source]').click();
    await input.fill('# No images\n');
    await choose(path.join(notes, 'history.md'));
    await input.press('Control+Shift+s'); await waitSaved('history.md');
    await input.press('Control+z');
    assert.equal(await input.inputValue(), '# Edited!\n\n![first](pic.png)\n\n![second](../pic.png)\n');
    await input.press('Control+Shift+z');
    assert.equal(await input.inputValue(), '# No images\n');
    console.log('SAVE AS PASS: backup failure and retry, file identity, preview, image history and original protection');
  } catch (error) {
    const page = await app.firstWindow().catch(() => null);
    if (page) console.error(await page.evaluate(() => ({ state: document.readyState, text: document.body.innerText.slice(0, 600) })).catch(() => null));
    throw error;
  } finally {
    await app.evaluate(({ BrowserWindow }) => { for (const win of BrowserWindow.getAllWindows()) win.destroy(); }).catch(() => {});
    await app.close().catch(() => {});
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
