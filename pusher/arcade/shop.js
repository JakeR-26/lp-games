// The ticket shop: prizes to buy with tickets, and a shelf that shows which of them the player has. Prizes that can be held, worn on
// the back or kept at the character's side can be given to the character from here.
import { dialog, h } from '../../shared/ui.js';
import { buzz } from '../../shared/store.js';
import { TICKET, count } from './creator.js';
import { PRIZES, prizeArt } from './prizes.js';
import { SLOTS, getLook, isOpen, saveLook, tickets, unlock } from './wardrobe.js';
import { hop } from './moves.js';

const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 5 5 9-11"/></svg>';
const VIEWS = [{ id: 'shop', name: 'Prizes' }, { id: 'shelf', name: 'Your shelf' }];
/** The arrangement this prize is part of, once every prize in it is owned. */
const together = p => SLOTS[p.slot]?.find(x => x.needs?.includes(p.id) && isOpen(p.slot, x.id));
const has = p => isOpen(p.slot, p.id);

export function showShop(root, { go }) {
  let view = 'shop', chosen = null;
  const purse = h('p', { class: 'ar-pot ar-purse' }), tally = h('p', { class: 'ar-tally', role: 'status' }), done = h('i');
  const grid = h('div', { class: 'ar-prizes' }), bar = h('div', { class: 'ar-buy', role: 'status', hidden: true });
  const cells = PRIZES.map(p => {
    const el = h('button', { type: 'button', onclick: () => choose(p) }, h('span', { html: prizeArt(p) }), h('em'));
    grid.append(el);
    return { p, el, tag: el.lastElementChild };
  });

  function paint() {
    const money = tickets(), got = PRIZES.filter(has).length;
    purse.innerHTML = `${TICKET}<b>${money}</b>`; purse.setAttribute('aria-label', count(money));
    tally.textContent = got === PRIZES.length ? 'You have every prize!' : `${got} of ${PRIZES.length} prizes`;
    done.style.transform = `scaleX(${got / PRIZES.length})`;
    grid.classList.toggle('shelf', view === 'shelf');
    for (const { p, el, tag } of cells) {
      const mine = has(p);
      el.classList.toggle('got', mine); el.classList.toggle('dear', !mine && p.tickets > money);
      el.setAttribute('aria-pressed', String(p === chosen));
      el.setAttribute('aria-label', `${p.name}, ${mine ? 'yours' : count(p.tickets)}`);
      tag.innerHTML = mine ? TICK : TICKET + p.tickets;
    }
    paintBar();
  }
  function paintBar() {
    const p = chosen;
    bar.hidden = !p;
    if (!p) return;
    const short = p.tickets - tickets(), button = (text, act, off) => h('button', { class: 'lp-btn primary', type: 'button', disabled: off, onclick: act }, text);
    let say, act = null;
    if (!has(p)) { say = short > 0 ? `${count(short)} to go` : count(p.tickets); act = button('Get it', buy, short > 0); }
    else if (p.slot === 'prize') say = 'On your shelf';
    else if (together(p) && getLook()[p.slot] !== together(p).id) { say = `${together(p).name}!`; act = button('Sit them together', () => give(together(p).id)); }
    else if ([p.id, together(p)?.id].includes(getLook()[p.slot])) { say = 'With your character'; act = button('Put it back', () => give('none')); }
    else { say = 'On your shelf'; act = button('Give to character', () => give(p.id)); }
    bar.replaceChildren(h('p', {}, h('b', {}, p.name), say), act ?? '');
  }
  function choose(p) {
    chosen = p; paint();
    cells.find(c => c.p === p).el.scrollIntoView({ block: 'nearest' });
  }
  function give(id) { saveLook({ ...getLook(), [chosen.slot]: id }); buzz(8); paintBar(); }
  function buy() {
    if (has(chosen) || !unlock(chosen.slot, chosen.id)) { paint(); return; }
    buzz(15); paint(); hop(cells.find(c => c.p === chosen).el);
    if (PRIZES.every(has)) dialog({ title: 'You got them all!', body: `All ${PRIZES.length} prizes are on your shelf. The shop is empty.`, actions: [{ label: 'Hooray', value: true, primary: true }] });
  }

  const tabs = h('fieldset', { class: 'ar-tabs two' }, h('legend', { class: 'ar-hidden' }, 'What to look at'), VIEWS.map(v => h('label', {},
    h('input', { type: 'radio', name: 'ar-view', checked: v.id === view, onchange: () => { view = v.id; chosen = null; paint(); grid.scrollTop = 0; } }), h('span', {}, v.name))));
  const page = h('main', { class: 'ar-shop' },
    h('header', {}, h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Menu', html: BACK, onclick: () => go('#/') }), h('h1', {}, 'Ticket shop'), purse),
    h('div', { class: 'ar-panel' }, tabs, h('div', { class: 'ar-count' }, tally, h('div', { class: 'ar-bar', 'aria-hidden': 'true' }, done)), grid, bar));
  root.append(page);
  paint();
  return { destroy() { page.remove(); } };
}
