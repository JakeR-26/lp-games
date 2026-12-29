// The character creator. Every choice shows at once on the character and is saved as it is made.
// Locked clothes can be tried on: they show on the character but are only saved once they are unlocked.
import { h, reducedMotion } from '../../shared/ui.js';
import { buzz } from '../../shared/store.js';
import { person } from './person.js';
import { SLOTS, TABS, getLook, isOpen, randomLook, saveLook, tickets, unlock } from './wardrobe.js';
import { blinking, hop, wave } from './moves.js';

const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const DICE = icon('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01"/>');
const UNDO = icon('<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/>');

const LOCK = icon('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
export const TICKET = icon('<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM14 7v2m0 2v2m0 2v2"/>');
export const count = n => `${n} ticket${n === 1 ? '' : 's'}`;

export function showCreator(root, { go }) {
  let look = getLook(), tab = TABS[0];
  let trying = null;                          // { slot, id } of a locked item on show
  const before = [];                          // looks to step back through
  const me = h('div', { class: 'ar-me' });
  const undo = h('button', { class: 'lp-btn ar-small', type: 'button', disabled: true, onclick: stepBack });
  undo.innerHTML = `${UNDO}Undo`;
  const options = h('div', { class: 'ar-options' });

  const bar = h('div', { class: 'ar-buy', role: 'status', hidden: true }), purse = h('p', { class: 'ar-pot ar-purse' });
  const paintPurse = () => { purse.innerHTML = `${TICKET}<b>${tickets()}</b>`; purse.setAttribute('aria-label', count(tickets())); };

  function tryOn(slot, id) {
    trying = { slot, id };
    const item = SLOTS[slot].find(x => x.id === id), short = item.tickets - tickets();
    const say = item.needs ? `Win ${item.needs.map(n => SLOTS[slot].find(x => x.id === n).name).join(' and ')} first` : short > 0 ? `${count(short)} to go` : count(item.tickets);
    me.innerHTML = person({ ...look, [slot]: id }); hop(me);
    bar.replaceChildren(h('p', {}, h('b', {}, item.name), say),
      item.needs ? '' : h('button', { class: 'lp-btn primary', type: 'button', disabled: short > 0, onclick: buy }, 'Unlock'));
    bar.hidden = false;
    // The bar takes some of the room, so keep the chosen picture in sight.
    options.querySelector(`[data-slot="${slot}"] :checked`)?.parentElement.scrollIntoView({ block: 'nearest' });
  }
  function buy() {
    const { slot, id } = trying;
    if (!unlock(slot, id)) return;
    paintPurse(); change({ ...look, [slot]: id }); fill(); wave(me);
    options.querySelector(`[data-slot="${slot}"] :checked`)?.focus({ preventScroll: true });
  }
  /** Takes off anything only being tried on. */
  function takeOff() { trying = null; bar.hidden = true; }

  function show(next) {
    takeOff();
    look = next; saveLook(look);
    me.innerHTML = person(look); hop(me); buzz(8);
    undo.disabled = !before.length;
  }
  function change(next) { before.push(look); if (before.length > 40) before.shift(); show(next); }
  function stepBack() { if (before.length) { show(before.pop()); fill(); } }

  /** Redraws the little pictures. `except` is the row just used: its own pictures have not changed. */
  function pictures(except) {
    for (const g of tab.groups) if (g.box && g.slot !== except)
      for (const label of options.querySelectorAll(`[data-slot="${g.slot}"] label`)) label.lastElementChild.innerHTML = person({ ...look, ...Object.fromEntries((g.without ?? []).map(s => [s, 'none'])), [g.slot]: label.firstElementChild.value }, g.box);
  }
  function pick(slot, id) {
    if (!isOpen(slot, id)) { tryOn(slot, id); return; }
    const other = trying && trying.slot !== slot ? trying.slot : null;
    if (look[slot] === id) { takeOff(); me.innerHTML = person(look); } else change({ ...look, [slot]: id });
    // Choosing something else takes off what was being tried on, so its row goes back to what is worn.
    if (other) for (const i of options.querySelectorAll(`[data-slot="${other}"] input`)) i.checked = i.value === look[other];
    pictures(slot);
  }
  function fill() {
    options.replaceChildren(...tab.groups.map(g => h('fieldset', { 'data-slot': g.slot, class: g.box ? 'ar-styles' : 'ar-colours' }, h('legend', {}, g.name),
      h('div', {}, SLOTS[g.slot].map(x => { const open = isOpen(g.slot, x.id); return h('label', { title: x.name, class: g.box === 'side' && 'whole' },
        h('input', { type: 'radio', name: `ar-${g.slot}`, value: x.id, checked: look[g.slot] === x.id, 'aria-label': open ? x.name : `${x.name}, locked${x.needs ? '' : `, ${count(x.tickets)}`}`,
          onchange: () => pick(g.slot, x.id) }),
        !open && h('em', { html: LOCK + (x.tickets ?? '') }),
        h('span', { style: x.colour && `background:${x.colour}` })); })))));
    pictures();
  }

  const tabs = h('fieldset', { class: 'ar-tabs' }, h('legend', { class: 'ar-hidden' }, 'What to change'), TABS.map(t => h('label', {},
    h('input', { type: 'radio', name: 'ar-tab', checked: t === tab, onchange: e => { e.target.parentElement.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); if (trying) { takeOff(); me.innerHTML = person(look); } tab = t; fill(); options.scrollTop = 0; } }), h('span', {}, t.name))));
  const page = h('main', { class: 'ar-creator' },
    h('header', {}, h('h1', {}, 'Your character'), purse, h('button', { class: 'lp-btn primary ar-done', type: 'button', onclick: () => { saveLook(look); go('#/'); } }, 'Done')),
    h('div', { class: 'ar-stage' }, me,
      h('div', { class: 'ar-tools' }, h('button', { class: 'lp-btn ar-small', type: 'button', html: `${DICE}Surprise me`, onclick: () => { change(randomLook()); fill(); } }), undo)),
    h('div', { class: 'ar-panel ar-choices' }, tabs, options, bar));
  root.append(page);
  me.innerHTML = person(look); paintPurse();
  me.addEventListener('click', () => { hop(me); wave(me); });
  fill();
  const stop = blinking(me);
  return { destroy() { stop(); page.remove(); } };
}
