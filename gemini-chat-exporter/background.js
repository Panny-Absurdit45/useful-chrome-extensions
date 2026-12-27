// Saves the files built by the content script (avoids the page's multiple-download block).
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action !== 'SAVE_FILE' || !sender.tab) return;
  chrome.downloads
    .download({
      url: `data:${msg.mime};charset=utf-8,${encodeURIComponent(msg.content)}`,
      filename: `Gemini/${msg.filename}`,
      conflictAction: 'uniquify'
    })
    .then(() => sendResponse({ ok: true }))
    .catch((err) => sendResponse({ ok: false, error: err.message }));
  return true;
});
