const $ = (id) => document.getElementById(id);
const selected = new Set();
let allChats = [];
let tabId = null;
let running = false;

function message(text) {
  const div = document.createElement('div');
  div.className = 'loading-msg';
  div.textContent = text;
  $('chatListContainer').replaceChildren(div);
}

function visibleChats() {
  const term = $('searchInput').value.toLowerCase();
  return allChats.filter((c) => c.title.toLowerCase().includes(term));
}

// The selection lives in a Set, so filtering the list keeps it.
function render() {
  $('chatCount').textContent = allChats.length;
  const chats = visibleChats();
  if (!chats.length) return message('No chats found. Open the Gemini sidebar.');
  $('chatListContainer').replaceChildren(
    ...chats.map((chat) => {
      const item = document.createElement('div');
      item.className = 'chat-item';
      const label = document.createElement('label');
      label.className = 'custom-option';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = selected.has(chat.id);
      input.addEventListener('change', () => (input.checked ? selected.add(chat.id) : selected.delete(chat.id)));
      const box = document.createElement('span');
      box.className = 'box';
      const title = document.createElement('span');
      title.className = 'chat-title';
      title.textContent = title.title = chat.title;
      label.append(input, box, title);
      item.append(label);
      return item;
    })
  );
}

function showJob(job) {
  if (!job) return;
  const stale = Date.now() - job.at > 10 * 60 * 1000;
  if (stale) return;
  $('status').textContent = job.finished
    ? `Done: ${job.total - job.failed.length} of ${job.total} exported.${job.failed.length ? ` Errors: ${job.failed.join('; ')}` : ''}`
    : `Exporting ${job.done + 1} of ${job.total}: don't use the tab.`;
  running = !job.finished;
  $('downloadBtn').disabled = $('currentBtn').disabled = running;
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith('https://gemini.google.com/')) {
    $('downloadBtn').disabled = $('currentBtn').disabled = true;
    return message('Open gemini.google.com to use the extension.');
  }
  tabId = tab.id;
  let res;
  try {
    res = await chrome.tabs.sendMessage(tabId, { action: 'LIST_CHATS' });
  } catch {
    // Tab opened before the extension was installed or reloaded.
    await chrome.scripting.executeScript({ target: { tabId }, files: ['gemini-chat-exporter/content.js'] });
    res = await chrome.tabs.sendMessage(tabId, { action: 'LIST_CHATS' });
  }
  allChats = res.chats;
  render();
  if (res.running) showJob((await chrome.storage.local.get('job')).job);
}

async function start(chats) {
  await chrome.storage.local.remove('job');
  $('status').textContent = 'Starting...';
  $('downloadBtn').disabled = $('currentBtn').disabled = true;
  await chrome.tabs.sendMessage(tabId, {
    action: 'EXPORT',
    chats,
    format: document.querySelector('input[name="format"]:checked').value,
    keepFormatting: document.querySelector('input[name="keep_formatting"]:checked').value === 'yes'
  });
}

$('searchInput').addEventListener('input', render);
$('selectAllCheckbox').addEventListener('change', (e) => {
  for (const c of visibleChats()) e.target.checked ? selected.add(c.id) : selected.delete(c.id);
  render();
});
$('currentBtn').addEventListener('click', () => start([]));
$('downloadBtn').addEventListener('click', () => {
  const chats = allChats.filter((c) => selected.has(c.id));
  if (!chats.length) return void ($('status').textContent = 'Select at least one chat.');
  start(chats);
});
chrome.storage.onChanged.addListener((changes) => changes.job && showJob(changes.job.newValue));

init().catch((err) => message(`Error: ${err.message}. Reload the Gemini page.`));
