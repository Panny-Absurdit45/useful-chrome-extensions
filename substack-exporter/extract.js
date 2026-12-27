// Injected into the post page: must stay self-contained.
// Returns the post as a tree of allowed tags only (strings and {t, c, href, src, alt}).
function extractPost() {
  const body = document.querySelector('.available-content .body.markup, .body.markup, .available-content, .post-body');
  if (!body) return { error: 'No Substack post on this page.' };

  const ALLOWED = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
    'em', 'strong', 's', 'sup', 'sub', 'a', 'br', 'hr', 'img', 'figure', 'figcaption']);
  const SKIP = 'script, style, noscript, button, form, input, svg, .subscription-widget-wrap, .subscription-widget, ' +
    '.captioned-button-wrap, .button-wrapper, .poll-embed, .image-link-expand, .paywall';
  const httpUrl = (value) => {
    try {
      const url = new URL(value, location.href);
      return /^(https?|mailto):$/.test(url.protocol) ? url.href : '';
    } catch {
      return '';
    }
  };

  function convert(node, pre) {
    if (node.nodeType === Node.TEXT_NODE) return [pre ? node.textContent : node.textContent.replace(/\s+/g, ' ')];
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(SKIP)) return [];
    if (node.tagName === 'IFRAME') {
      const src = httpUrl(node.src);
      return src ? [{ t: 'p', c: [{ t: 'a', href: src, c: ['Embedded content'] }] }] : [];
    }
    let tag = node.tagName.toLowerCase();
    tag = { b: 'strong', i: 'em', strike: 's', del: 's' }[tag] || tag;
    const children = [...node.childNodes].flatMap((child) => convert(child, pre || tag === 'pre'));
    if (!ALLOWED.has(tag)) return children;
    if (tag === 'img') {
      const src = httpUrl(node.currentSrc || node.src);
      return src ? [{ t: 'img', src, alt: node.alt || '', c: [] }] : [];
    }
    if (tag === 'a') {
      // Links wrapping an image are only there to enlarge it.
      if (node.querySelector('img')) return children;
      const href = httpUrl(node.getAttribute('href') || '');
      return href ? [{ t: 'a', href, c: children }] : children;
    }
    return [{ t: tag, c: children }];
  }

  let meta = {};
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(script.textContent);
      if (/Article|Posting/.test(data['@type'])) meta = data;
    } catch { /* invalid JSON: ignore */ }
  }
  const text = (selector) => document.querySelector(selector)?.textContent.trim() || '';
  const author = [meta.author].flat().map((a) => a?.name).filter(Boolean).join(', ');

  return {
    title: text('h1.post-title') || meta.headline || document.title,
    subtitle: text('h3.subtitle'),
    author: author || document.querySelector('meta[name="author"]')?.content || '',
    date: (meta.datePublished || '').slice(0, 10),
    url: location.href.split('?')[0],
    lang: document.documentElement.lang || 'en',
    paywalled: !!document.querySelector('.paywall, [data-testid="paywall"]'),
    body: [...body.childNodes].flatMap((child) => convert(child, false))
  };
}
