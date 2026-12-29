// Routes for Shelf Sort: '#/' is the level map, '#/level/12' plays a level.
import '../../shared/pwa.js';
import { h, toast } from '../../shared/ui.js';
import { levelCount, getLevel } from './levels.js';
import { loadArt } from './items.js';
import { showMap } from './map.js';
import { startLevel } from './game.js';
import { isOpen, testing } from './progress.js';
import { unlockAudio } from './sound.js';
import { blockSwipes } from './stay.js';

const root = document.getElementById('app');
let screen = null;
let visit = 0;          // goes up on every route, so a slow load cannot replace a newer screen
let onMap = false;
let playing = 0;        // the level on screen
let leaving = false;    // the on-screen arrow was used
let allowSwipes = null;

// A level only ends from its own buttons. Its history entry is marked { level } and always sits on top of the map's,
// so any other way back lands on the map's entry, and is sent forward again with the game untouched.
const onTop = () => !!history.state?.level;
const show = hash => { history.replaceState(hash === '#/' ? null : history.state, '', hash); route(); };

function toMap() {
  if (leaving) return;   // a second tap before the map appears would step out of the game
  if (onTop()) { leaving = true; history.back(); } else show('#/');
}

// A level opened from a link or after a restart may have no map behind it. Browsers ignore entries added before the
// first touch, so this waits for one.
function putMapBehind() {
  if (!playing || onTop()) return;
  const here = location.hash;
  history.replaceState(null, '', '#/');
  history.pushState({ level: true }, '', here);
}

function travelled() {
  if (playing && !leaving) {
    if (location.hash === `#/level/${playing}`) return;
    if (!/^#\/level\//.test(location.hash)) return history.forward();
  }
  leaving = false;
  route();
}

async function route() {
  const mine = ++visit;
  screen?.destroy();
  screen = null;
  onMap = false;
  playing = 0;
  allowSwipes?.();
  allowSwipes = null;
  const n = Number(/^#\/level\/(\d+)$/.exec(location.hash)?.[1] || 0);
  try {
    if (n) {
      const count = await levelCount();
      if (mine !== visit) return;
      if (n <= count && isOpen(n)) {
        await Promise.all([getLevel(n), loadArt(n)]);
        if (mine !== visit) return;
        root.replaceChildren();
        document.title = `Level ${n} - Shelf Sort`;
        screen = startLevel(root, n, { onExit: toMap, onNext: next => (next <= count ? show(`#/level/${next}`) : toMap()) });
        playing = n;
        allowSwipes = blockSwipes();
        // Fetch what the next level needs early so "Next level" is instant. Failing here does not matter.
        if (n < count) Promise.all([getLevel(n + 1), loadArt(n + 1)]).catch(() => {});
        return;
      }
      return show('#/');
    }
    root.replaceChildren();
    document.title = 'Shelf Sort';
    onMap = true;
    screen = showMap(root, { onPlay(level) { history.pushState({ level: true }, '', `#/level/${level}`); route(); } });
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
addEventListener('popstate', travelled);
addEventListener('pointerup', putMapBehind, true);
addEventListener('keydown', putMapBehind, true);
route();
if (testing) toast('Test mode: every level is open and nothing is saved', 4000);
