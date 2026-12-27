const $ = (id) => document.getElementById(id);
const say = (text) => ($('status').textContent = text);
let stopped = false;

async function inPage(tabId, func, args = []) {
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  if (!result) throw new Error('Gmail is not responding: reload the tab.');
  if (result.error) throw new Error(result.error);
  return result;
}

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The CSP blocks any script contained in the email.
function emailPage(subject, m) {
  const row = (label, value) => (value ? `<div><b>${label}:</b> ${escapeHtml(value)}</div>` : '');
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'">
<style>
body { font: 13px/1.5 system-ui, Arial, sans-serif; color: #202124; overflow-wrap: break-word; }
h1 { font-size: 19px; }
header { background: #f8f9fa; padding: 10px 14px; margin-bottom: 16px; }
img { max-width: 100% !important; height: auto !important; }
pre { white-space: pre-wrap; }
blockquote { border-left: 3px solid #dadce0; margin-left: 0; padding-left: 10px; }
</style></head><body>
<h1>${escapeHtml(subject)}</h1>
<header>${row('From', m.from)}${row('To', m.to)}${row('Date', m.date)}${row('Attachments', m.attachments.join(', '))}</header>
${m.html}
</body></html>`;
}

// A single helper tab, reused for every PDF.
async function openPrinter() {
  const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
  const target = { tabId: tab.id };
  await chrome.debugger.attach(target, '1.3');
  const send = (method, params) => chrome.debugger.sendCommand(target, method, params);
  const { frameTree } = await send('Page.getFrameTree');

  return {
    async pdf(html) {
      await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
      await send('Runtime.evaluate', {
        expression: 'Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 8000))])',
        awaitPromise: true
      });
      const { data } = await send('Page.printToPDF', {
        printBackground: true,
        paperWidth: 8.27,
        paperHeight: 11.69,
        marginTop: 0.5,
        marginBottom: 0.5,
        marginLeft: 0.5,
        marginRight: 0.5
      });
      return data;
    },
    async close() {
      await chrome.debugger.detach(target).catch(() => {});
      await chrome.tabs.remove(tab.id).catch(() => {});
    }
  };
}

const cleanName = (s) => s.replace(/[\\/:*?"<>|~\x00-\x1f\u200b-\u200f]/g, '-').replace(/^[.\s]+/, '').slice(0, 60).replace(/[.\s]+$/, '') || 'email';

async function savePdf(base64, filename) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  await chrome.downloads.download({ url, filename, conflictAction: 'uniquify' });
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

$('start').addEventListener('click', async () => {
  stopped = false;
  $('start').disabled = true;
  $('stop').hidden = false;
  let printer;
  let tab;
  let startUrl;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.startsWith('https://mail.google.com/')) throw new Error('Open Gmail in the active tab.');
    const { open, ids } = await inPage(tab.id, gmailTargets);
    if (!ids.length) throw new Error('No conversations found.');
    startUrl = open ? null : tab.url;
    printer = await openPrinter();

    let saved = 0;
    let failed = 0;
    for (let i = 0; i < ids.length && !stopped; i++) {
      say(`Conversation ${i + 1} of ${ids.length} - PDFs saved: ${saved}`);
      try {
        const thread = await inPage(tab.id, gmailThread, [open ? '' : ids[i], $('quoted').checked]);
        for (const [j, message] of thread.messages.entries()) {
          const suffix = thread.messages.length > 1 ? `_${j + 1}` : '';
          await savePdf(await printer.pdf(emailPage(thread.subject, message)), `Gmail_PDF/${cleanName(thread.subject)}${suffix}.pdf`);
          saved++;
        }
        if (!thread.messages.length) failed++;
      } catch (err) {
        failed++;
        console.error(ids[i], err);
      }
    }
    say(`Finished. PDFs saved: ${saved}. Failed conversations: ${failed}.`);
  } catch (err) {
    say(`Error: ${err.message}`);
  } finally {
    await printer?.close();
    // Go back to the starting list.
    if (startUrl) await chrome.tabs.update(tab.id, { url: startUrl }).catch(() => {});
    $('start').disabled = false;
    $('stop').hidden = true;
  }
});

$('stop').addEventListener('click', () => { stopped = true; say('Stopping...'); });
