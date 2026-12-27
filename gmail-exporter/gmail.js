// Functions injected into the Gmail page: each one must stay self-contained.
// They depend on Gmail's HTML classes: update them if Google changes them.

// The open conversation, or the selected / visible rows of a list.
function gmailTargets() {
  const visible = (el) => el.getClientRects().length > 0;
  const open = [...document.querySelectorAll('h2.hP')].find(visible);
  if (open) return { open: true, ids: [open.getAttribute('data-legacy-thread-id')] };
  let rows = [...document.querySelectorAll('div[role="main"] tr.zA')].filter(visible);
  const checked = rows.filter((row) => row.classList.contains('x7'));
  if (checked.length) rows = checked;
  const ids = rows.map((row) => row.querySelector('[data-legacy-thread-id]')?.getAttribute('data-legacy-thread-id'));
  return { open: false, selected: checked.length > 0, ids: [...new Set(ids.filter(Boolean))] };
}

// Opens the conversation if needed, expands the messages and returns them cleaned up.
async function gmailThread(id, quoted) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (el) => el.getClientRects().length > 0;
  const subjectEl = () =>
    [...document.querySelectorAll('h2.hP')].find((h) => visible(h) && (!id || h.getAttribute('data-legacy-thread-id') === id));

  if (!subjectEl()) location.hash = `#all/${id}`;
  for (let i = 0; i < 60 && !subjectEl(); i++) await sleep(250);
  if (!subjectEl()) return { error: 'The conversation did not open.' };
  await sleep(500);

  const expand = document.querySelector('[aria-label="Espandi tutto"], [aria-label="Expand all"]');
  if (expand && visible(expand)) expand.click();
  await sleep(600);
  // Messages still collapsed, including grouped ones ("N more messages").
  for (let pass = 0; pass < 2; pass++) {
    const closed = [...document.querySelectorAll('.adx, .kv, .kQ')].filter(visible);
    if (!closed.length) break;
    closed.forEach((el) => el.click());
    await sleep(900);
  }

  async function clean(body) {
    const copy = body.cloneNode(true);
    copy.querySelectorAll('script, style, iframe, object, embed, form, link, meta, base, .ajR').forEach((el) => el.remove());
    if (!quoted) copy.querySelectorAll('.gmail_quote, .adL').forEach((el) => el.remove());
    for (const el of copy.querySelectorAll('*')) {
      for (const attr of [...el.attributes]) {
        if (/^on/i.test(attr.name) || /^\s*(javascript|vbscript):/i.test(attr.value)) el.removeAttribute(attr.name);
      }
    }
    // Images on mail.google.com need the login, so they get embedded.
    const originals = [...body.querySelectorAll('img')];
    for (const img of copy.querySelectorAll('img')) {
      const src = originals.find((o) => o.getAttribute('src') === img.getAttribute('src'))?.src;
      if (!src) continue;
      img.setAttribute('src', src);
      img.removeAttribute('srcset');
      if (new URL(src).hostname !== 'mail.google.com') continue;
      try {
        const blob = await (await fetch(src, { credentials: 'include' })).blob();
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        img.setAttribute('src', data);
      } catch {
        img.replaceWith('[Image not available]');
      }
    }
    return copy.innerHTML;
  }

  const main = subjectEl().closest('[role="main"]') || document;
  const messages = [];
  for (const message of main.querySelectorAll('.adn')) {
    const body = message.querySelector('.a3s');
    if (!body) continue;
    const sender = message.querySelector('.gD');
    const name = sender?.getAttribute('name') || sender?.textContent || '';
    const email = sender?.getAttribute('email') || '';
    const date = message.querySelector('span.g3');
    messages.push({
      from: email && email !== name ? `${name} <${email}>` : name,
      to: [...message.querySelectorAll('.hb span[email]')].map((s) => s.getAttribute('email')).join(', '),
      date: date?.getAttribute('title') || date?.textContent || '',
      attachments: [...message.querySelectorAll('.aV3')].map((a) => a.textContent.trim()),
      html: await clean(body)
    });
  }
  return { subject: subjectEl().textContent.trim() || 'No subject', messages };
}
