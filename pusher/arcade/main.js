// The arcade's front door. Routes: #/ is the menu, #/character the character creator, #/shop the ticket shop. Each machine is a page of its own.
import '../../shared/pwa.js';
import { showMenu } from './menu.js';
import { showCreator } from './creator.js';
import { showShop } from './shop.js';

const PAGES = { '#/character': showCreator, '#/shop': showShop };
const root = document.getElementById('app');
const go = hash => { location.hash = hash; };
let current = null;

function route() {
  current?.destroy();
  document.querySelectorAll('dialog.lp-dialog').forEach(d => d.remove());
  root.replaceChildren();
  current = (PAGES[location.hash] ?? showMenu)(root, { go });
}
addEventListener('hashchange', route);
addEventListener('pageshow', e => { if (e.persisted) route(); });   // back from a machine: the balances have changed
route();
