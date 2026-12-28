// One country: a map or globe with it picked out, and the box to name it in.
import { h, dialog, toast } from '../../shared/ui.js';
import { buzz } from '../../shared/store.js';
import { countryById } from '../../shared/countries.js';
import { createPicker } from '../../shared/country-picker.js';
import { play } from '../../flow/js/sound.js';
import { attachPinch } from './pinch.js';
import { DIFFICULTIES } from './levels.js';
import { BACK, HINT, stars } from './icons.js';

const TOP = 60;     // the buttons over the map

/** mode: see modes.js. createView: createFlat or createGlobe. go(hash) opens another page. */
export function startLevel(root, { world, level, mode, createView, go }) {
  const country = countryById(mode.id), wrong = [];
  let hints = 0, over = false, width = 0, height = 0;

  const mapBox = h('div', { class: 'ol-map-box' });
  const say = h('p', { class: 'ol-say', role: 'status' });
  const title = h('span', {}, mode.title), note = h('small', {}, mode.note);
  const hintBtn = mode.hint && h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Hint', html: HINT, onclick: hint });
  const giveUp = h('button', { class: 'ol-show', type: 'button', onclick: reveal }, mode.giveUp.button);
  const panel = h('div', { class: 'ol-panel' });
  const page = h('section', { class: 'ol-game' }, mapBox,
    h('header', { class: 'ol-top' }, h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Back', html: BACK, onclick: () => go(mode.exit) }),
      h('h1', {}, title, note), giveUp, hintBtn),
    say, panel);
  root.append(page);

  const view = createView(mapBox, { world, id: mode.id, look: level, top: TOP });
  view.el.setAttribute('aria-label', 'One country picked out');
  const stopPinch = attachPinch(view.el, { onZoom: view.zoom, onEnd: view.settle });
  const watch = new ResizeObserver(([{ contentRect: r }]) => {
    const w = Math.round(r.width), t = Math.round(r.height);
    if (!w || !t || (w === width && t === height)) return;
    width = w; height = t;
    view.resize(w, t);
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
    if (mode.hint === 'flag') { showFlag(); return; }
    hints++;
    hintBtn.disabled = hints > 1;
    tell();
  }
  async function showFlag() {
    hintBtn.disabled = true;
    try {
      const { loadFlags, flagURL } = await import('../../flags/js/data.js');
      await loadFlags();
      if (!over) mapBox.append(h('img', { class: 'ol-flag', src: flagURL(mode.id), alt: 'The flag of this country' }));
    } catch (e) {
      console.error(e);
      hintBtn.disabled = false;
      toast('The flag did not load. Try again in a moment.');
    }
  }
  function onGuess(guess) {
    if (over) return;
    if (guess.id === mode.id) { finish(true); return; }
    wrong.push(guess.id);
    play('nope');
    buzz(30);
    tell();
    if (mode.onlyOneGuess) { finish(false); return; }
    picker.clear();
    picker.focus();
    view.el.classList.remove('shake');
    void view.el.getBoundingClientRect();      // lets the same shake play again
    view.el.classList.add('shake');
  }
  async function reveal() {
    if (over) return;
    const { title: ask, body, button } = mode.giveUp;
    const sure = await dialog({ title: ask, body, actions: [{ label: button, value: true, primary: true }, { label: 'Keep trying', value: false }] });
    if (sure && !over && page.isConnected) finish(false);
  }
  function finish(won) {
    over = true;
    const end = won ? mode.right(wrong.length, hints) : mode.wrong();
    if (won) { play('win'); buzz(20); }
    picker.destroy();
    giveUp.hidden = true;
    if (hintBtn) hintBtn.hidden = true;
    if (won || !mode.onlyOneGuess) say.textContent = '';
    if (end.title) { title.textContent = end.title; note.textContent = end.note; }
    // Now that the answer is known, show where in the world it is.
    page.classList.add(won ? 'won' : 'shown');
    view.el.setAttribute('aria-label', `Map showing ${country.name}`);
    view.show(DIFFICULTIES[0]);
    const actions = h('div', { class: 'ol-actions', inert: true }, end.buttons.map((b, i) =>
      h('button', { class: `lp-btn${i ? '' : ' primary'}`, type: 'button', onclick: () => go(b.to) }, b.label)));
    panel.append(h('div', { class: 'ol-answer', role: 'status' },
      end.stars ? h('div', { html: stars(end.stars), role: 'img', 'aria-label': `${end.stars} of 3 stars` }) : !won && h('p', {}, 'The answer is'),
      h('h2', {}, country.name),
      h('p', {}, country.capital ? `Capital: ${country.capital}` : country.continent),
      end.text && h('p', { class: 'ol-result' }, end.text)), actions);
    // A finger may still be on the keys, so the new buttons wait a moment.
    setTimeout(() => { actions.inert = false; if (page.isConnected) actions.firstElementChild.focus({ preventScroll: true }); }, 350);
  }

  return { destroy() { over = true; watch.disconnect(); stopPinch(); picker.destroy(); view.destroy(); page.remove(); } };
}
