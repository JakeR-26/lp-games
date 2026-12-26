// Join the Dots: home screen (all packs) and pack screen (all levels of one pack).
import { h, settingsDialog } from '../../shared/ui.js';
import { getPacks, getPack } from './levels.js';
import { COLOURS } from './palette.js';
import { shapeOf } from './shape.js';
import { holesOf } from './engine.js';
import { load } from '../../shared/store.js';
import { summary, packResults, nextUnsolved, lastPack, setLastPack } from './progress.js';

// Bright enough to carry dark numbers. Each run of ten levels, and each pack, takes the next one.
const BRIGHT = ['#ff6b6b', '#4fc3ff', '#ffd23f', '#4be08a', '#ff9a3d', '#c79bff', '#2fe0d0', '#ff8ad0'];
const bright = i => BRIGHT[i % BRIGHT.length];

const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const BACK = icon('<path d="M15 5l-7 7 7 7"/>');
const COG = icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>');
const CLOCK = icon('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>');
const STAR = '<svg class="fp-star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z"/></svg>';

const sizeText = size => (typeof size === 'number' ? `${size}×${size}` : String(size ?? '').replace(/(\d)\s*x\s*(?=\d)/gi, '$1×'));
const levelHref = (id, i) => `#/pack/${encodeURIComponent(id)}/${i + 1}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function header(backHref, backLabel, ...middle) {
  return h('header', { class: 'fp-top' }, h('div', { class: 'fp-top-in' },
    h('a', { class: 'lp-icon-btn', href: backHref, 'aria-label': backLabel, html: BACK }),
    h('div', { class: 'fp-title' }, middle),
    h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Settings', html: COG, onclick: () => settingsDialog(['sound', 'haptics', 'labels']) })));
}

/** Progress as a line on its way to its second dot. */
function line(done, count) {
  const p = count ? Math.min(1, done / count) : 0;
  return h('span', { class: `fp-line${p === 1 ? ' full' : ''}${done ? '' : ' none'}`, style: `--p:${p.toFixed(4)}`, 'aria-hidden': 'true' }, h('i'));
}

/** The level's starting board, as a small picture. */
function preview(level) {
  const holes = new Set(holesOf(level)), bridges = new Set(level.b || []), { width, height, cell } = shapeOf(level);
  let s = '';
  for (let c = 0; c < level.w * level.h; c++) {
    if (holes.has(c)) continue;
    const [x, y, ux, uy, vx, vy] = cell(c).at;
    s += `<rect class="${bridges.has(c) ? 'br' : ''}" transform="matrix(${ux} ${uy} ${vx} ${vy} ${x} ${y})" x=".04" y=".04" width=".92" height=".92" rx=".14"/>`;
  }
  level.p.forEach((pair, i) => pair.forEach(c => {
    const { x, y } = cell(c);
    s += `<circle cx="${x}" cy="${y}" r=".33" fill="${COLOURS[i % COLOURS.length].hex}"/>`;
  }));
  return `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${s}</svg>`;
}

const snapshot = () => new Date().toDateString() + JSON.stringify([load('flow:progress', null), load('flow:daily', '')]);

/**
 * Shared frame: shows a message instead of a blank page when level files cannot be loaded, and draws the screen again
 * on coming back to it if the day or the saved progress has changed. A home screen app can stay open for days.
 */
function screen(root, className, build) {
  const el = h('div', { class: `fp ${className}` });
  let turn = 0, shown = '';
  const run = () => {
    const mine = ++turn, alive = () => mine === turn;
    shown = snapshot();
    el.replaceChildren();
    build(el, alive).catch(() => {
      if (!alive()) return;
      el.querySelector('.fp-main')?.remove();
      el.append(h('div', { class: 'fp-main fp-sorry' }, h('p', { role: 'alert' }, 'The levels did not load. Check your connection and try again.'),
        h('button', { class: 'lp-btn primary', type: 'button', onclick: run }, 'Try again')));
    });
  };
  const back = () => { if (!document.hidden && snapshot() !== shown) run(); };
  document.addEventListener('visibilitychange', back);
  addEventListener('pageshow', back);
  root.append(el);
  run();
  return { destroy() { turn = -1; document.removeEventListener('visibilitychange', back); removeEventListener('pageshow', back); el.remove(); } };
}

// ---------- Home ----------

let homeScroll = 0;   // so coming back from a pack lands on the same row

function continueCard(packs, sums, alive) {
  const last = lastPack();
  let from = packs.findIndex(p => p.id === last);
  const started = from >= 0;
  if (from < 0) from = 0;
  // The last pack, or the next one along that still has something to solve.
  const order = [...packs.slice(from), ...packs.slice(0, from)];
  const pack = order.find(p => sums.get(p.id).next >= 0);
  if (!pack) {
    return h('div', { class: 'fp-go done', style: '--c:#ffd23f' }, h('div', { class: 'fp-go-text' },
      h('b', {}, 'Every level solved'), h('span', {}, 'Choose any pack to go for perfect, or try the time trial.'), line(1, 1)));
  }
  const { next, done } = sums.get(pack.id), verb = started ? 'Continue' : 'Start here';
  const board = h('span', { class: 'fp-preview' });
  getPack(pack.id).then(levels => { if (alive() && levels[next]) board.innerHTML = preview(levels[next]); }).catch(() => {});
  return h('a', { class: 'fp-go', href: levelHref(pack.id, next), style: `--c:${bright(packs.indexOf(pack))}`, 'aria-label': `${verb}: ${pack.name}, level ${next + 1}`, onclick: () => setLastPack(pack.id) },
    board,
    h('span', { class: 'fp-go-text' }, h('small', {}, pack.name), h('b', {}, `Level ${next + 1}`), line(done, pack.count), h('em', {}, verb)));
}

function packRow(pack, sum, i) {
  const { done, perfect } = sum, size = sizeText(pack.size);
  return h('a', {
    class: 'fp-pack', href: `#/pack/${encodeURIComponent(pack.id)}`, style: `--c:${bright(i)}`,
    'aria-label': `${pack.name}, ${size}, ${done} of ${pack.count} solved, ${perfect} perfect`,
  },
    h('span', { class: `fp-size${size.length > 5 || pack.group === 'Cubes' ? ' long' : ''}` }, size),
    h('span', { class: 'fp-name' }, pack.name),
    h('span', { class: 'fp-count' }, perfect > 0 && h('span', { class: 'fp-perfect', html: `${STAR}${perfect}` }), h('span', {}, `${done}/${pack.count}`)),
    line(done, pack.count));
}

