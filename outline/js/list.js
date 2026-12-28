// Every level of one difficulty. Solved levels show their country's outline.
import { h } from '../../shared/ui.js';
import { countryById } from '../../shared/countries.js';
import { orderOf } from './levels.js';
import { nextUnsolved, solvedIn } from './progress.js';
import { thumbnail } from './map.js';
import { BACK, stars } from './icons.js';

export function showList(root, { world, level, go }) {
  const order = orderOf(level.id), done = solvedIn(level.id), next = nextUnsolved(level.id);
  const tiles = order.map((id, i) => {
    const n = i + 1;
    if (!done[id]) return h('button', { type: 'button', 'data-n': n, 'aria-label': `Level ${n}`, class: n === next ? 'next' : null }, n);
    const { d, specks } = thumbnail(world, id, 48);
    return h('button', { type: 'button', 'data-n': n, class: 'done', 'aria-label': `Level ${n}, ${countryById(id).name}, ${done[id]} of 3 stars`,
      html: `<svg class="ol-mini${specks ? ' specks' : ''}" viewBox="0 0 48 48" aria-hidden="true"><path d="${d}"/></svg>${stars(done[id])}` });
  });
  const page = h('section', { class: 'ol-list' },
    h('header', {}, h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Back', html: BACK, onclick: () => go('#/') }),
      h('h1', {}, `${level.name} levels`), h('p', {}, `${order.filter(c => done[c]).length} of ${order.length}`)),
    h('div', { class: 'ol-grid', role: 'group', 'aria-label': 'Levels',
      onclick: e => { const b = e.target.closest('button'); if (b) go(`#/${level.id}/${b.dataset.n}`); } }, tiles),
    h('p', { class: 'ol-credit' }, 'Map: Natural Earth, and © OpenStreetMap contributors for the smallest countries.'));
  root.append(page);
  return { destroy() { page.remove(); } };
}
