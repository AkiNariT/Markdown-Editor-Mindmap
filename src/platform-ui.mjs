export function macShortcutText(value) {
  return value.replace(/Ctrl\+Y\b/g, '⌘+Shift+Z')
    .replace('Ctrl / Shift', '⌘ / Shift')
    .replace(/\bAlt\b/g, 'Option')
    .replace(/Ctrl([+＋])(?!(?:Shift\+)?Tab\b|wheel\b|滚轮)/gi, '⌘$1');
}

export function createPlatformUI({ document, platform }) {
  // Capture only application chrome before any user document is mounted.
  const labels = [...document.querySelectorAll('[data-i18n], [data-i18n-title], [data-i18n-aria-label], .shortcut')];
  const mac = platform === 'darwin';
  function refresh() {
    document.querySelector('.settings-default-app').hidden = platform !== 'win32';
    document.getElementById('mac-default-app').hidden = !mac;
    if (!mac) return;
    for (const node of labels) {
      if (node.hasAttribute('data-i18n') || node.classList.contains('shortcut')) node.textContent = macShortcutText(node.textContent);
      for (const attribute of ['title', 'aria-label']) {
        if (node.hasAttribute(attribute)) node.setAttribute(attribute, macShortcutText(node.getAttribute(attribute)));
      }
    }
  }
  return { refresh };
}

export function createNativeCommandHandler({ document, canAct, actions, history, nativeHistory }) {
  return command => {
    if (typeof command !== 'string' || !canAct()) return false;
    if (command === 'undo' || command === 'redo') {
      const active = document.activeElement;
      const text = active?.closest('input, textarea, [contenteditable="true"]');
      // The shared find bar moves inside the map while searching nodes.
      const inDocument = !text?.closest('#find-bar') && text?.closest('#editor, .source-input, .mindmap-view');
      if (text && !inDocument) { nativeHistory(command); return true; }
      if (document.querySelector('dialog[open]')) return false;
      history(command); return true;
    }
    if (document.querySelector('dialog[open]') || !Object.hasOwn(actions, command)) return false;
    const action = actions[command];
    if (typeof action === 'function') { action(); return true; }
    // A tab change can hide a document control while a menu command is in flight.
    if (!action || action.disabled || action.closest('[hidden]')) return false;
    action.click(); return true;
  };
}
