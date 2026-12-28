// The arcade's front door. Routes: #/ is the menu, #/character the character creator. Each machine is a page of its own.
import '../../shared/pwa.js';
import { showMenu } from './menu.js';
import { showCreator } from './creator.js';

const root = document.getElementById('app');
const go = hash => { location.hash = hash; };
let current = null;

function route() {
  current?.destroy();
  document.querySelectorAll('dialog.lp-dialog').forEach(d => d.remove());
  root.replaceChildren();
  current = (location.hash === '#/character' ? showCreator : showMenu)(root, { go });
}
addEventListener('hashchange', route);
route();
