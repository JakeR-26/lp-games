// The front page: choose a difficulty, carry on, or pick any level. Solved levels show their country's outline.
import { h, settingsDialog } from '../../shared/ui.js';
import { countryById } from '../../shared/countries.js';
import { DIFFICULTIES, orderOf } from './levels.js';
import { nextUnsolved, solvedIn } from './progress.js';
import { thumbnail } from './map.js';
import { BACK, SLIDERS, stars } from './icons.js';

export function showList(root, { world, level, onPick, onPlay }) {
  const order = orderOf(level.id), done = solvedIn(level.id), next = nextUnsolved(level.id);
  const count = id => orderOf(id).filter(c => solvedIn(id)[c]).length;

  const tabs = h('div', { class: 'ol-tabs', role: 'group', 'aria-label': 'Difficulty' }, DIFFICULTIES.map(d =>
    h('button', { type: 'button', 'aria-pressed': String(d === level), onclick: () => { if (d !== level) onPick(d.id); } },
      h('strong', {}, d.name), h('span', {}, `${count(d.id)} of ${order.length}`))));

  const tiles = order.map((id, i) => {
    const n = i + 1;
    if (!done[id]) return h('button', { type: 'button', 'data-n': n, 'aria-label': `Level ${n}`, class: n === next ? 'next' : null }, n);
    const { d, specks } = thumbnail(world, id, 48);
    return h('button', { type: 'button', 'data-n': n, class: 'done', 'aria-label': `Level ${n}, ${countryById(id).name}, ${done[id]} of 3 stars`,
      html: `<svg class="ol-mini${specks ? ' specks' : ''}" viewBox="0 0 48 48" aria-hidden="true"><path d="${d}"/></svg>${stars(done[id])}` });
  });
  const grid = h('div', { class: 'ol-grid', role: 'group', 'aria-label': 'Levels',
    onclick: e => { const b = e.target.closest('button'); if (b) onPlay(Number(b.dataset.n)); } }, tiles);

  const page = h('section', { class: 'ol-list' },
    h('header', {}, h('a', { class: 'lp-icon-btn', href: '../', 'aria-label': 'All games', html: BACK }), h('h1', {}, 'Name the Country'),
      h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Settings', html: SLIDERS, onclick: () => settingsDialog(['sound', 'haptics']) })),
    tabs, h('p', { class: 'ol-about' }, level.about),
    h('button', { class: 'lp-btn primary ol-play', type: 'button', onclick: () => onPlay(next ?? 1 + Math.floor(Math.random() * order.length)) },
      next ? `Play level ${next}` : 'All done. Play one again'),
    grid,
    h('p', { class: 'ol-credit' }, 'Map: Natural Earth, and © OpenStreetMap contributors for the smallest countries.'));
  root.append(page);
  return { destroy() { page.remove(); } };
}
