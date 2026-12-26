// Routes for Shelf Sort: '#/' is the level map, '#/level/12' plays a level.
import '../../shared/pwa.js';
import { h, toast } from '../../shared/ui.js';
import { levelCount, getLevel } from './levels.js';
import { showMap } from './map.js';
import { startLevel } from './game.js';
import { isOpen, testing } from './progress.js';
import { unlockAudio } from './sound.js';

const root = document.getElementById('app');
let screen = null;
let visit = 0;          // goes up on every route, so a slow load cannot replace a newer screen
let cameFromMap = false;
let onMap = false;

const go = hash => location.replace(hash);

function toMap() {
  // Step back when the map is behind us, so the phone's back button never has to retrace levels.
  // Once only: a second tap before the map appears would step out of the game.
  if (cameFromMap) { cameFromMap = false; history.back(); } else go('#/');
}

async function route() {
  const mine = ++visit;
  screen?.destroy();
  screen = null;
  onMap = false;
  const n = Number(/^#\/level\/(\d+)$/.exec(location.hash)?.[1] || 0);
  try {
    if (n) {
      const count = await levelCount();
      if (mine !== visit) return;
      if (n <= count && isOpen(n)) {
        await getLevel(n);
        if (mine !== visit) return;
        root.replaceChildren();
        document.title = `Level ${n} - Shelf Sort`;
        screen = startLevel(root, n, { onExit: toMap, onNext: next => (next <= count ? go(`#/level/${next}`) : toMap()) });
        // Fetch the next chunk early so "Next level" is instant. Failing here does not matter.
        if (n < count) getLevel(n + 1).catch(() => {});
        return;
      }
      cameFromMap = false;
      return go('#/');
    }
    root.replaceChildren();
    document.title = 'Shelf Sort';
    onMap = true;
    screen = showMap(root, { onPlay(level) { cameFromMap = true; location.hash = `#/level/${level}`; } });
  } catch (err) {
    console.error(err);
    if (mine !== visit) return;
    root.replaceChildren(h('div', { class: 'gs-message', role: 'alert' },
      h('p', {}, 'This level could not be loaded. Check your connection and try again.'),
      h('button', { class: 'lp-btn primary', type: 'button', onclick: route }, 'Try again'),
      h('p', {}, h('a', { href: '#/' }, 'Level map'))));
  }
}

// Phones only allow sound after a completed touch, so a press alone is not enough.
const GESTURES = ['pointerup', 'click', 'keydown'];
function unlock() {
  GESTURES.forEach(t => removeEventListener(t, unlock, true));
  unlockAudio();
}
GESTURES.forEach(t => addEventListener(t, unlock, true));

// The map shows progress as it was when drawn. Draw it again if another tab or a restored backup changed it.
addEventListener('storage', e => { if (onMap && (e.key === null || e.key === 'lpg:goods:progress')) route(); });
addEventListener('pageshow', e => { if (onMap && e.persisted) route(); });
addEventListener('hashchange', route);
route();
if (testing) toast('Test mode: every level is open and nothing is saved', 4000);
