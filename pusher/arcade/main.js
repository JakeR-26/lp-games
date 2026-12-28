// The arcade's front door. Routes: #/ is the menu, #/character the character creator. The machine is its own page, machine.html.
import { update } from '../../shared/store.js';
import { showMenu } from './menu.js';
import { showCreator } from './creator.js';

// While the arcade is being tried out, ?tickets=300 sets the tickets, because no game gives any yet. Take this out when one does.
const test = new URLSearchParams(location.search).get('tickets');
if (/^\d{1,5}$/.test(test ?? '')) {
  update('arcade', {}, all => ({ ...all, tickets: Number(test) }));
  history.replaceState(null, '', location.pathname + location.hash);
}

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
