// Each tool lives in its own frame, so switching tabs does not stop a running job.
const buttons = [...document.querySelectorAll('nav button')];
const frames = new Map();

function open(button) {
  const { src } = button.dataset;
  let frame = frames.get(src);
  // Tools marked data-reload read the active tab on load, so they are refreshed on every click.
  if (frame && 'reload' in button.dataset) {
    frame.remove();
    frame = null;
  }
  if (!frame) {
    frame = document.createElement('iframe');
    frame.src = src;
    frame.allow = 'clipboard-write';
    frames.set(src, frame);
    document.querySelector('main').append(frame);
  }
  for (const other of frames.values()) other.hidden = other !== frame;
  for (const other of buttons) other.classList.toggle('active', other === button);
  localStorage.setItem('tool', src);
}

for (const button of buttons) button.addEventListener('click', () => open(button));
open(buttons.find((b) => b.dataset.src === localStorage.getItem('tool')) || buttons[0]);
