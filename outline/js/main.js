// Routes: #/ and #/easy show the level list, #/easy/12 plays a level.
import { h } from '../../shared/ui.js';
import '../../shared/pwa.js';
import { unlockAudio } from '../../flow/js/sound.js';
import { difficulty, orderOf } from './levels.js';
import { openWorld } from './map.js';
import { lastDifficulty, rememberDifficulty } from './progress.js';
import { showList } from './list.js';
import { startLevel } from './game.js';

const root = document.getElementById('app');
let current = null, visit = 0, world = null;

const getWorld = () => world ??= fetch(new URL('../world.json', import.meta.url))
  .then(r => { if (!r.ok) throw new Error(`Map: ${r.status}`); return r.json(); }).then(openWorld)
  .catch(e => { world = null; throw e; });

const go = hash => { location.hash = hash; };
const swap = hash => location.replace(hash);     // moving between levels should not fill up the Back button

async function route() {
  const mine = ++visit;
  const [id, n] = location.hash.replace(/^#\/?/, '').split('/');
  const level = difficulty(id) ?? difficulty(lastDifficulty()) ?? difficulty('easy');
  const country = difficulty(id) && orderOf(id)[Number(n) - 1];
  let show;
  try {
    const map = await getWorld();
    rememberDifficulty(level.id);
    show = () => country
      ? startLevel(root, { world: map, level, n: Number(n), country, onExit: () => go(`#/${level.id}`), onPlay: to => swap(`#/${level.id}/${to}`) })
      : showList(root, { world: map, level, onPick: to => swap(`#/${to}`), onPlay: to => go(`#/${level.id}/${to}`) });
  } catch (e) {
    console.error(e);
    show = () => {
      const el = h('section', { class: 'ol-message' }, h('h1', {}, 'The map did not load'), h('p', {}, 'You may be offline. Try again in a moment.'),
        h('button', { class: 'lp-btn primary', type: 'button', onclick: route }, 'Try again'), h('a', { class: 'lp-btn', href: '../' }, 'All games'));
      root.append(el);
      return { destroy() { el.remove(); } };
    };
  }
  if (mine !== visit) return;      // the player has already moved on
  current?.destroy();
  document.querySelectorAll('dialog.lp-dialog').forEach(d => d.remove());
  root.replaceChildren();
  scrollTo(0, 0);
  current = show();
}

// Phones only allow sound after a touch.
const wake = () => { removeEventListener('pointerup', wake, true); removeEventListener('keydown', wake, true); unlockAudio(); };
addEventListener('pointerup', wake, true);
addEventListener('keydown', wake, true);
addEventListener('hashchange', route);
route();
