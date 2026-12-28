const $ = (id) => document.getElementById(id);
const HEX = /^#[0-9A-F]{6}$/;
const KEY = 'paletteData';

// history is never cleared automatically. Every color is { hex, pinned }.
let data = { history: [], palettes: [] };
let dragged = null;

const say = (text) => ($('status').textContent = text);

// Keeps only well-formed entries (used for stored and imported data).
function cleanColors(list) {
  const seen = new Map();
  for (const c of Array.isArray(list) ? list : []) {
    const hex = String(c?.hex).toUpperCase();
    if (HEX.test(hex)) seen.set(hex, { hex, pinned: Boolean(c.pinned) || Boolean(seen.get(hex)?.pinned) });
  }
  return [...seen.values()];
}

function clean(raw) {
  return {
    history: cleanColors(raw?.history),
    palettes: (Array.isArray(raw?.palettes) ? raw.palettes : []).map((p) => ({
      id: String(p?.id || crypto.randomUUID()),
      name: String(p?.name || 'Palette').slice(0, 60),
      colors: cleanColors(p?.colors)
    }))
  };
}

const save = () => chrome.storage.local.set({ [KEY]: data });
const listOf = (id) => (id === 'history' ? data.history : data.palettes.find((p) => p.id === id)?.colors);

function commit() {
  render();
  return save();
}

// Inserts a color before another one (or at the end) without creating duplicates.
function insert(list, color, beforeHex) {
  const old = list.findIndex((c) => c.hex === color.hex);
  const pinned = color.pinned || (old >= 0 && list[old].pinned);
  if (old >= 0) list.splice(old, 1);
  const at = list.findIndex((c) => c.hex === beforeHex);
  list.splice(at < 0 ? list.length : at, 0, { hex: color.hex, pinned });
}

// From history a color is copied to a palette; between other groups it is moved.
function drop(target, beforeHex) {
  if (!dragged) return;
  const source = listOf(dragged.from);
  const color = source?.find((c) => c.hex === dragged.hex);
  if (!color || color.hex === beforeHex) return;
  if (dragged.from !== 'history') source.splice(source.indexOf(color), 1);
  insert(listOf(target), color, beforeHex);
  commit();
}

async function copy(hex) {
  try {
    await navigator.clipboard.writeText(hex);
    say(`${hex} copied`);
  } catch {
    say(`Could not copy ${hex}`);
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function colorRow(color, listId) {
  const row = el('div', 'color');
  row.draggable = true;
  row.title = 'Click to copy, drag to move';

  const swatch = el('span', 'swatch');
  swatch.style.backgroundColor = color.hex;
  const pin = el('button', color.pinned ? 'pin on' : 'pin', color.pinned ? 'PIN ON' : 'PIN OFF');
  pin.setAttribute('aria-pressed', String(color.pinned));
  pin.addEventListener('click', (e) => {
    e.stopPropagation();
    color.pinned = !color.pinned;
    commit();
  });
  const remove = el('button', 'remove', '×');
  remove.title = 'Delete color';
  remove.addEventListener('click', (e) => {
    e.stopPropagation();
    const list = listOf(listId);
    list.splice(list.indexOf(color), 1);
    commit();
  });

  row.append(swatch, el('span', 'hex', color.hex), pin, remove);
  row.addEventListener('click', () => copy(color.hex));
  row.addEventListener('dragstart', (e) => {
    dragged = { from: listId, hex: color.hex };
    e.dataTransfer.setData('text/plain', color.hex);
  });
  row.addEventListener('dragend', () => (dragged = null));
  row.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    drop(listId, color.hex);
  });
  return row;
}

function dropZone(node, listId) {
  node.addEventListener('dragover', (e) => {
    e.preventDefault();
    node.classList.add('over');
  });
  node.addEventListener('dragleave', () => node.classList.remove('over'));
  node.addEventListener('drop', (e) => {
    e.preventDefault();
    node.classList.remove('over');
    drop(listId);
  });
}

// Buttons that destroy data ask for a second click.
function confirmClick(button, action) {
  const label = button.textContent;
  let timer;
  button.addEventListener('click', () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
      button.textContent = label;
      return action();
    }
    button.textContent = 'Click again';
    timer = setTimeout(() => {
      timer = null;
      button.textContent = label;
    }, 3000);
  });
}

function paletteBlock(palette) {
  const block = el('div', 'palette');
  const header = el('header', '');
  const name = el('input', '');
  name.value = palette.name;
  name.maxLength = 60;
  name.setAttribute('aria-label', 'Palette name');
  // Saves without re-rendering, so a click right after editing is not lost.
  name.addEventListener('change', () => {
    palette.name = name.value.trim() || 'Palette';
    name.value = palette.name;
    save();
  });
  const remove = el('button', 'secondary-btn', 'Delete');
  confirmClick(remove, () => {
    for (const color of palette.colors) if (color.pinned) insert(data.history, color);
    data.palettes = data.palettes.filter((p) => p.id !== palette.id);
    commit();
  });
  header.append(name, remove);

  const colors = el('div', 'colors');
  colors.dataset.empty = 'Drag colors here';
  colors.append(...palette.colors.map((c) => colorRow(c, palette.id)));
  dropZone(colors, palette.id);
  block.append(header, colors);
  return block;
}

function render() {
  $('history').replaceChildren(...data.history.map((c) => colorRow(c, 'history')));
  $('palettes').replaceChildren(...data.palettes.map(paletteBlock));
}

$('history').dataset.empty = 'No colors yet';
dropZone($('history'), 'history');

// EyeDropper must be opened directly from the click: it needs a user gesture.
$('pick-btn').addEventListener('click', async () => {
  try {
    const { sRGBHex } = await new EyeDropper().open();
    const hex = sRGBHex.toUpperCase();
    insert(data.history, { hex, pinned: false }, data.history[0]?.hex);
    commit();
    await copy(hex);
  } catch (err) {
    if (err.name !== 'AbortError') console.error('EyeDropper:', err); // AbortError = Esc
  }
});

confirmClick($('clear-btn'), () => {
  data.history = data.history.filter((c) => c.pinned);
  commit();
});

$('new-btn').addEventListener('click', () => {
  data.palettes.push({ id: crypto.randomUUID(), name: `Palette ${data.palettes.length + 1}`, colors: [] });
  commit();
});

$('export-btn').addEventListener('click', async () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  await chrome.downloads.download({ url, filename: 'colors.json', saveAs: true });
  setTimeout(() => URL.revokeObjectURL(url), 60000);
});

// Import merges with what is already there, it never deletes anything.
$('import-btn').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const incoming = clean(JSON.parse(await file.text()));
    for (const color of incoming.history) insert(data.history, color);
    for (const palette of incoming.palettes) {
      const existing = data.palettes.find((p) => p.id === palette.id);
      if (existing) for (const color of palette.colors) insert(existing.colors, color);
      else data.palettes.push(palette);
    }
    await commit();
    say('Colors imported');
  } catch {
    say('This is not a valid colors.json file');
  }
});

// Keeps two open side panels (two windows) in sync.
chrome.storage.onChanged.addListener((changes) => {
  if (!changes[KEY]) return;
  const incoming = clean(changes[KEY].newValue);
  if (JSON.stringify(incoming) === JSON.stringify(data)) return;
  data = incoming;
  render();
});

chrome.storage.local.get([KEY, 'lastColor']).then((stored) => {
  // lastColor comes from the previous Color Picker.
  data = clean(stored[KEY] || { history: stored.lastColor ? [{ hex: stored.lastColor }] : [] });
  render();
});
