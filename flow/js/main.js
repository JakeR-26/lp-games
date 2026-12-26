// Routes. Each screen is loaded the first time it is opened and fully removed before the next one.
import { h } from '../../shared/ui.js';
import '../../shared/pwa.js';
import { getPacks, getPack } from './levels.js';

const root = document.getElementById('app');
let current = null, visit = 0;

const nav = hash => { location.hash = hash; };
// Moving between levels should not fill up the Back button.
const swap = hash => location.replace(hash);

function message(title, text, ...links) {
  const el = h('section', { class: 'fl-message' }, h('h1', {}, title), h('p', {}, text), h('div', { class: 'fl-links' }, links));
  root.append(el);
  return { destroy() { el.remove(); } };
}
const link = (href, label, primary) => h('a', { class: `lp-btn ${primary ? 'primary' : ''}`, href }, label);
const notFound = what => () => message(`We can't find that ${what}`, 'The link may be old. There are plenty more to play.', link('#/', 'See all levels', true));

async function openLevel(id, n) {
  const pack = (await getPacks()).find(p => p.id === id);
  if (!pack) return notFound('pack');
  const [levels, { startLevel }, { recordWin }] = await Promise.all([getPack(id), import('./game.js'), import('./progress.js')]);
  const level = levels[n - 1];
  if (!level) return notFound('level');
  const to = i => () => swap(`#/pack/${id}/${i}`);
  return () => startLevel(root, {
    pack, index: n - 1, level, title: `${pack.name} ${n}`,
    onExit: () => nav(`#/pack/${id}`),
    onNext: n < levels.length ? to(n + 1) : null,
    onPrev: n > 1 ? to(n - 1) : null,
    onWin: result => recordWin(id, n - 1, result),
  });
}

// Some browsers remember a module that failed to load, so once back online only a reload fetches it again.
const retry = () => { if (navigator.onLine) location.reload(); else route(); };

/** Loads whatever the route needs and returns a function that shows it. */
async function prepare([page, id, n]) {
  if (page === 'pack' && n) return openLevel(id, Number(n));
  if (page === 'pack' && id) {
    const [{ showPack }, packs] = await Promise.all([import('./packs.js'), getPacks()]);
    return packs.some(p => p.id === id) ? () => showPack(root, id, nav) : notFound('pack');
  }
  if (page === 'trial') { const { showTrial } = await import('./trial.js'); return () => showTrial(root, nav); }
  if (page === 'daily') {
    const { showDaily, playDaily } = await import('./daily.js');
    return () => id ? playDaily(root, id, nav) : showDaily(root, nav);
  }
  const { showHome } = await import('./packs.js');
  return () => showHome(root, nav);
}

async function route() {
  const mine = ++visit;
  let show;
  try {
    show = await prepare(location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent));
  } catch (e) {
    console.error(e);
    show = () => message('That did not load', 'You may be offline. Try again in a moment.',
      h('button', { class: 'lp-btn primary', type: 'button', onclick: retry }, 'Try again'), link('#/', 'See all levels'));
  }
  if (mine !== visit) return;       // the player has already moved on
  current?.destroy();
  document.querySelectorAll('dialog.lp-dialog').forEach(d => d.remove());
  root.replaceChildren();
  scrollTo(0, 0);
  current = show();
}

// Phones only allow sound after a touch; pointerup and keydown are the events that count.
const wake = async () => {
  removeEventListener('pointerup', wake, true);
  removeEventListener('keydown', wake, true);
  (await sound).unlockAudio();
};
const sound = import('./sound.js');
addEventListener('pointerup', wake, true);
addEventListener('keydown', wake, true);

addEventListener('hashchange', route);
route();
