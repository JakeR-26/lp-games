// The level map: one aisle of 50 levels on the shelves at a time, with a directory of every aisle.
// Only 50 level buttons ever exist; changing aisle relabels them.
import { h, toast, settingsDialog } from '../../shared/ui.js';
import { getProgress } from './progress.js';
import { levelCount } from './levels.js';

const PER = 50;
const NAMES = ['Fruit & Veg', 'Bakery', 'Cheese Counter', 'Tins & Jars', 'Breakfast', 'Tea & Coffee', 'Biscuits',
  'Sweets', 'Fizzy Drinks', 'Crisps & Snacks', 'Pasta & Rice', 'Herbs & Spices', 'Home Baking', 'Deli', 'Freezers',
  'Flowers', 'Bath & Soap', 'Cleaning', 'Stationery', 'Toys'];
const aisleName = a => NAMES[a % NAMES.length];

const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LEFT = svg('<path d="M15 5l-7 7 7 7"/>');
const RIGHT = svg('<path d="M9 5l7 7-7 7"/>');
const SLIDERS = svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>');
const fmt = n => n.toLocaleString('en-GB');
const plural = n => `${n} star${n === 1 ? '' : 's'}`;

/** The level the big button offers: the newest one, or once all are passed the ones worth another go. */
function pickNext({ top, stars }, count) {
  if (top <= count) return { n: top };
  for (let want = 0; want < 3; want++) {
    for (let n = 1; n <= count; n++) {
      if ((stars[n] || 0) === want) return { n, note: want ? 'All levels done. Go for 3 stars' : 'You skipped this one' };
    }
  }
  return { n: 1 + Math.floor(Math.random() * count), note: 'Every star won. Play one again' };
}

