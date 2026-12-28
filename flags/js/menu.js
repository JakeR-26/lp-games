// The packs, and the levels of one pack. Solved levels turn into the flag that was found.
import { h } from '../../shared/ui.js';
import { countryById } from '../../shared/countries.js';
import { flagURL } from './data.js';
import { results, lastPack } from './progress.js';
import { BACK } from './icons.js';

const top = (href, label, title) => h('header', { class: 'fg-top' },
  h('a', { class: 'lp-icon-btn', href, 'aria-label': label, html: BACK }), h('h1', {}, title), h('span'), h('span'));
const nextOf = list => { const i = list.findIndex(r => !r.solved && !r.missed); return i >= 0 ? i : list.findIndex(r => !r.solved); };

export function showPacks(root, packs) {
  const last = lastPack();
  const cards = packs.map(p => {
    const list = results(p.id, p.levels.length), done = list.filter(r => r.solved).length, next = nextOf(list);
    const found = list.flatMap((r, i) => r.solved ? [p.levels[i][0]] : []).slice(-5);
    return h('article', { class: 'fg-pack' },
      h('h2', {}, p.name), h('p', {}, p.about),
      h('div', { class: 'fg-found', 'aria-hidden': 'true' }, Array.from({ length: 5 }, (_, i) => found[i] ? h('img', { src: flagURL(found[i]), alt: '' }) : h('span'))),
      h('p', { class: 'fg-count' }, `${done} of ${p.levels.length} flags found`),
      h('div', { class: 'fg-pack-buttons' },
        next >= 0 && h('a', { class: `lp-btn${(last ?? packs[0].id) === p.id ? ' primary' : ''}`, href: `#/${p.id}/${next + 1}` }, `Play level ${next + 1}`),
        h('a', { class: 'lp-btn', href: `#/${p.id}` }, 'All levels')));
  });
  const el = h('div', { class: 'fg-menu' }, top('../', 'All games', 'Flag Match'),
    h('p', { class: 'fg-lead' }, 'Guess a country. Wherever its flag has the same colour in the same place as the hidden flag, that part appears.'),
    h('div', { class: 'fg-packs' }, cards));
  root.append(el);
  return { destroy() { el.remove(); } };
}

export function showLevels(root, pack) {
  const list = results(pack.id, pack.levels.length), next = nextOf(list);
  const links = list.map(({ solved, missed }, i) => {
    const n = i + 1, id = pack.levels[i][0];
    const state = solved ? `${countryById(id).name}, solved in ${solved}` : missed ? 'not solved yet' : i === next ? 'next' : 'not played';
    return h('a', { class: `fg-level${missed ? ' missed' : ''}${i === next ? ' next' : ''}`, href: `#/${pack.id}/${n}`, 'aria-label': `Level ${n}, ${state}` },
      solved ? h('img', { src: flagURL(id), alt: '', loading: 'lazy' }) : h('b', {}, n), h('small', {}, solved ? `${n}` : missed ? 'Try again' : ''));
  });
  const el = h('div', { class: 'fg-menu' }, top('#/', 'All packs', pack.name),
    h('p', { class: 'fg-lead' }, `${pack.about} ${list.filter(r => r.solved).length} of ${list.length} flags found.`),
    h('nav', { class: 'fg-levels', 'aria-label': 'Levels' }, links));
  root.append(el);
  if (next > 15) links[next].scrollIntoView({ block: 'center' });
  return { destroy() { el.remove(); } };
}
