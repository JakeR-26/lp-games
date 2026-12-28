// The answer box for games where you name a country: type a few letters, tap a country to fill it in, then guess.
// Touch screens get our own letter keys, so the phone's keyboard never slides up over the game.
import { h } from './ui.js';
import { findCountries, exactCountry, plain } from './countries.js';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const ERASE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>';

/**
 * host: element to add the box to.
 * onGuess(country): Guess was pressed on a full country name. Call clear() yourself once it has been dealt with.
 * isUsed(id): true for a country already tried in this round; it is shown crossed out and cannot be picked.
 * onKey(): optional, after each letter, for a sound.
 */
export function createPicker(host, { onGuess, isUsed = () => false, onKey = () => {} }) {
  const touch = matchMedia('(any-pointer: coarse)').matches;
  let picked = false;      // the text came from tapping a country, so the next letter starts again
  let enabled = true;

  const input = h('input', { class: 'cp-input', type: 'text', placeholder: 'Type a country', 'aria-label': 'Type a country',
    autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', inputmode: touch ? 'none' : null });
  const guess = h('button', { class: 'cp-guess', type: 'submit', disabled: true }, 'Guess');
  const list = h('div', { class: 'cp-options', role: 'group', 'aria-label': 'Countries that fit' });
  const form = h('form', { class: 'cp-field', onsubmit: e => { e.preventDefault(); submit(); } }, input, guess);
  const keys = new Map();
  const key = (value, label, props = {}) => {
    const el = h('button', { class: 'cp-key', type: 'button', tabindex: '-1', 'data-key': value, ...props }, label);
    keys.set(value, el);
    return el;
  };
  const pad = touch && h('div', { class: 'cp-pad' }, ROWS.map((row, i) => h('div', { class: 'cp-row' },
    i === 2 && key(' ', 'space', { class: 'cp-key wide', 'aria-label': 'Space' }),
    [...row].map(c => key(c, c.toUpperCase())),
    i === 2 && key('back', '', { class: 'cp-key wide', 'aria-label': 'Delete', html: ERASE }))));
  const el = h('div', { class: 'cp' }, list, form, pad);
  host.append(el);

  const free = c => c && !isUsed(c.id);

  function refresh() {
    const text = input.value, found = findCountries(text), exact = exactCountry(text);
    // Once a country has been filled in there is nothing left to offer.
    list.replaceChildren(...(picked ? [] : found).map(c => h('button', {
      class: 'cp-option', type: 'button', 'data-id': c.id, disabled: !enabled || isUsed(c.id),
    }, c.name)));
    list.scrollLeft = 0;
    if (!found.length && plain(text)) list.append(h('p', { class: 'cp-none', role: 'status' }, 'No country starts like that'));
    guess.disabled = !enabled || !free(exact);
    input.disabled = !enabled;
    for (const [value, btn] of keys) {
      // Dim the keys that lead nowhere. A filled-in name counts as empty, because the next letter replaces it.
      const usable = value === 'back' ? text : findCountries((picked ? '' : text) + value).length;
      btn.classList.toggle('dim', !usable);
      btn.disabled = !enabled;
    }
  }
  function set(text, fromList = false) {
    input.value = text;
    picked = fromList;
    refresh();
  }
  function fill(country) {
    set(country.name, true);
    if (!touch) { input.focus(); input.select(); }
  }
  function submit() {
    if (!enabled) return;
    const exact = exactCountry(input.value);
    if (free(exact)) { onGuess(exact); return; }
    // Enter on a half-typed name fills in the best fit; Enter again guesses it.
    const best = findCountries(input.value).find(free);
    if (best) fill(best);
  }
  function press(value) {
    if (!enabled) return;
    onKey();
    if (value === 'back') set(picked ? '' : input.value.slice(0, -1));
    else {
      const before = picked ? '' : input.value;
      if (before || value !== ' ') set(before + (before ? value : value.toUpperCase()));
    }
  }

  input.addEventListener('input', () => { picked = false; refresh(); });
  list.addEventListener('click', e => {
    const btn = e.target.closest('.cp-option');
    if (btn && !btn.disabled) { fill(findCountries(input.value).find(c => c.id === btn.dataset.id)); if (touch) onKey(); }
  });
  if (pad) {
    // Keys act as the finger lands, so fast typing with two thumbs never drops a letter.
    pad.addEventListener('pointerdown', e => {
      e.preventDefault();
      const btn = e.target.closest('.cp-key');
      if (btn) press(btn.dataset.key);
    });
    pad.addEventListener('click', e => { if (e.detail === 0) { const btn = e.target.closest('.cp-key'); if (btn) press(btn.dataset.key); } });
  }
  // With a real keyboard, typing works wherever the focus is.
  const onKeydown = e => {
    if (!enabled || e.target === input || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (/^\p{L}$/u.test(e.key) || e.key === 'Backspace') input.focus();
  };
  document.addEventListener('keydown', onKeydown);
  refresh();

  return {
    el,
    clear() { set(''); },
    refresh,
    /** Desktop only: a touch screen has nothing to gain from focus. */
    focus() { if (!touch) input.focus({ preventScroll: true }); },
    setEnabled(on) { enabled = on; refresh(); },
    destroy() { document.removeEventListener('keydown', onKeydown); el.remove(); },
  };
}
