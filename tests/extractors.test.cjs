const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const source = fs.readFileSync('extractors.js', 'utf8');
function setup(html = '', url = 'https://www.tiktok.com/tiktokstudio/content') {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only' });
  dom.window.eval(source);
  return { dom, E: dom.window.DSExtract };
}
test('routes are restricted to the requested studio pages', () => {
  const { E } = setup();
  assert.equal(E.platform('https://studio.youtube.com/channel/abc/videos/upload'), 'youtube');
  assert.equal(E.platform('https://business.facebook.com/latest/posts/published_posts/?asset_id=123'), 'facebook');
  assert.equal(E.platform('https://business.facebook.com/latest/posts/drafts'), null);
  assert.equal(E.platform('https://www.tiktok.com/@creator'), null);
  assert.equal(E.platform('https://studio.youtube.com.evil.test/channel/x/videos/upload'), null);
});
test('canonical links retain exact long IDs and remove tracking', () => {
  const { E } = setup();
  assert.equal(E.canonical('/@creator/video/7000000000000000001?lang=en', 'tiktok'), 'https://www.tiktok.com/@creator/video/7000000000000000001');
  assert.equal(E.canonical('https://studio.youtube.com/video/wkFi3BlB97c/edit', 'youtube'), 'https://youtu.be/wkFi3BlB97c');
  assert.equal(E.canonical('https://www.youtube.com/watch?v=wkFi3BlB97c&feature=share', 'youtube'), 'https://youtu.be/wkFi3BlB97c');
  assert.equal(E.canonical('https://www.facebook.com/reel/1234567890123456/?foo=bar', 'facebook'), 'https://www.facebook.com/reel/1234567890123456');
  assert.equal(E.canonical('https://business.facebook.com/latest/insights/object_insights/?content_id=1987548929329582', 'facebook'), null);
  assert.equal(E.canonical('https://evil.test/reel/1234567890123456', 'facebook'), null);
});
const row = (privacy, title = 'Example', stage = 'Dec 2, 10:00 AM') => `<div data-tt="components_RowLayout_FlexRow"><div data-tt="components_PostInfoCell_FlexColumn"><a href="/@creator/video/7000000000000000001">${title}</a><span data-tt="components_PublishStageLabel_TUXText">${stage}</span></div><button data-tt="components_PrivacyCell_TUXButton"><div>${privacy}</div></button></div>`;
test('TikTok excludes Only me, scheduled posts and unknown privacy without interpreting titles', () => {
  const { E } = setup(row('Only me') + row('Everyone', 'Only me') + row('Friends') + row('Unknown') + row('Everyone', 'Scheduled tips', 'Scheduled'));
  assert.deepEqual(Array.from(E.rows('tiktok'), el => E.eligible(el, 'tiktok')), [false, true, true, null, false]);
});
test('YouTube finds and deduplicates links inside each video row', () => {
  const { E } = setup('<ytcp-video-row><a href="/video/wkFi3BlB97c/edit">Title</a><a href="https://youtu.be/wkFi3BlB97c">View</a></ytcp-video-row>', 'https://studio.youtube.com/channel/abc/videos/upload');
  assert.deepEqual(Array.from(E.links(E.rows('youtube')[0], 'youtube')), ['https://youtu.be/wkFi3BlB97c']);
});
test('supplied TikTok HTML extracts the exact ID and accepts Everyone', () => {
  const { E } = setup(fs.readFileSync('tests/fixtures/tiktok.html', 'utf8'));
  const rows = E.rows('tiktok');
  assert.equal(rows.length, 1);
  assert.equal(E.eligible(rows[0], 'tiktok'), true);
  assert.deepEqual(Array.from(E.links(rows[0], 'tiktok')), ['https://www.tiktok.com/@examplecreator/video/7000000000000000001']);
});

