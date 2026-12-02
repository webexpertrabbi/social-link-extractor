/* A toolbar click is the only entry point: no persistent site access. */
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['extractors.js', 'content.js'] });
  } catch (error) {
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    await chrome.action.setTitle({ tabId: tab.id, title: `Open a supported Studio content page. ${error.message}` });
  }
});

// Capture only the value produced by an explicit Copy Reel ID / Copy Post ID command.
// Never read the user's clipboard or substitute unrelated content/insight IDs.
async function captureReelId() {
  const item = [...document.querySelectorAll('[role="menuitem"], [role="menu"] [role="button"]')]
    .find(el => el.getClientRects().length && /^copy (?:reel|post) id$/i.test(el.textContent.trim()));
  if (!item) return null;
  const type = /reel/i.test(item.textContent) ? 'reel' : 'post';
  return new Promise(resolve => {
    const clipboard = navigator.clipboard;
    const own = clipboard && Object.getOwnPropertyDescriptor(clipboard, 'writeText');
    const ownWrite = clipboard && Object.getOwnPropertyDescriptor(clipboard, 'write');
    const originalExec = document.execCommand;
    let timer, finished = false, patched = false;
    const cleanId = value => /^(?:\d{5,30}|\d{5,30}_\d{5,30})$/.test(String(value).trim()) ? String(value).trim() : null;
    function finish(value) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (patched) {
        if (own) Object.defineProperty(clipboard, 'writeText', own);
        else delete clipboard.writeText;
        if (ownWrite) Object.defineProperty(clipboard, 'write', ownWrite);
        else delete clipboard.write;
      }
      document.execCommand = originalExec;
      document.removeEventListener('copy', onCopy, true);
      resolve(value ? { id: value, type } : null);
    }
    function onCopy(event) {
      queueMicrotask(() => {
        const value = cleanId(event.clipboardData?.getData('text/plain'));
        if (value) finish(value);
      });
    }
    try {
      if (clipboard) {
        const write = clipboard.writeText.bind(clipboard);
        Object.defineProperty(clipboard, 'writeText', { configurable: true, value(value) {
          const id = cleanId(value);
          if (id) { finish(id); return Promise.resolve(); }
          return write(value);
        } });
        if (typeof clipboard.write === 'function') {
          const write = clipboard.write.bind(clipboard);
          Object.defineProperty(clipboard, 'write', { configurable: true, value(items) {
            Promise.resolve(items?.[0]?.getType?.('text/plain')).then(blob => blob?.text()).then(value => {
              const id = cleanId(value);
              if (id) finish(id);
            }).catch(() => {});
            return write(items);
          } });
        }
        patched = true;
      }
      document.execCommand = function(command, ...args) {
        if (String(command).toLowerCase() === 'copy') {
          const active = document.activeElement;
          const value = active && /^(TEXTAREA|INPUT)$/.test(active.tagName)
            ? active.value.substring(active.selectionStart || 0, active.selectionEnd ?? active.value.length)
            : window.getSelection()?.toString();
          const id = cleanId(value);
          if (id) { finish(id); return true; }
        }
        return originalExec.call(document, command, ...args);
      };
      document.addEventListener('copy', onCopy, true);
      timer = setTimeout(() => finish(null), 2200);
      item.click();
    } catch { finish(null); }
  });
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'DS_CAPTURE_REEL' || sender.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab?.id) return;
  const url = new URL(sender.url);
  if (url.hostname !== 'business.facebook.com' || !url.pathname.startsWith('/latest/posts/published_posts')) return;
  chrome.scripting.executeScript({ target: { tabId: sender.tab.id }, world: 'MAIN', func: captureReelId })
    .then(result => respond(result[0]?.result ?? null))
    .catch(() => respond(null));
  return true;
});
