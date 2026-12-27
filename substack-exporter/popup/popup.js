const $ = (id) => document.getElementById(id);
const button = $('download');

function say(text, kind = '') {
  $('status').textContent = text;
  $('status').className = `status-message ${kind}`;
}

// Remember the last choices.
const saved = JSON.parse(localStorage.getItem('options') || '{}');
if (saved.format) document.querySelector(`input[name="format"][value="${saved.format}"]`).checked = true;
for (const id of ['formatting', 'links']) if (id in saved) $(id).checked = saved[id];

button.addEventListener('click', async () => {
  const format = document.querySelector('input[name="format"]:checked').value;
  const options = { format, formatting: $('formatting').checked, links: $('links').checked };
  localStorage.setItem('options', JSON.stringify(options));
  button.disabled = true;
  say('Reading the post...');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    let post;
    try {
      [{ result: post }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractPost });
    } catch {
      throw new Error('This tab is not accessible: open a Substack post.');
    }
    if (!post || post.error) throw new Error(post?.error || 'Could not read the post: reload the page.');

    const nodes = applyOptions([...header(post), ...post.body], options);
    const name = post.title.replace(/[\\/:*?"<>|~\x00-\x1f]/g, '-').replace(/^[.\s]+/, '').slice(0, 80).replace(/[.\s]+$/, '') || 'post';

    if (format === 'pdf') {
      await chrome.storage.session.set({ print: { name, lang: post.lang, nodes } });
      await chrome.tabs.create({ url: chrome.runtime.getURL('substack-exporter/print.html') });
      return;
    }

    say('Creating the file...');
    const blob = format === 'epub'
      ? await buildEpub(post, nodes)
      : new Blob([toText(nodes, format === 'txt') + '\n'], { type: `text/${format === 'md' ? 'markdown' : 'plain'};charset=utf-8` });
    await chrome.downloads.download({ url: URL.createObjectURL(blob), filename: `${name}.${format}`, conflictAction: 'uniquify' });
    say(post.paywalled ? 'Only the visible part was saved (paid post).' : 'Downloaded.', 'success');
  } catch (err) {
    say(err.message, 'error');
  } finally {
    button.disabled = false;
  }
});