export function showMap(root, { onPlay }) {
  const progress = getProgress();
  const { top, stars } = progress;
  let count = 1000, aisles, next, shown, dead = false;

  const total = h('span', {});
  const totalBox = h('p', { class: 'map-total', role: 'img' }, h('i', { class: 'map-star' }), total);
  const list = h('ul', {});
  const directory = h('nav', { class: 'map-directory', 'aria-label': 'Aisles' }, h('p', { class: 'map-directory-title', 'aria-hidden': 'true' }, 'Store guide'), list);

  const prev = h('button', { class: 'map-step', type: 'button', 'aria-label': 'Previous aisle', html: LEFT, onclick: () => show(shown - 1) });
  const after = h('button', { class: 'map-step', type: 'button', 'aria-label': 'Next aisle', html: RIGHT, onclick: () => show(shown + 1) });
  const signNo = h('span', { class: 'map-sign-no' }), signName = h('span', { class: 'map-sign-name' });
  const signInfo = h('p', { class: 'map-sign-info' });
  const title = h('h2', { tabindex: '-1' }, signNo, ' ', signName);
  const sign = h('div', { class: 'map-sign' }, prev, h('div', { class: 'map-sign-text', 'aria-live': 'polite' }, title, signInfo), after);

  const tiles = Array.from({ length: PER }, () => {
    const good = h('span', { class: 'map-good' }), tag = h('span', { class: 'map-tag' });
    const btn = h('button', { type: 'button' }, good, tag);
    return { btn, good, tag, n: 0 };
  });
  const shelves = h('div', { class: 'map-shelves', role: 'group', onclick: e => {
    const tile = tiles.find(t => t.btn === e.target.closest('button'));
    if (!tile) return;
    if (tile.n <= top) onPlay(tile.n);
    else toast(`Finish level ${top} to open more`);
  } }, tiles.map(t => t.btn));
  const onward = h('button', { class: 'lp-btn map-onward', type: 'button', onclick: () => {
    show(shown + 1);
    title.focus({ preventScroll: true });
    scrollTo(0, 0);
  } });

  const playLabel = h('span', { class: 'map-play-label' }), playNote = h('span', { class: 'map-play-note' });
  const play = h('button', { class: 'map-play', type: 'button', onclick: () => onPlay(next.n) }, playLabel, playNote);

  const el = h('div', { class: 'map' },
    h('header', { class: 'map-top' },
      h('div', { class: 'map-bar' },
        h('a', { class: 'lp-icon-btn', href: '../', 'aria-label': 'Back to all games', html: LEFT }),
        h('h1', {}, 'Shelf Sort'), totalBox,
        h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Settings', html: SLIDERS, onclick: () => settingsDialog(['sound', 'haptics', 'timer']) }))),
    h('div', { class: 'map-body' }, directory,
      h('main', { class: 'map-aisle' }, sign, shelves, onward)),
    h('div', { class: 'map-counter' }, play));

  let entries = [];
  const size = a => Math.min(PER, count - a * PER);
  const starsIn = a => {
    let sum = 0;
    for (let n = a * PER + 1; n <= a * PER + size(a); n++) sum += stars[n] || 0;
    return sum;
  };

  /** Everything that depends on how many levels there are. */
  function build() {
    aisles = Math.ceil(count / PER);
    next = pickNext(progress, count);
    const here = Math.floor((next.n - 1) / PER);
    let all = 0;
    entries = Array.from({ length: aisles }, (_, a) => {
      const got = starsIn(a), max = size(a) * 3, open = a * PER < top;
      all += got;
      const btn = h('button', {
        type: 'button', class: `${open ? '' : 'is-shut'} ${a === here ? 'is-here' : ''}`, 'data-tint': a % 5,
        'aria-label': `Aisle ${a + 1}, ${aisleName(a)}, ${open ? `${got} of ${max} stars` : 'locked'}${a === here ? ', you are here' : ''}`,
        onclick: () => show(a),
      }, h('b', {}, a + 1), h('span', { class: 'map-dir-name' }, aisleName(a)),
      h('span', { class: 'map-dir-bar' }, h('i', { style: `transform:scaleX(${got / max})` })));
      return btn;
    });
    list.replaceChildren(...entries.map(b => h('li', {}, b)));
    total.textContent = fmt(all);
    totalBox.setAttribute('aria-label', `${fmt(all)} of ${fmt(count * 3)} stars`);
    playLabel.textContent = `Play level ${next.n}`;
    playNote.textContent = next.note ?? `Aisle ${here + 1}, ${aisleName(here)}`;
    shown = undefined;
    show(here);
    // Bring the current level into view, clear of the header and the play button.
    const tile = tiles.find(t => t.n === next.n);
    const box = tile.btn.getBoundingClientRect();
    if (box.bottom > innerHeight - 130) scrollTo(0, scrollY + box.top - innerHeight * .45);
  }

  function show(a) {
    if (a < 0 || a >= aisles || a === shown) return;
    entries[shown]?.removeAttribute('aria-current');
    shown = a;
    const first = a * PER + 1, len = size(a);
    const btn = entries[a];
    btn.setAttribute('aria-current', 'true');
    // Only scroll the directory itself, never the page.
    list.scrollTo({ left: btn.offsetLeft - (list.clientWidth - btn.offsetWidth) / 2, top: btn.offsetTop - (list.clientHeight - btn.offsetHeight) / 2 });

    signNo.textContent = `Aisle ${a + 1}`;
    signName.textContent = aisleName(a);
    signInfo.textContent = `${starsIn(a)} of ${len * 3} stars`;
    shelves.setAttribute('aria-label', `Levels in aisle ${a + 1}`);
    shelves.dataset.tint = a % 5;
    prev.disabled = a === 0;
    after.disabled = onward.hidden = a === aisles - 1;
    if (!onward.hidden) onward.textContent = `On to aisle ${a + 2}, ${aisleName(a + 1)}`;

    tiles.forEach((t, i) => {
      const n = t.n = first + i, got = stars[n] || 0;
      t.btn.hidden = i >= len;
      if (t.btn.hidden) return;
      const state = n === next.n ? 'now' : n > top ? 'shut' : got ? 'done' : 'open';
      t.btn.className = `map-level is-${state}`;
      if (state === 'shut') t.btn.setAttribute('aria-disabled', 'true'); else t.btn.removeAttribute('aria-disabled');
      if (state === 'now') t.btn.setAttribute('aria-current', 'step'); else t.btn.removeAttribute('aria-current');
      t.btn.setAttribute('aria-label', `Level ${n}, ${state === 'shut' ? 'locked' : got ? plural(got) : n < top ? 'skipped, no stars yet' : 'ready to play'}`);
      t.good.textContent = n;
      t.tag.dataset.stars = got;
    });
  }

  root.replaceChildren(el);
  build();
  // The count is only known once the level index loads; the map is drawn straight away with the usual number.
  levelCount().then(n => {
    if (!dead && n > 0 && n !== count) { count = n; build(); }
  }).catch(() => { /* offline before the index was stored: 1000 is right */ });

  return { destroy() { dead = true; el.remove(); } };
}
