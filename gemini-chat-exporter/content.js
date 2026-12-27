(() => {
  if (window.__geminiExporter) return;
  window.__geminiExporter = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const TURNS = 'user-query, model-response';
  // Sidebar selectors: fix them here if Gemini changes its interface.
  const CHATS = 'a[href*="/app/"], [data-test-id="conversation"]';
  let running = false;

  const chatId = (el) =>
    el.getAttribute('href') || el.getAttribute('jslog')?.match(/c_[0-9a-f]+/)?.[0] || el.textContent.trim();

  function listChats() {
    const seen = new Map();
    for (const el of document.querySelectorAll(CHATS)) {
      const id = chatId(el);
      const title = (el.querySelector('.conversation-title') || el).textContent.trim();
      if (id && title && !seen.has(id)) seen.set(id, { id, title });
    }
    return [...seen.values()];
  }

  function scrollParent(el) {
    for (let p = el?.parentElement; p; p = p.parentElement) {
      if (p.scrollHeight > p.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
    }
    return document.scrollingElement;
  }

  // Scrolls up until the message count stays the same for three rounds.
  async function loadWholeChat() {
    let previous = -1;
    let stable = 0;
    for (let i = 0; i < 300 && stable < 3; i++) {
      const first = document.querySelector(TURNS);
      if (!first) return;
      scrollParent(first).scrollTop = 0;
      await sleep(900);
      const count = document.querySelectorAll(TURNS).length;
      stable = count === previous ? stable + 1 : 0;
      previous = count;
    }
  }

  function toMarkdown(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = node.tagName.toLowerCase();
    if (['button', 'mat-icon', 'style', 'script', 'svg'].includes(tag)) return '';
    if (node.classList.contains('cdk-visually-hidden')) return '';

    if (tag === 'code-block' || tag === 'pre') {
      const code = node.querySelector('code') || node;
      const lang = tag === 'code-block' ? node.querySelector('.code-block-decoration span')?.textContent.trim() : '';
      return `\n\n\`\`\`${(lang || '').toLowerCase()}\n${code.textContent.replace(/\n$/, '')}\n\`\`\`\n\n`;
    }
    if (tag === 'table') {
      const rows = [...node.querySelectorAll('tr')].map(
        (tr) => `| ${[...tr.children].map((c) => c.textContent.trim().replace(/\|/g, '\\|')).join(' | ')} |`
      );
      if (rows.length) rows.splice(1, 0, `|${' --- |'.repeat(node.querySelector('tr').children.length)}`);
      return `\n\n${rows.join('\n')}\n\n`;
    }

    const inner = [...node.childNodes].map(toMarkdown).join('');
    if (/^h[1-6]$/.test(tag)) return `\n\n${'#'.repeat(Number(tag[1]))} ${inner.trim()}\n\n`;
    if (tag === 'strong' || tag === 'b') return `**${inner}**`;
    if (tag === 'em' || tag === 'i') return `*${inner}*`;
    if (tag === 'code') return `\`${inner}\``;
    if (tag === 'a') return /^https?:/.test(node.href) ? `[${inner}](${node.href})` : inner;
    if (tag === 'br') return '\n';
    if (tag === 'li') {
      const list = node.parentElement;
      const mark = list?.tagName === 'OL' ? `${[...list.children].indexOf(node) + 1}.` : '-';
      return `\n${mark} ${inner.trim().replace(/\n/g, '\n   ')}`;
    }
    if (tag === 'p' || tag === 'ul' || tag === 'ol' || tag === 'blockquote') return `\n\n${inner}\n\n`;
    if (tag === 'div') return `\n${inner}\n`;
    return inner;
  }

  function readChat(keepFormatting) {
    return [...document.querySelectorAll(TURNS)].map((el) => {
      const user = el.tagName === 'USER-QUERY';
      const body = el.querySelector(user ? '.query-text' : 'message-content') || el;
      const raw = keepFormatting ? toMarkdown(body) : body.innerText;
      return { sender: user ? 'User' : 'Gemini', text: raw.replace(/\n{3,}/g, '\n\n').trim() };
    }).filter((m) => m.text);
  }

  const csvCell = (s) => `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;

  function serialize(messages, format) {
    if (format === 'json') return ['application/json', JSON.stringify(messages, null, 2)];
    if (format === 'csv') {
      const rows = messages.map((m) => `${csvCell(m.sender)},${csvCell(m.text)}`);
      return ['text/csv', `\uFEFF"Sender","Message"\n${rows.join('\n')}`];
    }
    if (format === 'txt') {
      return ['text/plain', messages.map((m) => `[${m.sender}]\n${m.text}`).join(`\n\n${'='.repeat(40)}\n\n`)];
    }
    return ['text/markdown', messages.map((m) => `### ${m.sender}\n\n${m.text}`).join('\n\n---\n\n')];
  }

  async function exportCurrent(title, format, keepFormatting) {
    await loadWholeChat();
    const messages = readChat(keepFormatting);
    if (!messages.length) throw new Error('No messages found');
    const [mime, content] = serialize(messages, format);
    const safe = title.replace(/[\\/:*?"<>|~\x00-\x1f]/g, '-').replace(/^\.+/, '').trim().slice(0, 60) || 'chat';
    const filename = `${safe}_${new Date().toISOString().slice(0, 10)}.${format}`;
    const res = await chrome.runtime.sendMessage({ action: 'SAVE_FILE', mime, content, filename });
    if (!res?.ok) throw new Error(res?.error || 'Download failed');
  }

  // In-app navigation (sidebar click): the page does not reload, so the script survives.
  async function openChat(id) {
    const el = [...document.querySelectorAll(CHATS)].find((e) => chatId(e) === id);
    if (!el) throw new Error('Chat no longer in the sidebar');
    const before = location.pathname;
    const oldFirst = document.querySelector(TURNS);
    el.click();
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      const first = document.querySelector(TURNS);
      const moved = location.pathname !== before || (id.startsWith('/') && location.pathname === id);
      if (moved && first && (first !== oldFirst || location.pathname === before)) {
        await sleep(1000);
        return;
      }
    }
    throw new Error('The chat did not open in time');
  }

  async function run({ chats, format, keepFormatting }) {
    running = true;
    const failed = [];
    const status = (done, finished) =>
      chrome.storage.local.set({ job: { done, total: chats.length || 1, failed, finished, at: Date.now() } });
    try {
      if (!chats.length) {
        await status(0, false);
        const title = document.title.replace(/\s*[-–|]\s*(Google )?Gemini\s*$/, '') || 'chat';
        await exportCurrent(title, format, keepFormatting).catch((e) => failed.push(e.message));
        await status(1, true);
        return;
      }
      for (const [i, chat] of chats.entries()) {
        await status(i, false);
        try {
          await openChat(chat.id);
          await exportCurrent(chat.title, format, keepFormatting);
        } catch (e) {
          failed.push(`${chat.title}: ${e.message}`);
        }
      }
      await status(chats.length, true);
    } finally {
      running = false;
    }
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'LIST_CHATS') sendResponse({ chats: listChats(), running });
    if (msg.action === 'EXPORT') {
      if (!running) run(msg);
      sendResponse({ ok: true });
    }
  });
})();
