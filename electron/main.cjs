const { app, BrowserWindow, ipcMain, dialog, shell, clipboard, Menu, protocol, screen, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const { pathToFileURL, fileURLToPath } = require('node:url');
const { applicationLaunchContext, secondInstanceWorkingDirectory } = require('../src/application-launch.mjs');
const { createMacLifecycle } = require('../src/macos-lifecycle.mjs');
const { createMacDefaultRequest } = require('../src/mac-default.mjs');
const { createMacMenuTemplate, updateMacMenuForDocument } = require('../src/macos-menu.mjs');
const { documentFileKey, findDocumentAliases } = require('../src/file-identity.mjs');

protocol.registerSchemesAsPrivileged([{ scheme: 'moye-image', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const dataArg = process.argv.find(arg => arg.startsWith('--user-data-dir='));
if (dataArg) app.setPath('userData', dataArg.slice('--user-data-dir='.length));
let win, files, helpers, imageHelpers, imageAssets, imageAssetStore, mindmap, mindmapFiles, mindmapCreate, recovery, recoveryStore, windowState, windowStore, openQueue, openArguments, doc, closing = false, busy = false;
let recoveryNotice = null, rendererReady = false, openingInitial = false, windowSaveTimer, lastWindowState, correctingWindow = false;
let t = message => message, getLocale = () => 'zh-CN', setLocale, settingsStore, updateChecker, openWindowsDefaultApps, openWindowsDefaultSettings;
const launchContext = applicationLaunchContext({ isPackaged: app.isPackaged });
const pendingOpenRequests = [{ argv: process.argv, cwd: launchContext.cwd }];
let checkpointInProgress = false, closeAfterCheckpoint = false;
let checkpointFinished = Promise.resolve();
const documents = new Map();
const pending = new Map();
const root = path.resolve(__dirname, '..');
app.setName('MD');
// This application renders text and SVG rather than video/WebGL. Software
// compositing avoids the large idle GPU allocation on Windows; keep renderer
// sandboxing and context isolation unchanged.
if (process.platform === 'win32') app.disableHardwareAcceleration();
if (process.platform === 'win32') app.setAppUserModelId('Moye.MD');
// Avoid constructing Electron's default menu only to remove it after ready.
Menu.setApplicationMenu(null);
const imageTypes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };
const markdownPath = name => typeof name === 'string' && /\.(md|markdown)$/i.test(name);
const mindmapPath = name => typeof name === 'string' && /\.mdmap$/i.test(name);
const supportedPath = name => markdownPath(name) || mindmapPath(name);
const macLifecycle = process.platform === 'darwin' ? createMacLifecycle({
  app, getWindow: () => win,
  enqueueOpen: target => {
    if (openQueue) openQueue.enqueue([target]);
    else pendingOpenRequests.push({ paths: [target] });
  },
  onHide: () => { void saveWindowPlacement(); },
}) : null;
let macMenu;
function setApplicationMenu() {
  if (!macLifecycle) return;
  const menu = Menu.buildFromTemplate(createMacMenuTemplate({ t, dispatch: command => {
    macLifecycle.showWindow();
    if (rendererReady && !closing && win && !win.isDestroyed()) win.webContents.send('moye:command', command);
  } }));
  updateMacMenuForDocument(menu, doc?.type);
  Menu.setApplicationMenu(menu);
  macMenu = menu;
}
const welcome = () => t('# 留一点空间，给文字。\n\n欢迎来到 **MD**。这里可以阅读 Markdown，也可以直接在排版后的正文里编辑。\n\n## 从一份文档开始\n\n点击左上角的「打开」，或把 `.md` 文件拖进窗口。点击「编辑」后，就能像写笔记一样输入和修改。\n\n## 格式，按需出现\n\n选中一段文字，设置 **粗体**、*斜体* 或标题。标题、列表、引用、表格和图片直接显示在正文上方的编辑栏。\n\n> 少一点界面，多一点专注。\n\n## 一切保存在本地\n\n修改后点击「保存」，文件仍然是 Markdown。关闭文档前，MD会提醒你保存尚未保存的内容。\n');

function isSkillDocument(value = doc) { return value.type !== 'mindmap' && (value.skillDocument ?? (value.path ? path.basename(value.path).toLowerCase() === 'skill.md' : value.suggestedName === 'SKILL.md')); }
function needsSave(value) { return value.dirty || (!value.path && value.namedDraft); }
function tabList() { return [...documents.values()].map(value => ({ id: value.id, type: value.type || 'markdown', path: value.path, suggestedName: value.suggestedName, dirty: Boolean(needsSave(value)) })); }
function payload(value = doc, editable = value.editable) {
  const { previewContent, draft, viewState, visualLossy, ...data } = value;
  return { ...data, recovery: { ...(draft !== undefined && (value.dirty || !value.path) ? { draft } : {}), viewState: viewState || {}, visualLossy: visualLossy === true }, skillDocument: Boolean(isSkillDocument(value)), unsupported: value.type === 'mindmap' ? [] : helpers.detectUnsupported(value.content), editable, tabs: tabList() };
}
function updateTitle() { win.setTitle((needsSave(doc) ? '• ' : '') + (doc.path ? path.basename(doc.path) : (doc.suggestedName || t('未命名'))) + ' — MD'); }
function activateDocument(id, notify = true, navigation) {
  const value = documents.get(id); if (!value) throw new Error(t('文档标签已关闭。'));
  doc = value; updateTitle();
  if (macMenu) updateMacMenuForDocument(macMenu, doc.type);
  if (notify) win.webContents.send('moye:document', { ...payload(), ...navigation });
}
function createDocumentEntry(value, editable) {
  return { ...value, id: randomUUID(), imageKey: randomUUID(), dirty: false, copyOnly: false, editable };
}
function setDocument(value, editable = false, notify = true, navigation) {
  if (documents.size >= 80) throw new Error(t('最多打开 80 个标签，请关闭部分标签后重试。'));
  const entry = createDocumentEntry(value, editable);
  documents.set(entry.id, entry); activateDocument(entry.id, notify, navigation);
}
function sessionSnapshot(entries = [...documents.values()], activeId = doc?.id ?? null) { return { version: 1, activeId, documents: entries }; }
async function persistSession(forgetPrevious = false, snapshot = sessionSnapshot()) {
  return recoveryStore.save(snapshot, { forgetPrevious });
}
// Once a save or rename has committed, the renderer must receive the updated
// file identity even when the separate recovery snapshot cannot be written.
async function persistAfterCommit(result) {
  try { await persistSession(); }
  catch (error) { result.recoveryError = error?.message || String(error); }
  return result;
}
async function checkpoint(value) {
  const saved = await recovery.persistCheckpoint(documents, value,
    entries => recoveryStore.save(sessionSnapshot(entries)), { validateMap: mindmap.parseMindmap });
  if (doc) updateTitle();
  return saved;
}
async function restoreSession() {
  const loaded = await recoveryStore.load(), notices = [];
  if (loaded.notice) notices.push(loaded.notice);
  if (loaded.session) {
    for (const saved of loaded.session.documents) {
      try {
        let entry = { ...saved };
        if (saved.path) {
          try {
            const disk = await readOpenedDocument(saved.path);
            if (!saved.dirty) { Object.assign(entry, disk); delete entry.draft; }
            else if (disk.fingerprint !== saved.fingerprint) notices.push(t('“{name}”已在外部变化，恢复的草稿保留原校验信息，请另存为。', { name: path.basename(saved.path) }));
          } catch (error) { notices.push(t('“{name}”暂时无法从原位置读取，已保留本地缓存；修改后请另存为。', { name: path.basename(saved.path) })); }
          entry.fileKey = await fileKey(saved.path);
          if ([...documents.values()].some(value => value.fileKey === entry.fileKey)) continue;
        }
        if (entry.type === 'mindmap') {
          entry.mapData = mindmapFiles.resolveMindmapFiles(mindmap.parseMindmap(entry.content), entry.path);
          if (entry.draft !== undefined) mindmap.parseMindmap(entry.draft);
        }
        entry.imageKey = randomUUID(); entry.previewContent = entry.draft ?? entry.content;
        documents.set(entry.id, entry);
      } catch (error) { notices.push(t('一个标签的恢复记录无法读取：{error}', { error: t(error.message) })); }
    }
    if (documents.size) activateDocument(documents.has(loaded.session.activeId) ? loaded.session.activeId : documents.keys().next().value, false);
  }
  recoveryNotice = notices.length ? [...new Set(notices)].join('\n') : null;
}
function askContent(documentId) {
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(t('编辑器未响应，请稍后重试。'))); }, 15000);
    pending.set(id, { resolve, reject, timer, type: 'content' }); win.webContents.send('moye:request-content', { id, documentId });
  });
}
function askCloseState() {
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(t('编辑器未响应，请稍后重试。'))); }, 15000);
    pending.set(id, { resolve, reject, timer, type: 'close' });
    win.webContents.send('moye:request-close-state', id);
  });
}
async function prepareDraftLink(record) {
  const pendingLink = record.pendingMindmapLink;
  if (!pendingLink) return null;
  const map = documents.get(pendingLink.mapId);
  if (map?.type !== 'mindmap') return null;
  // Ask the live background editor so a recent deletion, link or undo wins.
  // This happens before writing the Markdown file; failed reads keep the draft.
  const response = await askContent(map.id);
  const data = mindmapFiles.resolveMindmapFiles(mindmap.parseMindmap(response.content), map.path);
  const node = data.nodes.find(value => value.id === pendingLink.nodeId);
  return node && !node.file ? { map, data, node } : null;
}
async function saveFromTab(id, content, as, sourceSafe) {
  const record = documents.get(id);
  if (!record) throw new Error(t('文档标签已关闭。'));
  if (record !== doc) throw new Error(t('文档已切换，请切回原标签后再保存。'));
  return saveDocument(content, as, record, sourceSafe === true);
}
async function saveDocument(content, as = false, document = doc, sourceSafe = false) {
  const record = document;
  const isMindmap = record.type === 'mindmap';
  const copyOnly = !isMindmap && record.copyOnly && !sourceSafe;
  if (typeof content !== 'string') throw new Error(t('文档内容无效。'));
  if (Buffer.byteLength(content, 'utf8') > 8 * 1024 * 1024) throw new Error(t('文档超过 8 MB，未保存修改。'));
  const incomingMap = isMindmap ? mindmap.parseMindmap(content) : null;
  const originalHeader = isMindmap ? null : helpers.splitFrontmatter(record.content);
  const incomingHeader = isMindmap ? null : helpers.splitFrontmatter(content);
  if (originalHeader && !incomingHeader && !sourceSafe && !copyOnly) throw new Error(t('文件头信息未能完整保留，未保存修改。'));
  if (isSkillDocument(record) && (originalHeader?.skill || incomingHeader?.skill)) {
    if (!incomingHeader?.skill) throw new Error(t('技能名称与用途信息无效，未保存修改。'));
    helpers.validateSkillFields(incomingHeader.skill);
  }
  let target = record.path;
  if (as || !target || copyOnly) {
    const extension = isMindmap ? '.mdmap' : '.md';
    const mapPath = documents.get(record.pendingMindmapLink?.mapId)?.path;
    const draftName = record.suggestedName || t('未命名') + extension;
    const suggestion = record.path ? path.join(path.dirname(record.path), path.basename(record.path, path.extname(record.path)) + (copyOnly ? t('-编辑副本') : t('-副本')) + extension) : (mapPath ? path.join(path.dirname(mapPath), draftName) : draftName);
    const result = await dialog.showSaveDialog(win, { title: isMindmap ? t('保存思维导图') : copyOnly ? t('另存编辑副本') : t('保存 Markdown'), defaultPath: suggestion, filters: [isMindmap ? { name: t('MD 思维导图'), extensions: ['mdmap'] } : { name: t('Markdown 文档'), extensions: ['md', 'markdown'] }] });
    if (result.canceled || !result.filePath) return { canceled: true };
    target = result.filePath; if (!(isMindmap ? mindmapPath(target) : markdownPath(target))) target += extension;
  }
  const targetKey = await fileKey(target);
  const other = [...documents.values()].find(value => value.id !== record.id && value.fileKey === targetKey);
  if (other) throw new Error(t('这个文件已在另一个标签中打开，请选择其他文件名。'));
  if (copyOnly && targetKey === record.fileKey) throw new Error(t('这份文件含未支持的格式，请选择另一个文件名保存副本。'));
  let expected = record.fingerprint;
  const samePath = record.path && targetKey === record.fileKey;
  const rebasedImages = new Map();
  let imageHistoryBase;
  if (!samePath) {
    try { expected = (await files.readDocument(target)).fingerprint; } catch (error) { if (error.code === 'ENOENT') expected = null; else throw error; }
    if (record.path && !isMindmap) {
      const header = helpers.splitFrontmatter(content);
      const oldBase = path.dirname(record.path), newBase = path.dirname(target);
      imageHistoryBase = path.relative(newBase, oldBase).split(path.sep).join('/');
      const rebased = imageHelpers.rebaseImages(header ? header.body : content, oldBase, newBase, rebasedImages);
      content = header ? header.prefix + rebased : rebased;
    }
  }
  if (isMindmap) {
    content = mindmapFiles.serializeMindmapForPath(incomingMap, target);
    if (!record.dirty && samePath && mindmap.serializeMindmap(incomingMap) === mindmap.serializeMindmap(record.mapData)) return { ...payload(record), unchanged: true };
  }
  if (!record.dirty && samePath && content === record.content) return { ...payload(record), unchanged: true };
  const pendingLink = record.pendingMindmapLink;
  const preparedLink = pendingLink ? await prepareDraftLink(record) : null;
  let imageReplacements = [], rollbackImages;
  if (!isMindmap) {
    const header = helpers.splitFrontmatter(content);
    const materialized = await imageAssetStore.materialize(record, header ? header.body : content, target);
    content = header ? header.prefix + materialized.content : materialized.content;
    imageReplacements = [...rebasedImages].map(([from, to]) => ({ from, to }));
    imageReplacements.push(...materialized.imageReplacements);
    rollbackImages = materialized.rollback;
  }
  let saved;
  try { saved = pendingLink && !record.path ? await mindmapCreate.writeNewMarkdown(target, content) : await files.writeDocument(target, content, expected); }
  catch (error) { await rollbackImages?.(); throw error; }
  const skillDocument = Boolean(isSkillDocument(record));
  Object.assign(record, saved, { fileKey: await fileKey(saved.path), skillDocument, imageKey: samePath ? record.imageKey : randomUUID(), inserted: samePath ? record.inserted : undefined, dirty: false, namedDraft: false, previewContent: saved.content, copyOnly: !isMindmap && !sourceSafe && helpers.detectUnsupported(saved.content).length > 0 });
  record.draft = saved.content; record.visualLossy = false;
  if (isMindmap) record.mapData = mindmapFiles.resolveMindmapFiles(mindmap.parseMindmap(saved.content), saved.path);
  let linkedMindmap;
  if (preparedLink) {
    const { map, data, node } = preparedLink;
    node.file = saved.path;
    map.draft = mindmap.serializeMindmap(data); map.previewContent = map.draft;
    map.dirty = map.draft !== mindmap.serializeMindmap(map.mapData);
    linkedMindmap = { id: map.id, nodeId: node.id, path: saved.path };
  }
  delete record.pendingMindmapLink;
  if (record === doc) updateTitle();
  const result = payload(record);
  if (imageReplacements.length) result.imageReplacements = imageReplacements;
  if (imageHistoryBase) result.imageHistoryBase = imageHistoryBase;
  if (linkedMindmap) result.linkedMindmap = linkedMindmap;
  else if (pendingLink) result.mindmapLinkSkipped = true;
  return persistAfterCommit(result);
}
async function guardUnsaved(document = doc, discarded) {
  if (!needsSave(document)) return true;
  const name = document.path ? path.basename(document.path) : (document.suggestedName || t('未命名'));
  const choice = await dialog.showMessageBox(win, { type: 'question', title: t('保存修改'), message: t('“{name}”还有尚未保存的修改。', { name }), buttons: [t('保存'), t('放弃修改'), t('取消')], defaultId: 0, cancelId: 2, noLink: true });
  if (choice.response === 2) return false;
  if (choice.response === 0) {
    const response = await askContent(document.id);
    const saved = await saveDocument(response.content, false, document, response.sourceSafe);
    if (saved.canceled) return false;
    win.webContents.send('moye:saved', saved);
    return true;
  }
  discarded?.add(document.id);
  return true;
}
async function prepareWindowClose() {
  await askCloseState();
  const discarded = new Set();
  // Saving a node draft can dirty its map. Process those drafts first so
  // every newly attached path is included in the map's Save/Discard choice.
  const closeOrder = [...documents.values()].sort((a, b) => Number(Boolean(b.pendingMindmapLink)) - Number(Boolean(a.pendingMindmapLink)));
  for (const value of closeOrder) if (!await guardUnsaved(value, discarded)) return false;
  await persistSession(discarded.size > 0, recovery.sessionAfterDiscard(sessionSnapshot(), discarded));
  await saveWindowPlacement();
  // Cleanup is last: a later Cancel or failed recovery write must leave every
  // live draft readable. Retained tabs still need their caches on next launch.
  for (const id of discarded) await imageAssetStore.discard(id).catch(error => console.error(t('暂存图片清理失败'), error.code));
  return true;
}
const fileKey = documentFileKey;
async function reviewShareWarnings(warnings) {
  const pageSize = 6;
  const pages = Math.ceil(warnings.length / pageSize);
  for (let page = 0; page < pages;) {
    const details = warnings.slice(page * pageSize, (page + 1) * pageSize).map(item => {
      const kind = item.kind === 'remote' ? t('外部资源') : t('缺失资源');
      return `${kind} · ${item.document}\n${item.reference}`;
    });
    const lastPage = page === pages - 1;
    const buttons = [t('取消'), lastPage ? t('仍然导出') : t('下一页')];
    if (page > 0) buttons.push(t('上一页'));
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning', title: t('核对分享资源'),
      message: t('有 {count} 项资源无法随包离线使用（{page}/{pages}）。', { count: warnings.length, page: page + 1, pages }),
      detail: details.join('\n\n'), buttons, cancelId: 0, defaultId: 0, noLink: true,
    });
    if (response === 0) return false;
    if (response === 2) page--;
    else if (lastPage) return true;
    else page++;
  }
  return true;
}
async function exportShare(id, content) {
  const record = documents.get(id);
  if (!record || record !== doc) throw new Error(t('文档标签已关闭。'));
  const { prepareShareBundle, writeShareBundle } = await import(pathToFileURL(path.join(root, 'src/share-bundle.mjs')).href);
  const openFiles = new Map(), nodeDrafts = new Map();
  for (const value of documents.values()) {
    if (value.type === 'mindmap') continue;
    if (value.fileKey) openFiles.set(value.fileKey, value);
    if (value.pendingMindmapLink?.mapId === id) nodeDrafts.set(value.pendingMindmapLink.nodeId, value);
  }
  async function snapshot(value) {
    if (!value) return null;
    const response = await askContent(value.id);
    return { id: value.id, suggestedName: value.suggestedName, content: response.content };
  }
  const plan = await prepareShareBundle({ id, type: record.type || 'markdown', path: record.path, suggestedName: record.suggestedName || t('未命名'), content }, {
    getDocument: async filename => snapshot(openFiles.get(await fileKey(filename))),
    getNodeDraft: nodeId => snapshot(nodeDrafts.get(nodeId)),
    resolveDraftImage: imageAssetStore.resolveDraft,
  });
  if (!await reviewShareWarnings(plan.warnings)) return { canceled: true };
  const name = path.parse(plan.rootName).name + '.zip';
  const result = await dialog.showSaveDialog(win, {
    title: t('导出可编辑分享包'), defaultPath: path.join(record.path ? path.dirname(record.path) : app.getPath('documents'), name),
    filters: [{ name: 'ZIP', extensions: ['zip'] }],
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  if (path.extname(result.filePath).toLowerCase() !== '.zip') throw new Error(t('请选择扩展名为 .zip 的分享包文件名。'));
  return writeShareBundle(plan, result.filePath, { overwrite: true });
}
async function renameDocument(id, requestedName, linkedPaths = []) {
  const record = documents.get(id); if (!record) throw new Error(t('文档标签已关闭。'));
  const extension = record.type === 'mindmap' ? 'mdmap' : 'md';
  const name = files.normalizeDocumentName(requestedName, extension);
  const renamedFrom = record.path;
  let renamedAliases = [];
  const skillDocument = record.type !== 'mindmap' && Boolean(isSkillDocument(record) || name.toLowerCase() === 'skill.md');
  if (record.path) {
    const target = path.join(path.dirname(record.path), name), key = await fileKey(target);
    if ([...documents.values()].some(value => value.id !== id && value.fileKey === key)) throw new Error(t('这个文件名已在另一个标签打开，请选择其他名称。'));
    if (process.platform === 'darwin' && record.type !== 'mindmap') {
      try { renamedAliases = await findDocumentAliases(record.path, linkedPaths); }
      catch (error) {
        if (error.code === 'INVALID_DOCUMENT_REFERENCES') throw new Error(t('文档内容无效。'));
        throw error;
      }
    }
    const renamed = await files.renameDocument(record.path, name, record.fingerprint, extension);
    Object.assign(record, { path: renamed, fileKey: await fileKey(renamed), skillDocument });
  } else Object.assign(record, { suggestedName: name, namedDraft: true, skillDocument });
  if (record === doc) updateTitle();
  return persistAfterCommit({ ...payload(record), renamedFrom, renamedAliases });
}
async function readOpenedDocument(target) {
  const value = await files.readDocument(path.resolve(target));
  if (mindmapPath(target)) return { ...value, type: 'mindmap', mapData: mindmapFiles.resolveMindmapFiles(mindmap.parseMindmap(value.content), value.path) };
  return value;
}
async function openDocument(target, notify = true, editable = false, navigation = { mapOrigin: null }) {
  let targets = target ? [target] : [];
  if (!target) {
    const choice = await dialog.showOpenDialog(win, { title: t('打开文档'), properties: ['openFile', 'multiSelections'], filters: [{ name: t('Markdown 与思维导图'), extensions: ['md', 'markdown', 'mdmap'] }] });
    if (choice.canceled || !choice.filePaths.length) return { canceled: true }; targets = choice.filePaths;
  }
  for (const target of targets) {
    if (!supportedPath(target)) throw new Error(t('请打开 .md、.markdown 或 .mdmap 文件。'));
    const key = await fileKey(target);
    const existing = [...documents.values()].find(value => value.fileKey === key);
    if (existing) activateDocument(existing.id, notify, navigation);
    else setDocument({ ...await readOpenedDocument(target), fileKey: key }, editable, notify, navigation);
    await persistSession();
  }
  return { ok: true };
}
async function closeDocument(id) {
  const entry = documents.get(id); if (!entry) return { canceled: true };
  if (!await guardUnsaved(entry)) return { canceled: true };
  const entries = [...documents.values()], index = entries.indexOf(entry);
  entries.splice(index, 1);
  if (!entries.length) entries.push(createDocumentEntry({ path: null, content: '', fingerprint: null }, true));
  const active = doc === entry ? entries[Math.min(index, entries.length - 1)] : doc;
  await persistSession(true, sessionSnapshot(entries, active.id));
  documents.delete(id);
  if (!documents.size) documents.set(active.id, active);
  if (doc === entry) activateDocument(active.id, false);
  // Both durable snapshots have dropped this tab. Cleanup is deliberately not
  // performed while asking Save/Discard: a later Cancel must retain its images.
  await imageAssetStore.discard(id).catch(error => console.error(t('暂存图片清理失败'), error.code));
  win.webContents.send('moye:closed', { id, document: payload() });
  return { ok: true };
}
async function importImages(documentId, items) {
  const record = documents.get(documentId);
  if (!record) throw new Error(t('文档标签已关闭。'));
  if (record.type === 'mindmap') throw new Error(t('请在 Markdown 文档中插入图片。'));
  const images = await imageAssetStore.importImages(record, items);
  record.inserted ??= new Set();
  for (const image of images) record.inserted.add(image.src);
  return { documentId: record.id, images };
}
async function chooseImages(documentId) {
  const record = documents.get(documentId);
  if (!record) throw new Error(t('文档标签已关闭。'));
  if (record.type === 'mindmap') throw new Error(t('请在 Markdown 文档中插入图片。'));
  const result = await dialog.showOpenDialog(win, { title: t('插入本地图片'), properties: ['openFile', 'multiSelections'], filters: [{ name: t('图片'), extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }] });
  if (result.canceled) return { canceled: true };
  if (!Array.isArray(result.filePaths) || !result.filePaths.length || result.filePaths.length > imageAssets.MAX_IMAGE_COUNT) throw new Error(t('每次最多插入 10 张图片。'));
  const items = []; let total = 0;
  for (const source of result.filePaths) {
    const handle = await fs.open(source, 'r');
    try {
      const info = await handle.stat();
      if (!info.isFile()) throw new Error(t('请选择有效的 PNG、JPEG、GIF 或 WebP 图片。'));
      if (info.size > imageAssets.MAX_IMAGE_BYTES) throw new Error(t('每张图片不能超过 20 MB。'));
      const chunks = []; let size = 0;
      for await (const chunk of handle.createReadStream({ autoClose: false })) {
        size += chunk.length; total += chunk.length;
        if (size > imageAssets.MAX_IMAGE_BYTES) throw new Error(t('每张图片不能超过 20 MB。'));
        if (total > imageAssets.MAX_IMAGE_BATCH_BYTES) throw new Error(t('每次插入的图片合计不能超过 50 MB。'));
        chunks.push(chunk);
      }
      items.push({ name: path.basename(source), type: '', bytes: Buffer.concat(chunks) });
    } finally { await handle.close(); }
  }
  const imported = await importImages(record.id, items);
  return { ...imported, ...(imported.images.length === 1 ? imported.images[0] : {}) };
}
async function imageRequest(request) {
  try {
    const url = new URL(request.url);
    const record = [...documents.values()].find(value => value.imageKey === url.hostname);
    if (!record || record.type === 'mindmap') return new Response('', { status: 403 });
    const source = decodeURIComponent(url.pathname.slice(1));
    const draft = source.startsWith('md-draft-image:');
    if (!draft && (!record.path || /^[a-z][a-z0-9+.-]*:/i.test(source) || source.startsWith('//'))) return new Response('', { status: 403 });
    const real = draft ? await imageAssetStore.resolveDraft(record.id, source)
      : await fs.realpath(path.resolve(path.dirname(record.path), decodeURIComponent(source)));
    const ext = path.extname(real).toLowerCase();
    if (!imageTypes[ext]) return new Response('', { status: 415 });
    const info = await fs.stat(real); if (!info.isFile() || info.size > 20 * 1024 * 1024) return new Response('', { status: 413 });
    // Request is restricted to image refs actually present in this document.
    const { marked } = await import('marked'); let allowed = false;
    const visible = record.previewContent ?? record.content;
    marked.walkTokens(marked.lexer(helpers.splitFrontmatter(visible)?.body ?? visible), token => { if (token.type === 'image' && token.href === source) allowed = true; });
    if (!allowed && !record.inserted?.has(source)) return new Response('', { status: 403 });
    return new Response(await fs.readFile(real), { headers: { 'content-type': imageTypes[ext], 'cache-control': 'no-store' } });
  } catch { return new Response('', { status: 404 }); }
}
function authorized(event) { return win && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame; }
function drainOpenQueue() { if (openQueue) void openQueue.drain().catch(error => console.error(t('打开队列失败'), error)); }
function resolveWindowPlacement(value) { return windowState.resolveWindowState(value, screen.getAllDisplays(), screen.getPrimaryDisplay().id); }
function applyWindowBounds(bounds) {
  let requested = { ...bounds };
  // Windows can round frame insets twice at fractional DPI during construction.
  // Compare actual DIP bounds, then compensate the request instead of repeatedly
  // saving the inflated result and growing the window on every restart.
  for (let attempt = 0; attempt < 4; attempt++) {
    // At a tiny work-area boundary the corrected request can be below the
    // nominal minimum by a few DIP. Let native sizing reach the intended outer
    // bounds instead of clamping that request and leaving the window offscreen.
    const [minWidth, minHeight] = win.getMinimumSize();
    if (requested.width < minWidth || requested.height < minHeight) win.setMinimumSize(Math.min(minWidth, requested.width), Math.min(minHeight, requested.height));
    win.setBounds(requested);
    const actual = win.getNormalBounds();
    if (['x', 'y', 'width', 'height'].every(key => actual[key] === bounds[key])) break;
    requested = Object.fromEntries(['x', 'y', 'width', 'height'].map(key => [key, requested[key] + bounds[key] - actual[key]]));
    requested.width = Math.max(1, requested.width); requested.height = Math.max(1, requested.height);
  }
}
function captureWindowPlacement() {
  if (win && !win.isDestroyed() && !win.isMinimized()) lastWindowState = { bounds: win.getNormalBounds(), maximized: win.isMaximized() };
  return lastWindowState;
}
async function saveWindowPlacement() {
  clearTimeout(windowSaveTimer);
  try { const value = captureWindowPlacement(); if (value && windowStore) await windowStore.save(value); }
  catch (error) { console.error(t('窗口位置保存失败'), error.message); }
}
function scheduleWindowPlacement() {
  if (correctingWindow || !win || win.isDestroyed()) return;
  captureWindowPlacement(); clearTimeout(windowSaveTimer);
  windowSaveTimer = setTimeout(() => { void saveWindowPlacement(); }, 180);
}
function correctWindowPlacement() {
  if (!win || win.isDestroyed() || correctingWindow) return;
  try {
    const previous = captureWindowPlacement(), next = resolveWindowPlacement(previous);
    if (win.isMinimized()) { lastWindowState = { bounds: next.bounds, maximized: previous.maximized }; return; }
    correctingWindow = true;
    win.setMinimumSize(next.minWidth, next.minHeight);
    const current = win.getNormalBounds();
    if (['x', 'y', 'width', 'height'].some(key => current[key] !== next.bounds[key])) {
      const maximized = win.isMaximized();
      if (maximized) win.unmaximize();
      applyWindowBounds(next.bounds);
      if (maximized) win.maximize();
    }
  } catch (error) { console.error(t('窗口可见区域校正失败'), error.message); }
  finally { correctingWindow = false; scheduleWindowPlacement(); }
}
function handle(name, callback) {
  ipcMain.handle('moye:' + name, async (event, ...args) => {
    if (!authorized(event)) return { error: t('操作来源无效。') };
    const serialized = !['get-settings', 'get-app-info', 'check-update', 'open-release-page', 'mac-default-app', 'windows-default-app', 'windows-default-settings', 'copy-application-path', 'ready', 'session-ready', 'link', 'preview'].includes(name);
    if (serialized && name !== 'checkpoint' && checkpointInProgress) await checkpointFinished;
    if (busy && serialized) return { error: t('正在处理文档，请稍后重试。') };
    if (serialized) busy = true;
    let finishCheckpoint;
    if (name === 'checkpoint') {
      checkpointInProgress = true;
      checkpointFinished = new Promise(resolve => { finishCheckpoint = resolve; });
    }
    try { return await callback(...args); } catch (error) { return { error: t(error.message) }; } finally {
      if (serialized) busy = false;
      if (name === 'checkpoint') {
        checkpointInProgress = false;
        if (closeAfterCheckpoint) {
          closeAfterCheckpoint = false;
          queueMicrotask(() => { if (win && !win.isDestroyed()) win.close(); });
        }
        finishCheckpoint();
      }
      drainOpenQueue();
    }
  });
}
// Electron's lock is scoped to userData, so isolated profiles remain independent.
const ownsProfile = app.requestSingleInstanceLock({ cwd: launchContext.cwd });
if (!ownsProfile) app.quit();
app.on('second-instance', (_event, argv, cwd, additionalData) => {
  cwd = secondInstanceWorkingDirectory(additionalData, cwd);
  if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
  if (openQueue) openQueue.enqueue(openArguments(argv, cwd));
  else pendingOpenRequests.push({ argv, cwd });
});
if (ownsProfile) app.whenReady().then(async () => {
  ({ t, getLocale, setLocale } = await import(pathToFileURL(path.join(root, 'src/i18n.mjs')).href));
  const settings = await import(pathToFileURL(path.join(root, 'src/settings.mjs')).href);
  settingsStore = settings.createSettingsStore(app.getPath('userData'));
  setLocale((await settingsStore.load()).language);
  setApplicationMenu();
  const updates = await import(pathToFileURL(path.join(root, 'src/updates.mjs')).href);
  updateChecker = updates.createUpdateChecker({ currentVersion: app.getVersion(), platform: process.platform, arch: process.arch, fetchImpl: (url, options) => net.fetch(url, options) });
  ({ openWindowsDefaultApps, openWindowsDefaultSettings } = await import(pathToFileURL(path.join(root, 'src/windows-default.mjs')).href));
  files = await import(pathToFileURL(path.join(root, 'src/files.mjs')).href);
  helpers = await import(pathToFileURL(path.join(root, 'src/document.mjs')).href);
  imageHelpers = await import(pathToFileURL(path.join(root, 'src/images.mjs')).href);
  imageAssets = await import(pathToFileURL(path.join(root, 'src/image-assets.mjs')).href);
  imageAssetStore = imageAssets.createImageAssetStore(app.getPath('userData'));
  mindmap = await import(pathToFileURL(path.join(root, 'src/mindmap.mjs')).href);
  mindmapFiles = await import(pathToFileURL(path.join(root, 'src/mindmap-files.mjs')).href);
  mindmapCreate = await import(pathToFileURL(path.join(root, 'src/mindmap-create.mjs')).href);
  recovery = await import(pathToFileURL(path.join(root, 'src/recovery.mjs')).href);
  windowState = await import(pathToFileURL(path.join(root, 'src/window-state.mjs')).href);
  const queueModule = await import(pathToFileURL(path.join(root, 'src/open-queue.mjs')).href);
  openArguments = queueModule.parseOpenArguments;
  recoveryStore = recovery.createRecoveryStore(app.getPath('userData'));
  windowStore = windowState.createWindowStateStore(app.getPath('userData'));
  const placement = resolveWindowPlacement(await windowStore.load());
  lastWindowState = { bounds: placement.bounds, maximized: placement.maximized };
  protocol.handle('moye-image', imageRequest);
  win = new BrowserWindow({ ...placement.bounds, minWidth: placement.minWidth, minHeight: placement.minHeight, show: false, title: 'MD', ...(process.platform === 'win32' ? { icon: path.join(root, 'assets/icon.ico') } : {}), backgroundColor: '#f8f7f4', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false }, });
  applyWindowBounds(placement.bounds);
  await restoreSession();
  openQueue = queueModule.createOpenQueue({
    canRun: () => (openingInitial || rendererReady) && !busy && !closing && win && !win.isDestroyed(),
    open: async target => { busy = true; try { await openDocument(target, rendererReady); } finally { busy = false; } },
    onError: error => dialog.showErrorBox(t('打开失败'), t(error.message)),
  });
  for (const request of pendingOpenRequests.splice(0)) openQueue.enqueue(request.paths || openArguments(request.argv, request.cwd));
  openingInitial = true; await openQueue.drain(); openingInitial = false;
  if (!documents.size) setDocument({ path: null, content: welcome(), fingerprint: null }, false, false);
  handle('get-settings', () => ({ language: getLocale() }));
  handle('get-app-info', () => ({ version: app.getVersion(), platform: process.platform, arch: process.arch }));
  async function defaultAppAction(callback) {
    try { return await callback(); }
    catch (error) {
      const messages = {
        WINDOWS_DEFAULT_UNSUPPORTED: t('默认打开方式设置目前仅支持 Windows。'),
        WINDOWS_DEFAULT_DEVELOPMENT: t('请在打包后的 MD 程序中设置默认打开方式。'),
        WINDOWS_DEFAULT_REGISTRATION: t('程序或 Windows 路径无效，请从保存的 MD 程序重新启动后重试。'),
      };
      return { error: messages[error.message] || t('无法打开默认应用设置，请稍后重试。'), code: Object.hasOwn(messages, error.message) ? error.message : 'WINDOWS_DEFAULT_FAILED' };
    }
  }
  handle('mac-default-app', createMacDefaultRequest({
    isPackaged: app.isPackaged,
    confirm: async extensions => {
      const result = await dialog.showMessageBox(win, {
        type: 'question', message: t('要将 MD 设为 {extensions} 文件的默认打开应用吗？', { extensions }),
        detail: t('这会影响此类型的所有文件。macOS 可能会再次请求确认。'),
        buttons: [t('取消'), t('设为默认应用')], defaultId: 0, cancelId: 0, noLink: true,
      });
      return result.response === 1;
    },
  }));
  handle('windows-default-app', () => defaultAppAction(() => openWindowsDefaultApps({ isPackaged: app.isPackaged, executablePath: launchContext.executablePath, runtimeExecutablePath: launchContext.runtimeExecutablePath, openExternal: uri => shell.openExternal(uri) })));
  handle('windows-default-settings', () => defaultAppAction(() => openWindowsDefaultSettings({ openExternal: uri => shell.openExternal(uri) })));
  handle('copy-application-path', () => {
    // The renderer cannot provide clipboard text or an executable path.
    try {
      if (!launchContext.executablePath) throw new Error('Invalid launcher path');
      clipboard.writeText(launchContext.executablePath); return { status: 'copied' };
    }
    catch { return { error: t('无法复制程序路径，请稍后重试。'), code: 'WINDOWS_DEFAULT_COPY' }; }
  });
  handle('check-update', async () => {
    try { return await updateChecker.check(); }
    catch (error) {
      const messages = {
        UPDATE_NETWORK: t('无法连接 GitHub，请检查网络后重试。'),
        UPDATE_TIMEOUT: t('检查更新超时，请稍后重试。'),
        UPDATE_RATE_LIMIT: t('GitHub 请求暂时受限，请稍后重试或打开官方下载页。'),
        UPDATE_RESPONSE: t('更新信息格式无效，请稍后重试或打开官方下载页。'),
        UPDATE_HTTP: t('GitHub 暂时无法提供更新信息，请稍后重试。'),
      };
      throw new Error(messages[error.message] || t('检查更新失败，请稍后重试。'));
    }
  });
  handle('open-release-page', async () => {
    try { await shell.openExternal(updateChecker.getReleaseUrl()); return { ok: true }; }
    catch { throw new Error(t('无法打开官方下载页，请检查默认浏览器设置。')); }
  });
  handle('set-language', async language => {
    const saved = await settingsStore.setLanguage(language);
    setLocale(saved.language);
    setApplicationMenu();
    if (doc) updateTitle();
    return saved;
  });
  handle('ready', () => ({ ...payload(), documents: [...documents.values()].map(value => payload(value)), recoveryNotice }));
  handle('session-ready', () => { rendererReady = true; return { ok: true }; });
  handle('checkpoint', checkpoint);
  handle('export-share', async (...args) => {
    try { return await exportShare(...args); } catch (error) {
      if (['EEXIST', 'SHARE_TARGET_CHANGED'].includes(error.code)) throw new Error(t('目标 ZIP 已变化，请重新选择保存位置。'));
      if (error.code === 'SHARE_SOURCE_CHANGED') throw new Error(t('图片在导出期间已变化，请重新导出。'));
      if (error.code === 'SHARE_IMAGE_REWRITE_FAILED') throw new Error(t('无法转换部分图片路径，请检查 Markdown 中的图片引用。'));
      if (error.code === 'SHARE_INVALID_DOCUMENT') throw new Error(t('文档内容无效。'));
      throw error;
    }
  });
  handle('open', () => openDocument()); handle('drop', name => openDocument(name));
  handle('activate', async id => { activateDocument(id); await persistSession(); return { ok: true }; });
  handle('close-tab', closeDocument);
  handle('template', async () => {
    const template = await files.readDocument(path.join(root, getLocale() === 'en' ? 'assets/templates/SKILL.en.md' : 'assets/templates/SKILL.md'));
    setDocument({ path: null, content: template.content, fingerprint: null, suggestedName: 'SKILL.md', skillDocument: true }, true);
    await persistSession();
    return { ok: true };
  });
  handle('new', async () => { setDocument({ path: null, content: '', fingerprint: null }, true); await persistSession(); return { ok: true }; });
  handle('new-mindmap', async () => {
    const mapData = mindmap.createMindmap();
    setDocument({ type: 'mindmap', path: null, content: mindmap.serializeMindmap(mapData), mapData, fingerprint: null, suggestedName: t('未命名导图.mdmap'), namedDraft: true }, true);
    await persistSession();
    return { ok: true };
  });
  handle('mindmap-choose-file', async () => {
    const result = await dialog.showOpenDialog(win, { title: t('关联 Markdown 文件'), properties: ['openFile'], filters: [{ name: t('Markdown 文档'), extensions: ['md', 'markdown'] }] });
    if (result.canceled || !result.filePaths.length) return { canceled: true };
    const target = result.filePaths[0];
    if (!markdownPath(target)) throw new Error(t('请选择 .md 或 .markdown 文件。'));
    await files.readDocument(target);
    return { path: path.resolve(target) };
  });
  handle('mindmap-from-outline', async (id, content) => {
    const record = documents.get(id);
    if (!record || record.type === 'mindmap') throw new Error(t('请先打开 Markdown 文档。'));
    if (typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > 8 * 1024 * 1024) throw new Error(t('Markdown 内容必须是文本。'));
    const { markdownToMindmap } = await import(pathToFileURL(path.join(root, 'src/mindmap-outline.mjs')).href);
    const title = path.parse(record.path || record.suggestedName || t('文档大纲')).name;
    const mapData = markdownToMindmap(content, { title, file: record.path || null });
    const serialized = mindmap.serializeMindmap(mapData);
    if (Buffer.byteLength(serialized, 'utf8') > 8 * 1024 * 1024) throw new Error(t('思维导图内容无效或超过 8 MB。'));
    setDocument({ type: 'mindmap', path: null, content: serialized, mapData, fingerprint: null, suggestedName: title + '.mdmap', namedDraft: true }, true);
    await persistSession(); return { ok: true };
  });
  handle('mindmap-export', async (id, content, options) => {
    const record = documents.get(id);
    if (record?.type !== 'mindmap') throw new Error(t('这个思维导图标签已关闭。'));
    if (typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > 8 * 1024 * 1024) throw new Error(t('思维导图内容无效或超过 8 MB。'));
    const mapData = mindmap.parseMindmap(content);
    const { exportMindmap } = require('./mindmap-export.cjs');
    return exportMindmap(win, mapData, { format: options?.format, preset: options?.preset, scope: options?.scope,
      defaultPath: path.join(record.path ? path.dirname(record.path) : app.getPath('documents'), path.parse(record.path || record.suggestedName || 'MD').name) });
  });
  handle('mindmap-create-file', async (id, content, nodeId) => {
    const record = documents.get(id);
    if (record?.type !== 'mindmap') throw new Error(t('这个思维导图标签已关闭。'));
    if (typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > 8 * 1024 * 1024) throw new Error(t('思维导图内容无效或超过 8 MB。'));
    const mapData = mindmapFiles.resolveMindmapFiles(mindmap.parseMindmap(content), record.path);
    const node = mapData.nodes.find(value => value.id === nodeId);
    if (!node) throw new Error(t('这个节点已不存在。'));
    if (node.file) throw new Error(t('这个节点已关联文件，请先解除关联。'));
    const existing = [...documents.values()].find(value => value.pendingMindmapLink?.mapId === id && value.pendingMindmapLink?.nodeId === nodeId);
    const mapOrigin = { mapId: id, nodeId };
    if (existing) activateDocument(existing.id, true, { mapOrigin });
    else setDocument({ path: null, content: mindmapCreate.nodeMarkdown(node.text), fingerprint: null, suggestedName: mindmapCreate.suggestNodeFileName(node.text), namedDraft: true, pendingMindmapLink: mapOrigin }, true, true, { mapOrigin });
    await persistSession();
    return { ok: true, documentId: doc.id };
  });
  handle('mindmap-open-file', async (id, content, nodeId, created = false) => {
    const record = documents.get(id);
    if (record?.type !== 'mindmap') throw new Error(t('这个思维导图标签已关闭。'));
    if (typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > 8 * 1024 * 1024) throw new Error(t('思维导图内容无效或超过 8 MB。'));
    const mapData = mindmapFiles.resolveMindmapFiles(mindmap.parseMindmap(content), record.path);
    const node = mapData.nodes.find(value => value.id === nodeId);
    if (!node) throw new Error(t('这个节点已不存在。'));
    if (!node.file) throw new Error(t('请先为这个节点关联 Markdown 文件。'));
    if (mindmapFiles.isForeignMapLink(node.file)) throw new Error(t('关联路径来自其他操作系统，请重新关联本机文件。'));
    const headingLink = node.headingPath && { mapId: id, nodeId, file: node.file, headingPath: node.headingPath, headingAnchor: node.headingAnchor };
    try { return await openDocument(node.file, true, created === true, { mapOrigin: { mapId: id, nodeId }, headingLink }); }
    catch (error) { if (error.code === 'ENOENT' || error.code === 'ENOTDIR') throw new Error(t('关联的 Markdown 文件已移动或删除，请重新关联文件。')); throw error; }
  });
  handle('rename', renameDocument);
  handle('save', saveFromTab);
  handle('preview', (id, content) => {
    const record = documents.get(id);
    if (!record || typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > 8 * 1024 * 1024) throw new Error(t('预览内容无效或超过 8 MB。'));
    record.previewContent = content; return { ok: true };
  });
  handle('edit', async (sourceMode = false) => {
    const unsupported = doc.type === 'mindmap' ? [] : helpers.detectUnsupported(doc.content);
    if (unsupported.length && doc.path && !sourceMode) {
      const result = await dialog.showMessageBox(win, { type: 'warning', title: t('编辑副本'), message: t('这份文档包含：{formats}', { formats: unsupported.join(getLocale() === 'en' ? ', ' : '、') }), detail: t('首版不能完整编辑这些格式。继续后可修改显示出来的正文，保存时必须另存副本；原文件会保留。'), buttons: [t('编辑副本'), t('取消')], defaultId: 1, cancelId: 1, noLink: true });
      if (result.response !== 0) return { canceled: true }; doc.copyOnly = true;
    }
    doc.editable = true;
    await persistSession();
    return { ok: true, copyOnly: doc.copyOnly };
  });
  handle('link', async value => { if (!helpers.safeLink(value)) return { error: t('只支持网页或邮件链接。') }; await shell.openExternal(value); return { ok: true }; });
  handle('image', chooseImages);
  handle('import-images', importImages);
  ipcMain.on('moye:dirty', (event, id, value, visualLossy = false) => {
    const record = documents.get(id);
    if (authorized(event) && record) { record.dirty = Boolean(value); if (visualLossy === true && record.type !== 'mindmap') record.copyOnly = true; if (record === doc) updateTitle(); }
  });
  ipcMain.on('moye:content', (event, value) => {
    if (!authorized(event) || (typeof value?.content !== 'string' && typeof value?.error !== 'string')) return;
    const waiter = pending.get(value.id); if (!waiter || waiter.type !== 'content') return;
    clearTimeout(waiter.timer); pending.delete(value.id);
    if (typeof value.error === 'string') waiter.reject(new Error(value.error)); else waiter.resolve({ content: value.content, sourceSafe: value.sourceSafe === true });
  });
  ipcMain.on('moye:close-state', (event, value) => {
    if (!authorized(event)) return;
    const waiter = pending.get(value?.id); if (!waiter || waiter.type !== 'close') return;
    clearTimeout(waiter.timer); pending.delete(value.id);
    if (typeof value.error === 'string') { waiter.reject(new Error(value.error)); return; }
    const states = value.documents;
    if (!Array.isArray(states) || states.length !== documents.size || new Set(states.map(state => state?.id)).size !== documents.size || states.some(state => typeof state?.dirty !== 'boolean' || !documents.has(state.id))) {
      waiter.reject(new Error(t('文档状态未能完整确认，请稍后重试。'))); return;
    }
    try {
      // Older renderers provided dirty flags only; keep their close protocol
      // working while accepting the complete lossless snapshot from this build.
      const complete = states.filter(state => typeof state.draft === 'string' || state.draftTooLarge === true);
      for (const state of states) {
        if (state.draft === undefined && state.draftTooLarge !== true) documents.get(state.id).dirty = state.dirty;
      }
      if (documents.has(value.activeId)) doc = documents.get(value.activeId);
      checkpoint({ documents: complete }).then(waiter.resolve, waiter.reject);
    } catch (error) { waiter.reject(error); }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.on('did-start-loading', () => { rendererReady = false; });
  for (const event of ['move', 'resize', 'maximize', 'unmaximize']) win.on(event, scheduleWindowPlacement);
  win.on('restore', correctWindowPlacement);
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(event, correctWindowPlacement);
  win.on('closed', () => {
    clearTimeout(windowSaveTimer);
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.removeListener(event, correctWindowPlacement);
  });
  win.on('close', event => {
    if (closing) return;
    if (macLifecycle?.hideOnClose(event)) return;
    if (busy) { event.preventDefault(); if (checkpointInProgress) closeAfterCheckpoint = true; else macLifecycle?.cancelQuit(); return; }
    event.preventDefault(); busy = true;
    prepareWindowClose()
      .then(ok => { if (ok) { closing = true; if (macLifecycle) macLifecycle.confirmQuit(); else win.close(); } }).catch(error => dialog.showErrorBox(t('保存失败'), t(error.message))).finally(() => {
        if (!closing) macLifecycle?.cancelQuit();
        busy = false; if (!win.isDestroyed()) { win.webContents.send('moye:closing-canceled'); drainOpenQueue(); }
      });
  });
  await win.loadFile(path.join(root, 'index.html'));
  if (placement.maximized) win.maximize();
  win.show(); scheduleWindowPlacement();
}).catch(error => { console.error(t('MD启动失败'), error); dialog.showErrorBox(t('MD启动失败'), t(error.message)); macLifecycle?.allowQuit(); app.quit(); });
app.on('window-all-closed', () => app.quit());
