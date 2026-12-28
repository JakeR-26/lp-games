// The character creator. Every choice shows at once on the character and is saved as it is made.
import { h } from '../../shared/ui.js';
import { buzz } from '../../shared/store.js';
import { person } from './person.js';
import { SLOTS, TABS, getLook, randomLook, saveLook } from './wardrobe.js';
import { blinking, hop, wave } from './moves.js';

const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const DICE = icon('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01"/>');
const UNDO = icon('<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/>');

export function showCreator(root, { go }) {
  let look = getLook(), tab = TABS[0];
  const before = [];                          // looks to step back through
  const me = h('div', { class: 'ar-me' });
  const undo = h('button', { class: 'lp-btn ar-small', type: 'button', disabled: true, onclick: stepBack });
  undo.innerHTML = `${UNDO}Undo`;
  const options = h('div', { class: 'ar-options' });

  function show(next) {
    look = next; saveLook(look);
    me.innerHTML = person(look); hop(me); buzz(8);
    undo.disabled = !before.length;
  }
  function change(next) { before.push(look); if (before.length > 40) before.shift(); show(next); }
  function stepBack() { if (before.length) { show(before.pop()); fill(); } }

  /** Redraws the little pictures. `except` is the row just used: its own pictures have not changed. */
  function pictures(except) {
    for (const g of tab.groups) if (g.box && g.slot !== except)
      for (const label of options.querySelectorAll(`[data-slot="${g.slot}"] label`)) label.lastElementChild.innerHTML = person({ ...look, [g.slot]: label.firstElementChild.value }, g.box);
  }
  function fill() {
    options.replaceChildren(...tab.groups.map(g => h('fieldset', { 'data-slot': g.slot, class: g.box ? 'ar-styles' : 'ar-colours' }, h('legend', {}, g.name),
      h('div', {}, SLOTS[g.slot].map(x => h('label', { title: x.name },
        h('input', { type: 'radio', name: `ar-${g.slot}`, value: x.id, checked: look[g.slot] === x.id, 'aria-label': x.name,
          onchange: () => { change({ ...look, [g.slot]: x.id }); pictures(g.slot); } }),
        h('span', { style: x.colour && `background:${x.colour}` })))))));
    pictures();
  }

  const tabs = h('fieldset', { class: 'ar-tabs' }, h('legend', { class: 'ar-hidden' }, 'What to change'), TABS.map(t => h('label', {},
    h('input', { type: 'radio', name: 'ar-tab', checked: t === tab, onchange: () => { tab = t; fill(); options.scrollTop = 0; } }), h('span', {}, t.name))));
  const page = h('main', { class: 'ar-creator' },
    h('header', {}, h('h1', {}, 'Your character'), h('button', { class: 'lp-btn primary ar-done', type: 'button', onclick: () => { saveLook(look); go('#/'); } }, 'Done')),
    h('div', { class: 'ar-stage' }, me,
      h('div', { class: 'ar-tools' }, h('button', { class: 'lp-btn ar-small', type: 'button', html: `${DICE}Surprise me`, onclick: () => { change(randomLook()); fill(); } }), undo)),
    h('div', { class: 'ar-panel' }, tabs, options));
  root.append(page);
  me.innerHTML = person(look);
  me.addEventListener('click', () => { hop(me); wave(me); });
  fill();
  const stop = blinking(me);
  return { destroy() { stop(); page.remove(); } };
}
