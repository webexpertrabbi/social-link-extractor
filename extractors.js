(() => {
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const text = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  function platform(href) {
    const url = new URL(href);
    if (url.hostname === 'studio.youtube.com' && /^\/channel\/[^/]+\/videos(?:\/|$)/.test(url.pathname)) return 'youtube';
    if (url.hostname === 'www.tiktok.com' && /^\/tiktokstudio\/content\/?$/.test(url.pathname)) return 'tiktok';
    if (url.hostname === 'business.facebook.com' && url.pathname.startsWith('/latest/posts/published_posts')) return 'facebook';
    return null;
  }
  function canonical(href, kind, base = location.href) {
    try {
      const u = new URL(href, base);
      if (!['https:', 'http:'].includes(u.protocol)) return null;
      let id;
      if (kind === 'youtube') {
        if (u.hostname === 'studio.youtube.com') id = u.pathname.match(/^\/video\/([\w-]{11})(?:\/|$)/)?.[1];
        else if (['youtube.com', 'www.youtube.com'].includes(u.hostname)) id = u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|live)\/([\w-]{11})\/?$/)?.[1];
        else if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
        return /^[\w-]{11}$/.test(id || '') ? `https://youtu.be/${id}` : null;
      }
      if (kind === 'tiktok' && ['www.tiktok.com', 'tiktok.com'].includes(u.hostname)) {
        const match = u.pathname.match(/^\/@([^/]+)\/video\/(\d+)\/?$/);
        return match ? `https://www.tiktok.com/@${match[1]}/video/${match[2]}` : null;
      }
      if (kind === 'facebook' && ['www.facebook.com', 'facebook.com', 'business.facebook.com'].includes(u.hostname)) {
        id = u.pathname.match(/^\/reel\/(\d+)\/?$/)?.[1];
        return id ? `https://www.facebook.com/reel/${id}` : null;
      }
    } catch { /* Ignore malformed URLs. */ }
    return null;
  }
  function rows(kind, root = document) {
    if (kind === 'youtube') return all('ytcp-video-row', root);
    if (kind === 'tiktok') return all('[data-tt="components_RowLayout_FlexRow"]', root);
    return all('[role="row"], tbody tr', root).filter(el => !el.querySelector('[role="columnheader"], th'));
  }
  function eligible(row, kind) {
    if (kind !== 'tiktok') return true;
    const stage = text(row.querySelector('[data-tt="components_PublishStageLabel_TUXText"]'));
    if (/draft|scheduled|processing|uploading|খসড়া|নির্ধারিত/i.test(stage)) return false;
    // Check the privacy cell, never the title (a title may contain "Only me").
    const cells = all('[data-tt]', row).filter(el => /(?:Privacy|Visibility|Audience)/i.test(el.getAttribute('data-tt')));
    const labels = cells.length ? cells.map(text) : all('span', row)
      .filter(el => !el.closest('[data-tt="components_PostInfoCell_FlexColumn"]')).map(text);
    if (labels.some(value => /^(?:Only me|Private|শুধু আমি|শুধুমাত্র আমি)$/i.test(value))) return false;
    return labels.some(value => /^(?:Everyone|Public|Friends|Followers|সকলে|সবাই|বন্ধুরা)$/i.test(value)) ? true : null;
  }
  function links(row, kind) {
    return [...new Set(all('a[href]', row).map(a => canonical(a.getAttribute('href'), kind)).filter(Boolean))];
  }
  globalThis.DSExtract = { all, text, platform, canonical, rows, eligible, links };
})();