function captureSetup(mode) {
  const html = fs.readFileSync('tests/fixtures/facebook-menu.html', 'utf8');
  const { dom } = setup(html, 'https://business.facebook.com/latest/posts/published_posts/');
  const w = dom.window;
  w.chrome = { action: { onClicked: { addListener() {} } }, runtime: { onMessage: { addListener() {} } } };
  const writes = [];
  const clipboard = { writeText: async value => writes.push(value) };
  Object.defineProperty(w.navigator, 'clipboard', { value: clipboard });
  w.document.execCommand = () => false;
  const oldWrite = clipboard.writeText, oldExec = w.document.execCommand;
  const item = [...w.document.querySelectorAll('[role="menuitem"]')].find(el => el.textContent.trim() === 'Copy Reel ID');
  item.getClientRects = () => [1];
  item.onclick = () => {
    if (mode === 'modern') w.navigator.clipboard.writeText('1234567890123456');
    if (mode === 'legacy') {
      const input = w.document.createElement('textarea'); input.value = '1234567890123456';
      w.document.body.append(input); input.focus(); input.select(); w.document.execCommand('copy'); input.remove();
    }
    if (mode === 'throw') throw new Error('Site error');
  };
  w.eval(fs.readFileSync('background.js', 'utf8') + '\nglobalThis.testCapture = captureReelId;');
  return { w, clipboard, oldWrite, oldExec, writes };
}
for (const mode of ['modern', 'legacy']) test(`Facebook ${mode} copy captures the reel ID and restores APIs`, async () => {
  const s = captureSetup(mode);
  assert.deepEqual(JSON.parse(JSON.stringify(await s.w.testCapture())), { id: '1234567890123456', type: 'reel' });
  assert.equal(s.clipboard.writeText, s.oldWrite);
  assert.equal(s.w.document.execCommand, s.oldExec);
  assert.deepEqual(s.writes, []);
});
test('Facebook capture times out without reading an existing clipboard value', async () => {
  const s = captureSetup('none');
  assert.equal(await s.w.testCapture(), null);
  assert.equal(s.clipboard.writeText, s.oldWrite);
  assert.equal(s.w.document.execCommand, s.oldExec);
});
test('Facebook Copy Post ID captures a page_post ID without mislabelling it a reel', async () => {
  const s = captureSetup('none');
  const item = [...s.w.document.querySelectorAll('[role="menuitem"]')].find(el => el.textContent.trim() === 'Copy Reel ID');
  item.textContent = 'Copy Post ID';
  item.onclick = () => s.w.navigator.clipboard.writeText('100000000000001_1234567890123456');
  assert.deepEqual(JSON.parse(JSON.stringify(await s.w.testCapture())), { id: '100000000000001_1234567890123456', type: 'post' });
  s.w.close();
});

