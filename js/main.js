import { OpScene } from './scene.js';
import { Labels } from './labels.js';
import { PARTS, PART_ORDER } from './parts.js';

const $ = (sel) => document.querySelector(sel);

const sheet = $('#sheet');
const backBtn = $('#back');
const backText = $('#back-text');
const panel = $('#panel');
const capAssembled = $('#cap-assembled');
const capExploded = $('#cap-exploded');
const zoomFit = $('#zoom-fit');

const STYLE_KEY = 'op1-style';
const styleBtns = [...document.querySelectorAll('.style-switch button')];

function savedStyle() {
  try {
    return localStorage.getItem(STYLE_KEY) === 'polished' ? 'polished' : 'line';
  } catch {
    return 'line';
  }
}

let ui = { mode: 'assembled', selected: null, hovered: null };
let ready = false;
let readyTimer = 0;
let prevMode = 'assembled';
let style = savedStyle();

const scene = new OpScene($('#canvas'), { onChange, style });
const labels = new Labels($('#labels'), scene, {
  onHover: (k) => scene.setHover(k),
  onPick: (k) => scene.select(k),
});

function onChange(next) {
  const modeChanged = next.mode !== ui.mode || next.selected !== ui.selected;
  ui = next;
  zoomFit.classList.toggle('on', !!next.zoomed);

  if (modeChanged) {
    syncMode();
  }
  labels.highlight(ui.mode === 'exploded' ? ui.hovered : null);
}

function syncMode() {
  const { mode, selected } = ui;
  sheet.className = `sheet mode-${mode} style-${style}`;

  // labels fade in once the parts have landed
  clearTimeout(readyTimer);
  ready = false;
  labels.show(false);
  if (mode === 'assembled') {
    prevMode = 'assembled';
  } else {
    const delay = prevMode === 'assembled' ? 1700 : 450;
    prevMode = mode;
    readyTimer = setTimeout(() => {
      ready = true;
      labels.show(true);
      syncCaptions();
    }, delay);
  }

  // label set
  if (mode === 'detail' && selected) {
    labels.set(
      PARTS[selected].detail.labels.map((l, i) => ({ ...l, id: `${selected}-${i}`, partKey: selected })),
      false,
    );
  } else if (mode === 'exploded') {
    labels.set(
      PART_ORDER.flatMap((key) =>
        PARTS[key].labels.map((l, i) => ({ ...l, id: `${key}-${i}`, partKey: key })),
      ),
      true,
    );
  } else {
    labels.set([], false);
  }

  // back button
  backBtn.classList.toggle('on', mode !== 'assembled');
  backBtn.tabIndex = mode === 'assembled' ? -1 : 0;
  backText.textContent = mode === 'detail' ? 'back to parts' : 'reassemble';

  renderPanel();
  syncCaptions();
}

function syncCaptions() {
  capAssembled.classList.toggle('on', ui.mode === 'assembled');
  capExploded.classList.toggle('on', ui.mode === 'exploded' && ready);
}

function renderPanel() {
  const part = ui.mode === 'detail' && ui.selected ? PARTS[ui.selected] : null;
  panel.classList.toggle('on', !!part);
  panel.setAttribute('aria-hidden', String(!part));
  if (!part) return;
  const d = part.detail;
  $('#panel-title').textContent = d.title;
  $('#panel-text').textContent = d.text;
  $('#panel-hint').textContent = `${d.hint} · shift + arrows to turn`;
  const stats = $('#panel-stats');
  stats.replaceChildren(
    ...d.stats.map(([k, v]) => {
      const wrap = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      wrap.append(dt, dd);
      return wrap;
    }),
  );
}

function applyStyle(next, persist = true) {
  style = next === 'polished' ? 'polished' : 'line';
  scene.setStyle(style);
  sheet.classList.remove('style-line', 'style-polished');
  sheet.classList.add(`style-${style}`);
  styleBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === style)));
  if (persist) {
    try {
      localStorage.setItem(STYLE_KEY, style);
    } catch {
      /* storage unavailable: the choice just won't persist */
    }
  }
}

styleBtns.forEach((b) => b.addEventListener('click', () => applyStyle(b.dataset.style)));

$('#zoom-in').addEventListener('click', () => scene.zoomBy(1.5));
$('#zoom-out').addEventListener('click', () => scene.zoomBy(1 / 1.5));
zoomFit.addEventListener('click', () => scene.fit());

function goBack() {
  if (scene.mode === 'detail') scene.back();
  else if (scene.mode === 'exploded') scene.collapse();
}

backBtn.addEventListener('click', goBack);
$('#panel-back').addEventListener('click', () => scene.back());

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    goBack();
  } else if ((e.key === 'Enter' || e.key === ' ') && scene.mode === 'assembled' && !e.target.closest?.('.style-switch')) {
    e.preventDefault();
    scene.explode();
  } else if (e.key === 'p' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    applyStyle(style === 'polished' ? 'line' : 'polished');
  } else if (e.shiftKey && scene.mode !== 'exploded') {
    const step = 15;
    const map = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (map[e.key]) {
      e.preventDefault();
      scene.turn(...map[e.key]);
    }
  }
});

syncMode();
styleBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === style)));

// handle for debugging and automated checks
window.op1 = scene;
