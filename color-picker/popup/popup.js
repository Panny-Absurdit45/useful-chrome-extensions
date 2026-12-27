const $ = (id) => document.getElementById(id);
const HEX = /^#[0-9A-F]{6}$/;

function show(hex) {
  $('swatch').style.backgroundColor = hex;
  $('hex-value').textContent = hex;
  $('result-box').classList.remove('hidden');
}

async function copy(hex) {
  try {
    await navigator.clipboard.writeText(hex);
    $('copy-btn').textContent = 'Copied!';
  } catch {
    $('copy-btn').textContent = 'Copy';
  }
}

chrome.storage.local.get('lastColor').then(({ lastColor }) => {
  if (HEX.test(lastColor)) show(lastColor);
});

// EyeDropper must be opened directly from the click: it needs a user gesture.
$('pick-btn').addEventListener('click', async () => {
  try {
    const { sRGBHex } = await new EyeDropper().open();
    const hex = sRGBHex.toUpperCase();
    if (!HEX.test(hex)) return;
    show(hex);
    await chrome.storage.local.set({ lastColor: hex });
    await copy(hex);
  } catch (err) {
    if (err.name !== 'AbortError') console.error('EyeDropper:', err); // AbortError = Esc
  }
});

$('copy-btn').addEventListener('click', () => copy($('hex-value').textContent));
