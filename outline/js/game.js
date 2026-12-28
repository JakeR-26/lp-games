// One level: a map with one country picked out, and the box to name it in.
import { h, dialog } from '../../shared/ui.js';
import { buzz } from '../../shared/store.js';
import { countryById } from '../../shared/countries.js';
import { createPicker } from '../../shared/country-picker.js';
import { play } from '../../flow/js/sound.js';
import { DIFFICULTIES, orderOf } from './levels.js';
import { drawCountry } from './map.js';
import { nextUnsolved, recordWin, starsFor } from './progress.js';
import { BACK, HINT, stars } from './icons.js';

const TOP = 60;     // the buttons over the map
const svgEl = (tag, attrs) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };

export function startLevel(root, { world, level, n, country: id, onExit, onPlay }) {
  const country = countryById(id), wrong = [];
  let hints = 0, over = false, look = level, width = 0, height = 0;

  const svg = svgEl('svg', { class: 'ol-map', role: 'img', 'aria-label': 'Map with one country picked out' });
  const mapBox = h('div', { class: 'ol-map-box' }, svg);
  const say = h('p', { class: 'ol-say', role: 'status' });
  const hintBtn = h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Hint', html: HINT, onclick: hint });
  const giveUp = h('button', { class: 'ol-show', type: 'button', onclick: reveal }, 'Show answer');
  const panel = h('div', { class: 'ol-panel' });
  const page = h('section', { class: 'ol-game' }, mapBox,
    h('header', { class: 'ol-top' }, h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Back to levels', html: BACK, onclick: onExit }),
      h('h1', {}, `${level.name} ${n}`), giveUp, hintBtn),
    say, panel);
  root.append(page);

  function draw() {
    if (!width || !height) return;
    const pic = drawCountry(world, id, look, width, height, TOP);
    const lens = pic.lens;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.replaceChildren(
      svgEl('path', { class: 'land', d: pic.land }),
      svgEl('path', { class: `target${pic.specks ? ' specks' : ''}`, d: pic.target }),
      ...(lens ? [
        svgEl('circle', { class: 'ring', cx: lens.cx, cy: lens.cy, r: lens.dot }),
        svgEl('circle', { class: 'glass', cx: lens.x, cy: lens.y, r: lens.r }),
        svgEl('path', { class: `target${lens.specks ? ' specks' : ''}`, d: lens.d }),
      ] : []));
  }
  const watch = new ResizeObserver(([{ contentRect: r }]) => {
    const w = Math.round(r.width), t = Math.round(r.height);
    if (w === width && t === height) return;
    width = w; height = t;
    draw();
  });
  watch.observe(mapBox);

  const picker = createPicker(panel, { onGuess, isUsed: c => wrong.includes(c), onKey: () => play('tick') });
  picker.focus();

  // Hints first, then what has been ruled out.
  function tell() {
    const parts = [];
    if (hints > 0) parts.push(`It is in ${country.continent}.`);
    if (hints > 1) parts.push(`It starts with ${country.name.replace(/^The /, '')[0]}.`);
    if (wrong.length) parts.push(`Not ${[...wrong].reverse().map(c => countryById(c).name).join(', ')}.`);
    say.textContent = parts.join(' ');
  }
  function hint() {
    if (over || hints > 1) return;
    hints++;
    hintBtn.disabled = hints > 1;
    tell();
  }
  function onGuess(guess) {
    if (over) return;
    if (guess.id === id) { finish(starsFor(wrong.length, hints)); return; }
    wrong.push(guess.id);
    play('nope');
    buzz(30);
    tell();
    picker.clear();
    picker.focus();
    svg.classList.remove('shake');
    void svg.getBoundingClientRect();      // lets the same shake play again
    svg.classList.add('shake');
  }
  async function reveal() {
    if (over) return;
    const sure = await dialog({ title: 'Show the answer?', body: 'This level will stay unsolved, so you can try it again later.',
      actions: [{ label: 'Show answer', value: true, primary: true }, { label: 'Keep trying', value: false }] });
    if (sure && !over && page.isConnected) finish(0);
  }
  function finish(won) {
    over = true;
    if (won) { recordWin(level.id, id, won); play('win'); buzz(20); }
    picker.destroy();
    hintBtn.hidden = giveUp.hidden = true;
    say.textContent = '';
    // Now that the answer is known, show where in the world it is.
    look = DIFFICULTIES[0];
    page.classList.add(won ? 'won' : 'shown');
    svg.setAttribute('aria-label', `Map showing ${country.name}`);
    draw();
    const next = nextUnsolved(level.id, n);
    const left = orderOf(level.id).length > 1 && next && next !== n;
    const onward = left ? h('button', { class: 'lp-btn primary', type: 'button', onclick: () => onPlay(next) }, 'Next country') : null;
    panel.append(h('div', { class: 'ol-answer', role: 'status' },
      won ? h('div', { html: stars(won), role: 'img', 'aria-label': `${won} of 3 stars` }) : h('p', {}, 'The answer is'),
      h('h2', {}, country.name),
      h('p', {}, country.capital ? `Capital: ${country.capital}` : country.continent),
      won > 0 && !next && h('p', {}, `That is every country on ${level.name}.`)),
      h('div', { class: 'ol-actions' }, onward, h('button', { class: `lp-btn${onward ? '' : ' primary'}`, type: 'button', onclick: onExit }, 'All levels')));
    // A finger may still be on the keys, so the new buttons wait a moment.
    const actions = panel.querySelector('.ol-actions');
    actions.inert = true;
    setTimeout(() => { actions.inert = false; if (page.isConnected) actions.firstElementChild.focus({ preventScroll: true }); }, 350);
  }

  return { destroy() { over = true; watch.disconnect(); picker.destroy(); page.remove(); } };
}
