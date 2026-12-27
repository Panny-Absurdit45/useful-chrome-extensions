// A file is added to the history only once its download completes.
let queue = Promise.resolve();

chrome.downloads.onChanged.addListener((delta) => {
  const state = delta.state?.current;
  if (state !== 'complete' && state !== 'interrupted') return;
  queue = queue.then(() => settle(delta.id, state)).catch(console.error);
});

async function settle(id, state) {
  const key = `dl_${id}`;
  let url = (await chrome.storage.session.get(key))[key];
  if (!url) {
    // A small file can finish before the popup has stored its ID.
    await new Promise((r) => setTimeout(r, 500));
    url = (await chrome.storage.session.get(key))[key];
  }
  if (!url) return;
  await chrome.storage.session.remove(key);
  if (state !== 'complete') return;

  // Drive sometimes returns an HTML page (login or warning) instead of the file.
  const [item] = await chrome.downloads.search({ id });
  if (item?.mime === 'text/html') return;

  const { history = [] } = await chrome.storage.local.get('history');
  if (!history.includes(url)) await chrome.storage.local.set({ history: [...history, url] });
}
