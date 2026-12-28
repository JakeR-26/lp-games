// Routes: #/ is the start page, #/easy every easy level, #/easy/12 one level, #/easy/streak a streak.
import { h } from '../../shared/ui.js';
import '../../shared/pwa.js';
import '../../shared/no-pinch.js';
import { unlockAudio } from '../../flow/js/sound.js';
import { difficulty, orderOf } from './levels.js';
import { openWorld } from './map.js';
import { choices, choose } from './progress.js';
import { showStart } from './start.js';
import { showList } from './list.js';
import { levelMode, streakMode } from './modes.js';
import { startLevel } from './game.js';
import { createFlat } from './flat.js';
import { createGlobe } from './globe.js';

const root = document.getElementById('app');
let current = null, visit = 0, world = null;

const getWorld = () => world ??= fetch(new URL('../world.json', import.meta.url))
  .then(r => { if (!r.ok) throw new Error(`Map: ${r.status}`); return r.json(); }).then(openWorld)
  .catch(e => { world = null; throw e; });

// Going from one country to the next should not fill up the Back button.
const playing = hash => hash.split('/').length > 2;
const go = hash => {
  if (location.hash === hash) route();
  else if (playing(hash) && playing(location.hash)) location.replace(hash);
  else location.hash = hash;
};

async function route() {
  const mine = ++visit;
  const [id, n] = location.hash.replace(/^#\/?/, '').split('/');
  const level = difficulty(id);
  let show;
  try {
    const map = await getWorld();
    const mode = n === 'streak' ? () => streakMode(level) : orderOf(id)?.[Number(n) - 1] ? () => levelMode(level, Number(n)) : null;
    if (level) choose({ difficulty: id });
    show = () => !level ? showStart(root, { world: map, go }) : !mode ? showList(root, { world: map, level, go })
      : startLevel(root, { world: map, level, mode: mode(), createView: choices().view === 'globe' ? createGlobe : createFlat, go });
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
