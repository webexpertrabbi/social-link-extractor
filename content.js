(() => {
  if (globalThis.__dsSocialPanel) { globalThis.__dsSocialPanel.focus(); return; }
  const E = globalThis.DSExtract;
  const kind = E.platform(location.href);
  const startUrl = location.href;
  const host = document.createElement('div');
  host.id = 'ds-social-link-extractor';
  host.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;max-width:calc(100vw - 24px)';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>
    :host{all:initial}*{box-sizing:border-box}section{font:14px/1.5 system-ui,sans-serif;color:#e8edf7;background:#101b30;width:380px;max-width:calc(100vw - 24px);padding:22px;border:1px solid #35435f;border-radius:18px;box-shadow:0 16px 60px #0006}header{display:flex;gap:12px;align-items:center}.logo{font-weight:900;background:#54e0bf;color:#102236;border-radius:12px;padding:10px}h1{font-size:17px;margin:0}small{color:#aebbd0}p{margin:16px 0}textarea{width:100%;height:160px;resize:vertical;border:1px solid #42506c;border-radius:8px;background:#0a1323;color:#dce8ff;padding:10px;font:12px/1.6 monospace}button{border:0;border-radius:8px;padding:9px 12px;cursor:pointer;font-weight:650;background:#54e0bf;color:#102236}button:disabled{opacity:.45;cursor:default}.secondary{background:#293952;color:#e8edf7}.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}#close{margin-left:auto;padding:4px 9px}#status{min-height:42px}#count{font-size:24px;font-weight:750;margin-top:16px}footer{margin-top:14px;font-size:11px;color:#aebbd0}button:focus-visible,textarea:focus{outline:2px solid #fff;outline-offset:3px}
    </style><section aria-label="DS Social Link Extractor"><header><div class="logo">DS</div><div><h1>Social Link Extractor</h1><small>DevStack IT Solutions</small></div><button class="secondary" id="close" aria-label="Close">×</button></header>
    <div id="count">0 links</div><p id="status" role="status" aria-live="polite">Starting…</p><textarea id="results" aria-label="Collected video links" readonly placeholder="Collected links appear here"></textarea>
    <div class="actions"><button id="copy" disabled>Copy links</button><button id="save" class="secondary" disabled>Save .txt</button><button id="stop" class="secondary">Stop</button><button id="again" class="secondary" hidden>Scan again</button><button id="manual" class="secondary" ${kind === 'facebook' ? '' : 'hidden'}>Capture manually</button></div><p id="diagnostics" hidden></p><footer>Current filters apply • Keep this tab open during collection.<br>Links stay in this tab. No server uploads.</footer></section>`;
  document.documentElement.append(host);
  const $ = id => shadow.getElementById(id);
  globalThis.__dsSocialPanel = { focus: () => $('copy').focus() };
  const found = new Set(), seen = new Set(), skipped = new Set();
  const stats = { rows: 0, videos: 0, menus: 0, copyCommands: 0, ids: 0 };
  let stopped = false, running = false;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = el => !!el?.getClientRects().length;
  const enabled = el => el && !el.disabled && !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true';
  const active = () => {
    if (stopped || E.platform(location.href) !== kind) return false;
    if (kind !== 'facebook') return location.href === startUrl;
    const current = new URL(location.href), original = new URL(startUrl);
    return ['business_id', 'asset_id'].every(key => current.searchParams.get(key) === original.searchParams.get(key));
  };
  function update() {
    $('results').value = [...found].join('\n');
    $('count').textContent = `${found.size} links`;
    $('copy').disabled = $('save').disabled = !found.size;
  }
  function add(url) { if (url) found.add(url); update(); }
  async function copy() {
    if (!found.size) return false;
    try { await navigator.clipboard.writeText([...found].join('\n')); return true; }
    catch {
      $('results').focus(); $('results').select();
      try { return document.execCommand('copy'); } catch { return false; }
    }
  }
  $('copy').onclick = async () => { $('status').textContent = await copy() ? `${found.size} links copied.` : 'Select the links and press Ctrl+C to copy.'; };
  $('save').onclick = () => {
    const url = URL.createObjectURL(new Blob([[...found].join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `ds-${kind || 'social'}-links.txt`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $('stop').onclick = () => { stopped = true; $('status').textContent = 'Stopping…'; };
  $('close').onclick = () => { stopped = true; host.remove(); if (!running) delete globalThis.__dsSocialPanel; };
  $('again').onclick = () => { if (!running) run(); };
  $('manual').onclick = async () => {
    if (running) { $('status').textContent = 'Wait for the scan to finish, then start manual capture.'; return; }
    let previous;
    try { previous = await navigator.clipboard.readText(); }
    catch { $('status').textContent = 'Chrome clipboard access is unavailable. Reload the extension and allow its clipboard permission.'; return; }
    $('manual').disabled = true;
    $('status').textContent = 'For 60 seconds, open a Reel’s … menu and click Copy Reel ID. Each new ID will be added here.';
    let ticks = 0;
    const poll = setInterval(async () => {
      if (!host.isConnected || ++ticks >= 120) {
        clearInterval(poll); $('manual').disabled = false;
        if (host.isConnected) $('status').textContent = `Manual capture ended. ${found.size} links collected.`;
        return;
      }
      try {
        const current = await navigator.clipboard.readText();
        if (current !== previous) {
          previous = current;
          if (/^\d{5,30}$/.test(current.trim())) {
            add(`https://www.facebook.com/reel/${current.trim()}`);
            $('status').textContent = `${found.size} Reel links collected. Continue using Copy Reel ID.`;
          }
        }
      } catch { clearInterval(poll); $('manual').disabled = false; }
    }, 500);
  };
  function showDiagnostics() {
    if (kind !== 'facebook') return;
    $('diagnostics').hidden = false;
    $('diagnostics').textContent = `Facebook scan: ${stats.rows} rows, ${stats.videos} video rows, ${stats.menus} menus opened, ${stats.copyCommands} copy commands found, ${stats.ids} IDs captured.`;
  }

  function menuItem() {
    return E.all('[role="menuitem"], [role="menu"] [role="button"]').find(el => visible(el) && /^copy (?:reel|post) id$/i.test(E.text(el)));
  }
  async function capture() {
    const selectedType = /reel/i.test(E.text(menuItem())) ? 'reel' : 'post';
    let before = null;
    try { before = await navigator.clipboard.readText(); } catch { /* Interception remains available. */ }
    try {
      let result = await chrome.runtime.sendMessage({ type: 'DS_CAPTURE_REEL' });
      if (!result?.id && before !== null) {
        const after = await navigator.clipboard.readText();
        if (after !== before) result = { id: after.trim(), type: selectedType };
      }
      if (/^(?:\d{5,30}|\d{5,30}_\d{5,30})$/.test(result?.id || '')) {
        if (result.type === 'reel' && /^\d+$/.test(result.id)) add(`https://www.facebook.com/reel/${result.id}`);
        else if (result.type === 'post') {
          const parts = result.id.split('_');
          const pageId = parts.length === 2 ? parts[0] : new URL(location.href).searchParams.get('asset_id');
          const postId = parts.at(-1);
          if (/^\d{5,30}$/.test(pageId || '')) add(`https://www.facebook.com/permalink.php?story_fbid=${postId}&id=${pageId}`);
          else return false;
        } else return false;
        return true;
      }
    } catch { /* Report as unresolved below. */ }
    return false;
  }
  function closeMenu() {
    const target = document.activeElement || document.body;
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true }));
  }
  function facebookMenuButton(row) {
    const buttons = E.all('button, [role="button"]', row).filter(enabled);
    const named = buttons.find(el => /^(?:more|more options|actions|options|আরও|অপশন|…|⋯|\.\.\.)$/i.test(
      [el.getAttribute('aria-label'), el.getAttribute('title'), E.text(el)].filter(Boolean).join(' ').trim()));
    if (named) return named;
    // Business Suite renders the three-dot control as an unnamed button beside Boost.
    const boost = buttons.find(el => /^(?:boost|boost post)$/i.test(E.text(el)));
    if (!boost) return null;
    const group = boost.parentElement;
    const siblings = group && buttons.filter(el => el !== boost && el.parentElement === group && !E.text(el).trim());
    if (siblings?.length === 1) return siblings[0];
    const boostRect = boost.getBoundingClientRect();
    const adjacent = buttons.filter(el => {
      if (el === boost || E.text(el).trim()) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.width <= 60 && Math.abs(rect.top - boostRect.top) < 12 && rect.left >= boostRect.right && rect.left - boostRect.right < 30;
    });
    return adjacent.length === 1 ? adjacent[0] : null;
  }
  async function scanRows() {
    const list = E.rows(kind);
    if (kind === 'facebook') stats.rows = Math.max(stats.rows, list.length);
    for (const row of list) {
      if (!active()) break;
      const urls = E.links(row, kind);
      const key = urls.join('|') || E.text(row) + E.all('a[href]', row).map(a => a.getAttribute('href')).join('|');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const eligibility = E.eligible(row, kind);
      if (eligibility === false) continue;
      if (eligibility === null) { skipped.add(key); continue; }
      if (urls.length) { urls.forEach(add); continue; }
      if (kind !== 'facebook') { skipped.add(key); continue; }
      if (!/(?:^|\s)(?:Reel|Video)(?:\s|$)/i.test(E.text(row))) continue;
      stats.videos++;
      const button = facebookMenuButton(row);
      if (!button) { skipped.add(key); continue; }
      row.scrollIntoView({ block: 'nearest' });
      button.click();
      stats.menus++;
      for (let n = 0; n < 12 && active() && !menuItem(); n++) await wait(150);
      if (!active()) { closeMenu(); break; }
      if (menuItem()) stats.copyCommands++;
      if (!menuItem() || !(await capture())) skipped.add(key);
      else stats.ids++;
      closeMenu();
      await wait(150);
    }
    return list;
  }
  function nextButton() {
    const selectors = kind === 'youtube' ? '#navigate-after, [aria-label="Next page"]' : '[aria-label="Next page"], [title="Next page"], [data-tt*="Pagination"] button, [data-tt*="Pagination"] [role="button"]';
    return E.all(selectors).find(el => visible(el) && enabled(el) && (el.id === 'navigate-after' || /next|পরবর্তী/i.test(`${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''} ${E.text(el)}`)));
  }
  function scrollArea(list) {
    let node = list[0]?.parentElement;
    while (node && node !== document.body) {
      if (node.scrollHeight > node.clientHeight + 10 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
      node = node.parentElement;
    }
    return document.scrollingElement;
  }
  function scrollCandidates(list) {
    const candidates = [];
    let node = list.at(-1)?.parentElement;
    while (node && node !== document.documentElement) {
      if (node !== host && !host.contains(node) && node.scrollHeight > node.clientHeight + 10) candidates.push(node);
      node = node.parentElement;
    }
    for (const root of [document.scrollingElement, document.body, document.documentElement]) {
      if (root && !candidates.includes(root)) candidates.push(root);
    }
    return candidates;
  }
  async function advanceScroll(list) {
    const last = list.at(-1);
    const previousBottom = last?.getBoundingClientRect().bottom;
    const candidates = scrollCandidates(list);
    const positions = candidates.map(el => el.scrollTop);
    // scrollIntoView also handles nested and virtualized lists that do not expose overflow: auto.
    last?.scrollIntoView({ block: 'end', inline: 'nearest' });
    for (const el of candidates) {
      if (el.scrollHeight > el.clientHeight + 10) {
        el.scrollBy({ top: Math.max(350, el.clientHeight * 0.8), behavior: 'instant' });
      }
    }
    window.scrollBy(0, Math.max(350, window.innerHeight * 0.8));
    await wait(1300);
    return candidates.some((el, i) => Math.abs(el.scrollTop - positions[i]) > 2) ||
      (last && Math.abs(last.getBoundingClientRect().bottom - previousBottom) > 2);
  }
  async function run() {
    if (!kind) {
      $('status').textContent = 'Open YouTube Studio → Content, TikTok Studio → Posts, or Meta Business Suite → Content → Published posts.';
      $('stop').hidden = true; return;
    }
    stopped = false; running = true; seen.clear(); skipped.clear(); found.clear();
    Object.keys(stats).forEach(key => { stats[key] = 0; }); showDiagnostics(); update();
    $('stop').hidden = false; $('again').hidden = true;
    let reason = 'No more loaded rows detected; check the site total before treating this as a full export.';
    let idle = 0;
    const started = Date.now();
    try {
      if (kind === 'facebook' && menuItem()) { await capture(); closeMenu(); }
      const first = E.rows(kind);
      scrollArea(first)?.scrollTo({ top: 0, behavior: 'instant' });
      await wait(500);
      for (let step = 0; step < 500 && active(); step++) {
        if (document.hidden) { reason = 'Paused export ended because this tab is hidden. Return here and scan again.'; break; }
        if (Date.now() - started > 8 * 60 * 1000) { reason = 'Time limit reached; results are partial. Continue from the current page.'; break; }
        $('status').textContent = `Collecting ${kind}… ${found.size} links. Scrolling and checking pages.`;
        const before = seen.size;
        const list = await scanRows();
        if (!active()) break;
        const moved = await advanceScroll(list);
        idle = seen.size === before && !moved ? idle + 1 : 0;
        if (idle >= 4) {
          const next = nextButton();
          if (!next) break;
          const signature = E.rows(kind).map(E.text).join('|');
          next.click();
          let changed = false;
          for (let n = 0; n < 30 && active(); n++) {
            await wait(250);
            const current = E.rows(kind).map(E.text).join('|');
            if (current && current !== signature) { changed = true; break; }
          }
          if (!changed) { reason = 'Next page did not load; results are partial.'; break; }
          scrollArea(E.rows(kind))?.scrollTo({ top: 0, behavior: 'instant' });
          idle = 0;
        }
        if (step === 499) reason = 'Scan limit reached; results are partial.';
      }
      if (!active()) reason = 'Stopped or page changed; results are partial.';
      const copied = found.size && host.isConnected ? await copy() : false;
      $('status').textContent = `${found.size ? (copied ? 'Copied. ' : 'Use Copy links. ') : 'No links found. '}${reason}${skipped.size ? ` ${skipped.size} rows need checking (unknown privacy, no link or no supported reel menu).` : ''}`;
      showDiagnostics();
    } catch (error) {
      $('status').textContent = `Collection stopped: ${error.message}. Collected links are still available.`;
    } finally {
      running = false; $('stop').hidden = true; $('again').hidden = false;
      if (!host.isConnected) delete globalThis.__dsSocialPanel;
    }
  }
  run();
})();
