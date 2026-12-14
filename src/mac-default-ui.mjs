export function createMacDefaultUI({ document, api, t, canAct = () => true }) {
  const status = document.getElementById('mac-default-status');
  const buttons = ['markdown', 'mindmap'].map(kind => document.getElementById('mac-default-' + kind));
  let locked = false, busy = false, result = '', extensions = '';

  function refreshLanguage() {
    for (const button of buttons) button.disabled = locked || busy;
    if (busy) status.textContent = t('正在等待 macOS 确认…');
    else if (result === 'confirmed') status.textContent = t('已将 MD 设为 {extensions} 的默认打开应用。', { extensions });
    else if (result === 'canceled') status.textContent = t('已取消设置。');
    else if (result) status.textContent = t('无法确认 {extensions} 的默认应用，请在 Finder 中手动设置。', { extensions });
    else status.textContent = '';
  }

  async function request(kind) {
    if (locked || busy || !canAct()) return;
    busy = true;
    extensions = kind === 'markdown' ? '.md / .markdown' : '.mdmap';
    refreshLanguage();
    try {
      result = (await api.setMacDefaultApp(kind))?.status || 'unconfirmed';
    } catch {
      result = 'unconfirmed';
    } finally {
      busy = false;
      refreshLanguage();
    }
  }

  buttons[0].addEventListener('click', () => request('markdown'));
  buttons[1].addEventListener('click', () => request('mindmap'));
  return { refreshLanguage, setLocked(value) { locked = value; refreshLanguage(); } };
}
