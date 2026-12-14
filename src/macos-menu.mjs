export function updateMacMenuForDocument(menu, documentType) {
  for (const name of ['outline-to-mindmap', 'view-render', 'view-source', 'view-compare']) {
    menu.getMenuItemById('md-' + name).enabled = documentType !== 'mindmap';
  }
}

export function createMacMenuTemplate({ t, dispatch }) {
  const command = (name, label, accelerator) => ({
    id: 'md-' + name, label: t(label), ...(accelerator ? { accelerator } : {}), click: () => dispatch(name),
  });
  const role = (name, label) => ({ role: name, label: t(label) });
  const separator = () => ({ type: 'separator' });
  return [
    { label: 'MD', submenu: [
      role('about', '关于 MD'), separator(), command('settings', '设置', 'Command+,'),
      command('check-updates', '检查更新'), separator(),
      role('hide', '隐藏 MD'), role('hideOthers', '隐藏其他'), role('unhide', '显示全部'), separator(), role('quit', '退出 MD'),
    ] },
    { label: t('文件'), submenu: [
      command('new', '新建', 'Command+N'), command('new-mindmap', '新建思维导图'), command('skill-template', 'SKILL 模板'),
      command('open', '打开', 'Command+O'),
      separator(), command('save', '保存', 'Command+S'), command('save-as', '另存为', 'Command+Shift+S'),
      command('rename', '命名或重命名…'),
      separator(), command('outline-to-mindmap', '标题转导图'), command('share-project', '导出可编辑分享包…'),
      separator(), command('close-tab', '关闭标签', 'Command+W'),
    ] },
    { label: t('编辑'), submenu: [
      command('undo', '撤销', 'Command+Z'), command('redo', '重做', 'Command+Shift+Z'), separator(),
      role('cut', '剪切'), role('copy', '复制'), role('paste', '粘贴'), role('selectAll', '全选'),
      separator(), command('find', '查找…', 'Command+F'),
    ] },
    { label: t('视图'), submenu: [
      command('mode', '切换阅读与编辑', 'Command+Shift+E'),
      separator(), command('view-render', '正文'), command('view-source', '源码'), command('view-compare', '对照'),
      separator(), command('zoom-in', '放大文档', 'Command+='), command('zoom-out', '缩小文档', 'Command+-'),
      command('zoom-reset', '恢复 100%', 'Command+0'),
    ] },
    { label: t('窗口'), role: 'windowMenu', submenu: [role('minimize', '最小化'), role('zoom', '缩放窗口'), separator(), role('front', '前置全部窗口')] },
    { label: t('帮助'), role: 'help', submenu: [command('help', '使用帮助')] },
  ];
}
