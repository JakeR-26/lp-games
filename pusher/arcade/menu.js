// The menu: the player's character beside the machine, and what to do next.
import { h, settingsDialog } from '../../shared/ui.js';
import { load } from '../../shared/store.js';
import { person } from './person.js';
import { getLook, hasLook, tickets } from './wardrobe.js';
import { TICKET, count } from './creator.js';
import { blinking, hop, wave } from './moves.js';

/** Ways to play, top button first. Another one is another line here. */
const MODES = [{ name: 'Play', href: 'machine.html' }];

const INK = '#35161f', FONT = 'font-family="Arial Rounded MT Bold, Trebuchet MS, system-ui, sans-serif" font-weight="900" text-anchor="middle"';
const SLIDERS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.6"/><circle cx="9" cy="16" r="2.6"/></svg>';

const coin = (x, y, r) => `<g><ellipse cx="${x}" cy="${y + 3}" rx="${r}" ry="${r * .42}" fill="#8a4720"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .42}" fill="#d98841"/><ellipse cx="${x}" cy="${y}" rx="${r * .7}" ry="${r * .27}" fill="none" stroke="#f3b472" stroke-width="1.500"/></g>`;
/** Rows of coins, back to front, with a little scatter that is the same every time. */
function pile(x0, x1, y0, rows, gap) {
  let out = '', n = 0;
  for (let r = 0; r < rows; r++) for (let x = x0 + (r % 2) * 9; x <= x1; x += 18) { n++; out += coin(x + Math.sin(n * 7.1) * 4, y0 + r * gap + Math.sin(n * 3.7) * 2.5, 12); }
  return out;
}
const bulbs = (x0, x1, n, y) => Array.from({ length: n }, (_, i) => `<circle cx="${x0 + (x1 - x0) * i / (n - 1)}" cy="${y}" r="3" fill="${i % 2 ? '#fff3c9' : '#ffd879'}"/>`).join('');
const PEGS = [0, 1, 2].flatMap(r => Array.from({ length: 7 - r % 2 }, (_, i) => `<circle cx="${62 + i * 22 + (r % 2) * 11}" cy="${96 + r * 15}" r="2.600" fill="#fff3dc"/>`)).join('');

// 0 0 256 330, standing on y = 330
const MACHINE = `<g stroke-linejoin="round">
<path d="M26 60H230V320H26Z" fill="#8d1f2d" stroke="${INK}" stroke-width="5"/>
<path d="M42 76H214V232H42Z" fill="#12464f"/>
<path d="M128 170L70 76H98ZM128 170L118 76H146ZM128 170L166 76H194ZM128 170L42 92V124ZM128 170L214 92V124Z" fill="#1a5c64"/>
<path d="M84 150a44 44 0 0 1 88 0Z" fill="#e0912f"/><path d="M98 150a30 30 0 0 1 60 0Z" fill="#f8d98a"/>${PEGS}
<path d="M42 146H214V178H42Z" fill="#c9b7a6"/>${pile(52, 204, 151, 3, 9)}
<path d="M42 178H214V190H42Z" fill="#a32436"/><path d="M42 180.500H214M42 187.500H214" stroke="#f3c25a" stroke-width="2"/>
<path d="M42 190H214V232H42Z" fill="#a89686"/>${pile(52, 204, 195, 5, 9)}
<path d="M54 76L42 118V160L84 76ZM104 76L42 206V226L116 76Z" fill="#fff" opacity=".13"/>
<path d="M42 76H214V240H42Z" fill="none" stroke="${INK}" stroke-width="5"/>
<path d="M18 240H238V262H18Z" fill="#f3c25a" stroke="${INK}" stroke-width="5"/>${bulbs(34, 222, 9, 251)}
<path d="M60 278H196V304H60Z" fill="#3a0f18" stroke="${INK}" stroke-width="5"/>${coin(92, 296, 12) + coin(112, 299, 12) + coin(148, 297, 12)}
<path d="M20 320H236V332H20Z" fill="#5a1020" stroke="${INK}" stroke-width="5"/>
<path d="M14 18Q128 -8 242 18V64H14Z" fill="#5a1020" stroke="${INK}" stroke-width="5"/>
<path d="M23 25Q128 1 233 25V55H23Z" fill="none" stroke="#f0b23e" stroke-width="2.500"/>${bulbs(32, 224, 13, 55)}
<text x="128" y="43" ${FONT} font-size="25" fill="#ffd879">2p a go</text></g>`;

const SIGN = `<svg class="ar-sign" viewBox="0 0 400 128" aria-hidden="true">
<rect x="6" y="6" width="388" height="116" rx="26" fill="#8d1f2d" stroke="${INK}" stroke-width="6"/>
<rect x="19" y="19" width="362" height="90" rx="17" fill="none" stroke="#f0b23e" stroke-width="4"/>${bulbs(34, 366, 17, 19) + bulbs(34, 366, 17, 109)}
<text x="200" y="83" ${FONT} font-size="50" textLength="322" lengthAdjust="spacingAndGlyphs" fill="#ffd879" stroke="#3a0812" stroke-width="9" paint-order="stroke" stroke-linejoin="round">Tuppenny Falls</text></svg>`;

export function showMenu(root, { go }) {
  const pot = load('pusher', null)?.pot;
  const scene = h('div', { class: 'ar-scene', html: `<svg viewBox="0 0 400 372" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
<path d="M-3000 318H3400V3000H-3000Z" fill="#7a2434"/><path d="M-3000 318H3400V326H-3000Z" fill="#4f1222"/>
<ellipse cx="264" cy="341" rx="138" ry="15" fill="#35161f" opacity=".35"/><ellipse cx="82" cy="362" rx="50" ry="9" fill="#35161f" opacity=".35"/>
<g transform="translate(138 8)">${MACHINE}</g></svg>` });
  const me = h('div', { class: 'ar-me', html: person(getLook()) });
  me.addEventListener('click', () => { hop(me); wave(me); });
  scene.append(me);
  const page = h('main', { class: 'ar-menu' },
    h('header', {},
      pot >= 0 && h('p', { class: 'ar-pot' }, h('b', {}, `\u00a3${(pot * 2 / 100).toFixed(2)}`), ' in 2ps'),
      tickets() > 0 && h('p', { class: 'ar-pot ar-purse', 'aria-label': count(tickets()), html: `${TICKET}<b>${tickets()}</b>` }),
      h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Settings', html: SLIDERS, onclick: () => settingsDialog(['sound', 'haptics']) })),
    h('h1', { 'aria-label': 'Tuppenny Falls', html: SIGN }),
    scene,
    h('nav', {},
      MODES.map(m => h('a', { class: 'lp-btn primary ar-play', href: m.href }, m.name)),
      h('button', { class: 'lp-btn', type: 'button', onclick: () => go('#/character') }, hasLook() ? 'Change your character' : 'Make your character')));
  root.append(page);
  const stop = blinking(me), hello = setTimeout(() => wave(me), 500);
  return { destroy() { stop(); clearTimeout(hello); page.remove(); } };
}
