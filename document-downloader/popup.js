const $ = (id) => document.getElementById(id);
const EXT = ['.pdf', '.epub', '.mobi', '.txt', '.docx'];

// Runs inside the page: must be self-contained.
function collectLinks(extensions) {
  const out = [];
  for (const el of document.querySelectorAll('a[href], [data-url]')) {
    const raw = el.getAttribute('data-url') || el.getAttribute('href');
    let url;
    try { url = new URL(raw, document.baseURI); } catch { continue; }
    if (!/^https?:$/.test(url.protocol)) continue;

    const path = url.pathname.toLowerCase();
    const label = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 80);

    if (url.hostname === 'drive.google.com') {
      const id = url.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] || url.searchParams.get('id');
      if (!id) continue; // folders and other Drive pages
      const dl = new URL('https://drive.google.com/uc?export=download');
      dl.searchParams.set('id', id);
      const user = url.searchParams.get('authuser') || url.pathname.match(/\/u\/(\d+)\//)?.[1];
      if (user) dl.searchParams.set('authuser', user);
      out.push({ url: dl.href, name: label || `Drive file ${id}` });
    } else if (extensions.some((e) => path.endsWith(e))) {
      let name = url.pathname.split('/').pop();
      try { name = decodeURIComponent(name); } catch { /* keep the name as is */ }
      out.push({ url: url.href, name });
    }
  }
  return out;
}

async function scan() {
  $('status').textContent = '';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const frames = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: collectLinks,
      args: [EXT]
    });
    const files = new Map();
    for (const f of frames) for (const l of f.result || []) if (!files.has(l.url)) files.set(l.url, l);
    await render([...files.values()]);
  } catch (err) {
    $('status').textContent = `Cannot read this page: ${err.message}`;
  }
}

async function render(files) {
  const { history = [] } = await chrome.storage.local.get('history');
  const done = new Set(history);
  $('list').textContent = files.length ? '' : 'No documents found. Expand the page sections and try again.';
  for (const file of files) {
    const label = document.createElement('label');
    label.className = done.has(file.url) ? 'file-item done' : 'file-item';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = file.url;
    box.checked = !done.has(file.url);
    label.append(box, ` ${file.name}${done.has(file.url) ? ' (already downloaded)' : ''}`);
    $('list').append(label);
  }
  $('downloadBtn').disabled = !files.length;
}

$('scanBtn').addEventListener('click', scan);

$('downloadBtn').addEventListener('click', async () => {
  const urls = [...$('list').querySelectorAll('input:checked')].map((b) => b.value);
  let started = 0;
  for (const url of urls) {
    try {
      const id = await chrome.downloads.download({ url, conflictAction: 'uniquify' });
      await chrome.storage.session.set({ [`dl_${id}`]: url });
      started++;
    } catch (err) {
      console.error(url, err);
    }
  }
  $('status').textContent = `Started ${started} of ${urls.length} downloads.`;
});

$('resetBtn').addEventListener('click', async () => {
  await chrome.storage.local.remove('history');
  $('status').textContent = 'History cleared.';
});