async function runPanel(html, url, configure = () => {}) {
  const { dom } = setup(html, url);
  const w = dom.window;
  const copied = [];
  Object.defineProperty(w.navigator, 'clipboard', { configurable: true, value: { writeText: async value => copied.push(value) } });
  Object.defineProperty(w.document, 'hidden', { value: false });
  Object.defineProperty(w.document, 'scrollingElement', { value: w.document.documentElement });
  w.HTMLElement.prototype.scrollTo = function() {};
  w.HTMLElement.prototype.scrollBy = function() {};
  w.HTMLElement.prototype.scrollIntoView = function() {};
  w.scrollBy = function() {};
  w.HTMLElement.prototype.getClientRects = function() { return [1]; };
  const realTimeout = w.setTimeout.bind(w);
  w.setTimeout = fn => realTimeout(fn, 0);
  configure(w);
  w.eval(fs.readFileSync('content.js', 'utf8'));
  const panel = w.document.getElementById('ds-social-link-extractor').shadowRoot;
  for (let i = 0; i < 200 && panel.getElementById('again').hidden; i++) await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(panel.getElementById('again').hidden, false, 'scan must finish');
  return { w, panel, copied };
}
test('one-click TikTok scan copies public links and excludes private rows', async () => {
  const html = row('Everyone') + row('Only me').replaceAll('7000000000000000001', '7714551540622871830');
  const { panel, copied, w } = await runPanel(html, 'https://www.tiktok.com/tiktokstudio/content');
  assert.deepEqual(copied, ['https://www.tiktok.com/@creator/video/7000000000000000001']);
  assert.match(panel.getElementById('status').textContent, /^Copied/);
  w.close();
});
test('TikTok keeps collecting when a nested list loads more rows on scroll', async () => {
  const html = `<div id="list">${row('Everyone')}</div>`;
  const { copied, w } = await runPanel(html, 'https://www.tiktok.com/tiktokstudio/content', w => {
    const list = w.document.getElementById('list');
    Object.defineProperty(list, 'scrollHeight', { value: 2000 });
    Object.defineProperty(list, 'clientHeight', { value: 500 });
    list.scrollBy = function() {
      if (this.scrollTop) return;
      this.scrollTop = 500;
      this.insertAdjacentHTML('beforeend', row('Everyone').replaceAll('7000000000000000001', '7714551540622871831'));
    };
  });
  assert.equal(copied.length, 1);
  assert.match(copied[0], /7000000000000000001/);
  assert.match(copied[0], /7714551540622871831/);
  w.close();
});
test('one-click YouTube scan follows Next page and copies a deduplicated combined list', async () => {
  const html = '<ytcp-video-row><a href="/video/wkFi3BlB97c/edit">First video</a></ytcp-video-row><button id="navigate-after">Next page</button>';
  const { copied, w } = await runPanel(html, 'https://studio.youtube.com/channel/abc/videos/upload', w => {
    w.document.getElementById('navigate-after').onclick = function() {
      w.document.querySelector('ytcp-video-row').innerHTML = '<a href="/video/abcdefghijk/edit">Second video</a>';
      this.disabled = true;
    };
  });
  assert.deepEqual(copied, ['https://youtu.be/wkFi3BlB97c\nhttps://youtu.be/abcdefghijk']);
  w.close();
});
test('Facebook scan opens the three-dot control beside Boost and copies the reel URL', async () => {
  const html = '<div role="row"><div>Reel · Published</div><div><button>Boost</button><button id="dots" aria-label="">⋯</button></div></div>';
  const url = 'https://business.facebook.com/latest/posts/published_posts/?business_id=1&asset_id=2';
  const { copied, w, panel } = await runPanel(html, url, w => {
    w.chrome = { runtime: { sendMessage: async () => ({ id: '1234567890123456', type: 'reel' }) } };
    w.document.getElementById('dots').onclick = () => {
      const menu = w.document.createElement('div');
      menu.setAttribute('role', 'menu');
      menu.innerHTML = '<div role="menuitem">Copy Reel ID</div>';
      w.document.body.append(menu);
      w.history.replaceState({}, '', '?business_id=1&asset_id=2&tab=reels');
    };
  });
  assert.deepEqual(copied, ['https://www.facebook.com/reel/1234567890123456']);
  assert.equal(panel.getElementById('count').textContent, '1 links');
  w.close();
});
test('Facebook video post uses its page and post ID for a permalink', async () => {
  const html = '<div role="row"><div>Video · Published</div><div><button>Boost</button><button id="dots">⋯</button></div></div>';
  const url = 'https://business.facebook.com/latest/posts/published_posts/?asset_id=100000000000001';
  const { copied, w } = await runPanel(html, url, w => {
    w.chrome = { runtime: { sendMessage: async () => ({ id: '1234567890123456', type: 'post' }) } };
    w.document.getElementById('dots').onclick = () => {
      const item = w.document.createElement('div'); item.setAttribute('role', 'menuitem'); item.textContent = 'Copy Post ID'; w.document.body.append(item);
    };
  });
  assert.deepEqual(copied, ['https://www.facebook.com/permalink.php?story_fbid=1234567890123456&id=100000000000001']);
  w.close();
});
test('Facebook reads only a changed clipboard ID after the Copy Reel ID command', async () => {
  const html = '<div role="row"><div>Reel · Published</div><div><button>Boost</button><button id="dots">⋯</button></div></div>';
  const url = 'https://business.facebook.com/latest/posts/published_posts/?asset_id=100000000000001';
  const { panel, w } = await runPanel(html, url, w => {
    let clipboard = 'previous private clipboard text';
    Object.defineProperty(w.navigator, 'clipboard', { value: {
      readText: async () => clipboard,
      writeText: async value => { clipboard = value; }
    } });
    w.chrome = { runtime: { sendMessage: async () => {
      clipboard = '1234567890123456';
      return null;
    } } };
    w.document.getElementById('dots').onclick = () => {
      const item = w.document.createElement('div'); item.setAttribute('role', 'menuitem'); item.textContent = 'Copy Reel ID'; w.document.body.append(item);
    };
  });
  assert.match(panel.getElementById('results').value, /1234567890123456/);
  w.close();
});
