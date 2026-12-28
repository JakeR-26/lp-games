// One round on screen. It only needs an answer and the rules, so a daily flag could use it as it is.
import { h, settingsDialog, reducedMotion } from '../../shared/ui.js';
import { buzz } from '../../shared/store.js';
import { countryById } from '../../shared/countries.js';
import { createPicker } from '../../shared/country-picker.js';
import { play } from '../../flow/js/sound.js';
import { getFlag, flagURL, areTwins } from './data.js';
import { matchMask, share } from './match.js';
import { createRound, between } from './round.js';
import { createBoard } from './board.js';
import { BACK, COG, BULB, ARROW } from './icons.js';

const nameOf = id => countryById(id).name;
const inText = id => nameOf(id).replace(/^The /, 'the ');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : (word.endsWith('s') ? 'es' : 's')}`;
const percent = v => `${Math.round(v * 100)}%`;

/**
 * rules: { title, answer, clues, limit, map (show distances), guesses (made earlier) }
 * on: { exit(), next() or null, change(guesses), end(count or 0), again() }
 */
export function startRound(root, rules, on) {
  const { answer, map } = rules;
  const round = createRound({ ...rules, isTwin: id => areTwins(id, answer) });
  const tried = [];             // { id, mask, share, chip } for the clues, then each guess
  const extra = [];             // what countries with the same design matched; they use up no guess
  let board = null, picker = null, chosen = null, hints = 0, dead = false, busy = true;

  const status = h('p', { class: 'fg-status', role: 'status' });
  const flagBox = h('div', { class: 'fg-stage' });
  const chips = h('div', { class: 'fg-chips', role: 'group', 'aria-label': 'Guesses' });
  const answers = h('div', { class: 'fg-answer' });
  const hintBtn = h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Hint', html: BULB, onclick: hint });
  const el = h('section', { class: 'fg-game' },
    h('header', { class: 'fg-top' },
      h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'All levels', html: BACK, onclick: () => on.exit() }),
      h('h1', {}, rules.title), hintBtn,
      h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Settings', html: COG, onclick: () => settingsDialog(['sound', 'haptics']) })),
    flagBox, h('div', { class: 'fg-side' }, status, chips, answers));
  root.append(el);

  // A chip for every clue and guess. The empty ones show how many guesses are left.
  const slots = [...rules.clues ?? [], ...Array(rules.limit)].map(() => chips.appendChild(h('span', { class: 'fg-chip empty', 'aria-hidden': 'true' })));

  async function add(id, isClue) {
    const [a, b] = await Promise.all([getFlag(answer), getFlag(id)]);
    if (dead) return null;
    const mask = matchMask(b.map, a.map), part = share(mask, a.map);
    const item = { id, mask, share: part < .005 ? 0 : part, isClue };      // a few stray specks are not a match
    const how = map && !isClue && id !== answer ? between(id, answer) : null;
    item.text = `${nameOf(id)}: ${item.share ? `${percent(item.share)} of the flag matches` : 'nothing matches'}`;
    if (how) item.text += `. Go ${how.km.toLocaleString('en-GB')} km ${how.way}`;
    const right = id === answer;
    item.chip = h('button', { class: `fg-chip${isClue ? ' clue' : ''}${right ? ' right' : ''}`, type: 'button', 'aria-label': item.text, 'aria-pressed': 'false', onclick: () => choose(item) },
      h('img', { src: flagURL(id), alt: '' }),
      h('span', { class: 'fg-chip-name' }, nameOf(id)),
      h('span', { class: 'fg-chip-note' }, right ? 'Correct' : how
        ? [h('i', { class: 'fg-arrow', style: `transform:rotate(${how.angle}deg)`, html: ARROW }), `${how.km.toLocaleString('en-GB')} km`]
        : percent(item.share)));
    slots[tried.length].replaceWith(item.chip);
    slots[tried.length] = item.chip;
    tried.push(item);
    return item;
  }

  const masks = () => [...tried.map(t => t.mask), ...extra];
  const addExtra = async id => { extra.push(matchMask((await getFlag(id)).map, (await getFlag(answer)).map)); };
  const tell = text => { status.textContent = text; };
  const tellLeft = before => tell(`${before ? `${before} ` : ''}${plural(round.left, 'guess')} left.`);

  /** Tap a guess to see only what that one matched. Tap again to see everything. */
  function choose(item) {
    if (round.over || busy) return;
    chosen?.chip.setAttribute('aria-pressed', 'false');
    chosen = chosen === item ? null : item;
    if (chosen) { item.chip.setAttribute('aria-pressed', 'true'); board.only(item.mask); tell(`${item.text}.`); }
    else { board.show(masks(), false); tellLeft(); }
  }
  function unchoose() {
    if (!chosen) return;
    chosen.chip.setAttribute('aria-pressed', 'false');
    chosen = null;
  }

  function hint() {
    if (round.over || busy) return;
    const { name, continent } = countryById(answer), letters = name.replace(/^The /, '');
    hints = Math.min(hints + 1, 3);
    tell([`Hint: it is in ${continent}.`, `Hint: it is in ${continent} and starts with ${letters[0]}.`,
      `Hint: it is in ${continent} and starts with ${letters.slice(0, 3)}.`][hints - 1]);
  }

  async function guess(country) {
    if (busy) return;
    const result = round.guess(country.id);
    if (!result) return;
    busy = true;
    picker.clear();
    unchoose();
    if (result === 'twin') {
      on.change(round.save());
      await addExtra(country.id);
      if (dead) return;
      busy = false;
      play('connect');
      board.show(masks());
      picker.refresh();
      tell(`${country.name} has the same design, but it is not the one. That guess was free.`);
      return;
    }
    // Saved before anything is drawn, so closing the game at the wrong moment loses nothing.
    if (round.over) on.end(round.won ? round.made.length : 0); else on.change(round.save());
    const item = await add(country.id);
    if (!item) return;
    busy = false;
    if (!reducedMotion()) item.chip.animate([{ transform: 'scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' });
    if (round.over) { finish(true); return; }
    play(item.share ? 'connect' : 'nope');
    buzz(12);
    board.show(masks());
    tellLeft(item.share ? `${percent(item.share)} of the flag matches ${inText(item.id)}.` : `Nothing matches ${inText(item.id)}.`);
    picker.refresh();
  }

  function finish(fresh) {
    const { name, capital, continent } = countryById(answer), count = round.made.length;
    board.reveal(name, fresh);
    if (fresh) { play(round.won ? 'win' : 'nope'); buzz(round.won ? 30 : 12); }
    picker?.destroy();
    picker = null;
    hintBtn.disabled = true;
    tell(round.won ? `Solved in ${plural(count, 'guess')}.` : 'Out of guesses. This was the flag:');
    const nextBtn = on.next && h('button', { class: 'lp-btn primary', type: 'button', onclick: () => on.next() }, 'Next level');
    answers.replaceChildren(h('div', { class: 'fg-end' },
      h('h2', {}, name),
      h('p', {}, capital && capital !== name ? `Capital: ${capital}. ${continent}.` : `${continent}.`),
      h('div', { class: 'fg-end-buttons' }, nextBtn,
        h('button', { class: 'lp-btn', type: 'button', onclick: () => on.again() }, round.won ? 'Play again' : 'Try again'),
        h('button', { class: 'lp-btn', type: 'button', onclick: () => on.exit() }, 'All levels'))));
    if (matchMedia('(hover: hover)').matches) nextBtn?.focus({ preventScroll: true });
  }

  (async () => {
    const { img } = await getFlag(answer);
    if (dead) return;
    board = createBoard(flagBox, img);
    for (const id of round.clues) await add(id, true);
    for (const id of round.made) await add(id);
    for (const id of round.free) await addExtra(id);
    if (dead) return;
    busy = false;
    if (round.over) { finish(false); return; }
    picker = createPicker(answers, { onGuess: guess, isUsed: round.isUsed, onKey: () => buzz(4) });
    picker.focus();
    if (tried.length || extra.length) { board.show(masks(), false); tellLeft(); }
    else tell('Guess any country. The parts of its flag that match will appear.');
  })().catch(e => { console.error(e); tell('That flag did not load. Go back and try again.'); });

  return { destroy() { dead = true; picker?.destroy(); board?.destroy(); el.remove(); } };
}
