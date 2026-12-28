// Routes: #/ packs, #/tour levels of a pack, #/tour/12 one level.
import { h } from '../../shared/ui.js';
import '../../shared/pwa.js';
import { getPacks, loadFlags } from './data.js';
import { showPacks, showLevels } from './menu.js';
import { startRound } from './game.js';
import { record, unfinished, keepUnfinished } from './progress.js';
import { unlockAudio } from '../../flow/js/sound.js';

const root = document.getElementById('app');
let current = null, visit = 0;

function play(pack, n, mine) {
  const [answer, ...clues] = pack.levels[n - 1];
  const start = guesses => startRound(root, { title: `${pack.name} ${n}`, answer, clues, limit: pack.guesses, map: pack.map, guesses }, {
    exit: () => { location.hash = `#/${pack.id}`; },
    // Moving between levels should not fill up the Back button.
    next: n < pack.levels.length ? () => location.replace(`#/${pack.id}/${n + 1}`) : null,
    change: list => keepUnfinished(pack.id, n, list),
    end: count => record(pack.id, n, count),
    again: () => { if (mine === visit) { current.destroy(); current = start([]); } },
  });
  return start(unfinished(pack.id, n));
}

function message(text, ...actions) {
  const el = h('div', { class: 'fg-menu fg-message' }, h('p', { role: 'alert' }, text), actions);
  root.append(el);
  return { destroy() { el.remove(); } };
}

async function route() {
  const mine = ++visit, [id, level] = location.hash.replace(/^#\/?/, '').split('/');
  let packs = null;
  try { [packs] = await Promise.all([getPacks(), loadFlags()]); } catch (e) { console.error(e); }
  if (mine !== visit) return;        // the player has already moved on
  current?.destroy();
  document.querySelectorAll('dialog.lp-dialog').forEach(d => d.remove());
  root.replaceChildren();
  scrollTo(0, 0);
  const pack = packs?.find(p => p.id === id), n = Number(level);
  if (!packs) current = message('The flags did not load. Check your connection and try again.', h('button', { class: 'lp-btn primary', type: 'button', onclick: route }, 'Try again'));
  else if (pack && Number.isInteger(n) && n >= 1 && n <= pack.levels.length) current = play(pack, n, mine);
  else if (pack) current = showLevels(root, pack);
  else current = showPacks(root, packs);
}

// Phones only allow sound after a touch.
const wake = () => { removeEventListener('pointerup', wake, true); removeEventListener('keydown', wake, true); unlockAudio(); };
addEventListener('pointerup', wake, true);
addEventListener('keydown', wake, true);
addEventListener('hashchange', route);
route();