export function showHome(root) {
  const view = screen(root, 'fp-home', async (el, alive) => {
    el.append(header('../', 'All games', h('h1', {}, 'Join the Dots')));
    const packs = await getPacks();
    if (!alive()) return;
    const sums = summary(packs), today = new Date();
    let dailyNote;
    const groups = new Map();
    packs.forEach((p, i) => groups.set(p.group, [...(groups.get(p.group) || []), packRow(p, sums.get(p.id), i)]));
    const total = packs.reduce((n, p) => n + p.count, 0), solved = packs.reduce((n, p) => n + sums.get(p.id).done, 0);

    el.append(h('div', { class: 'fp-main' },
      h('section', { class: 'fp-play', 'aria-label': 'Play' },
        continueCard(packs, sums, alive),
        h('div', { class: 'fp-extra' },
          h('a', { class: 'fp-tile', href: '#/daily', style: '--c:#ff9a3d' },
            h('span', { class: 'fp-badge', 'aria-hidden': 'true' }, today.getDate()),
            h('b', {}, 'Daily puzzle'), dailyNote = h('small', {}, today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))),
          h('a', { class: 'fp-tile', href: '#/trial', style: '--c:#2fe0d0' },
            h('span', { class: 'fp-badge', html: CLOCK }),
            h('b', {}, 'Time trial'), h('small', {}, 'Solve as many as you can'))),
        h('p', { class: 'fp-total' }, `${solved.toLocaleString('en-GB')} of ${total.toLocaleString('en-GB')} levels solved`)),
      h('div', { class: 'fp-groups' }, [...groups].map(([name, rows]) =>
        h('section', {}, h('h2', {}, name), h('div', { class: 'fp-list' }, rows))))));
    if (homeScroll) scrollTo(0, homeScroll);
    // The home screen can be drawn without this, so it does not wait for it.
    const daily = await import('./daily.js').catch(() => null);
    if (daily?.resultAt(daily.clean(load('flow:daily', '')), daily.indexOf(daily.todayOf(today)))) dailyNote.textContent = 'Solved today. Back tomorrow with a new one.';
  });
  const onScroll = () => { homeScroll = scrollY; };
  addEventListener('scroll', onScroll, { passive: true });
  return { destroy() { removeEventListener('scroll', onScroll); view.destroy(); } };
}

// ---------- One pack ----------

function levelLink(id, i, results, next) {
  const r = results[i], state = r ? (r.perfect ? 'perfect' : `solved in ${plural(r.moves, 'move')}`) : i === next ? 'next to solve' : 'not solved';
  // Neighbouring solved levels in the same run of ten are joined up, like dots on the board.
  const right = r && i % 10 < 9 && results[i + 1], left = r && i % 10 > 0 && results[i - 1];
  return h('a', {
    class: `fp-lv${r ? ' done' : ''}${r?.perfect ? ' perfect' : ''}${right ? ' r' : ''}${left ? ' l' : ''}${i === next ? ' next' : ''}`,
    href: levelHref(id, i), 'aria-label': `Level ${i + 1}, ${state}`,
  }, h('span', { html: `${i + 1}${r?.perfect ? STAR : ''}` }));
}

export function showPack(root, id, nav) {
  return screen(root, 'fp-levels', async (el, alive) => {
    const pack = (await getPacks()).find(p => p.id === id);
    if (!alive()) return;
    if (!pack) { nav('#/'); return; }
    const results = packResults(id).slice(0, pack.count), next = nextUnsolved(id, pack.count);
    const done = results.filter(Boolean).length, perfect = results.filter(r => r?.perfect).length;

    const runs = [];
    for (let from = 0; from < pack.count; from += 10) {
      const kids = [];
      for (let i = from; i < Math.min(from + 10, pack.count); i++) kids.push(levelLink(id, i, results, next));
      runs.push(h('div', { class: 'fp-run', style: `--c:${bright(from / 10)}` }, kids));
    }
    el.append(
      header('#/', 'All packs', h('h1', {}, pack.name), h('p', {}, `${sizeText(pack.size)} · ${done} of ${pack.count} solved`)),
      h('div', { class: 'fp-main' },
        h('div', { class: 'fp-key' },
          h('span', {}, h('i', { class: 'ring' }), 'Solved'),
          h('span', {}, h('i', { class: 'dot' }), `Perfect: one move per colour (${perfect})`)),
        h('nav', { class: 'fp-board', 'aria-label': 'Levels', onclick: e => { if (e.target.closest('a')) setLastPack(id); } }, runs)));
    const target = el.querySelector('.next');
    scrollTo(0, 0);
    if (target && next >= 10) target.scrollIntoView({ block: 'center' });
  });
}
