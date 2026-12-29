// The menu: the player's character beside the machine, and what to do next.
import { h, settingsDialog } from '../../shared/ui.js';
import { load, update } from '../../shared/store.js';
import { unlockAudio } from '../js/sound.js';
import { visitChange } from '../js/purse.js';
import { person } from './person.js';
import { getLook, tickets } from './wardrobe.js';
import { TICKET, count } from './creator.js';
import { blinking, hop, wave } from './moves.js';

/** Ways to play, top button first. Another one is another line here. */
const MODES = [{ name: 'Play', href: 'piggies.html' }];
// machine.html, the first plain machine, still works but is not on the menu.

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
const PEGS = [0, 1, 2].flatMap(r => Array.from({ length: 7 - r % 2 }, (_, i) => `<circle cx="${62 + i * 22 + (r % 2) * 11}" cy="${90 + r * 23}" r="2.600" fill="#fff3dc"/>`)).join('');
const PIG = '<g stroke="#3d0b3a" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path d="M-40 -84Q-74 -118 -98 -104Q-104 -64 -84 -34ZM40 -84Q74 -118 98 -104Q104 -64 84 -34Z" fill="#ff8db8"/><ellipse cy="6" rx="96" ry="86" fill="#ff9fc4"/><path d="M-34 54Q0 64 34 54Q26 84 0 84Q-26 84 -34 54Z" fill="#8c1440"/><path d="M-55 -10Q-38 -36 -21 -10M21 -10Q38 -36 55 -10" fill="none" stroke-width="8"/><ellipse cy="34" rx="41" ry="29" fill="#ffb9d4"/></g><g fill="#b13a70"><ellipse cx="-14" cy="35" rx="7" ry="11"/><ellipse cx="14" cy="35" rx="7" ry="11"/></g><g fill="#ff4f8a" opacity=".5"><ellipse cx="-68" cy="32" rx="16" ry="11"/><ellipse cx="68" cy="32" rx="16" ry="11"/></g>';
const ticket = (x, y) => `<path d="M${x} ${y}h22v26h-22Z" fill="#ffc64a" stroke="${INK}" stroke-width="2.500"/><path d="M${x + 5} ${y + 5}h12v16h-12Z" fill="none" stroke="#b3253f" stroke-width="2"/>`;

// 0 0 256 330, standing on y = 330
const MACHINE = `<g stroke-linejoin="round">
<path d="M26 60H230V320H26Z" fill="#e0317f" stroke="${INK}" stroke-width="5"/>
<path d="M42 76H214V232H42Z" fill="#5a22b4"/>
<path d="M128 126L70 76H98ZM128 126L118 76H146ZM128 126L166 76H194ZM128 126L42 92V124ZM128 126L214 92V124ZM128 126L42 150V178H60ZM128 126L214 150V178H196Z" fill="#7a35d6"/>
<g transform="translate(128 119) scale(.33)">${PIG}</g>${PEGS}<path d="M58 158H76V178H58Z" fill="#ffe14d" stroke="#ffb62e" stroke-width="1.500"/><text x="67" y="174" ${FONT} font-size="17" fill="#d3006c">P</text><path d="M78 158H96V178H78Z" fill="#34105c" stroke="#ffb62e" stroke-width="1.500"/><text x="87" y="174" ${FONT} font-size="17" fill="#a47bd0">I</text><path d="M98 158H116V178H98Z" fill="#ffe14d" stroke="#ffb62e" stroke-width="1.500"/><text x="107" y="174" ${FONT} font-size="17" fill="#d3006c">G</text><path d="M118 158H136V178H118Z" fill="#ffe14d" stroke="#ffb62e" stroke-width="1.500"/><text x="127" y="174" ${FONT} font-size="17" fill="#d3006c">G</text><path d="M138 158H156V178H138Z" fill="#34105c" stroke="#ffb62e" stroke-width="1.500"/><text x="147" y="174" ${FONT} font-size="17" fill="#a47bd0">I</text><path d="M158 158H176V178H158Z" fill="#ffe14d" stroke="#ffb62e" stroke-width="1.500"/><text x="167" y="174" ${FONT} font-size="17" fill="#d3006c">E</text><path d="M178 158H196V178H178Z" fill="#34105c" stroke="#ffb62e" stroke-width="1.500"/><text x="187" y="174" ${FONT} font-size="17" fill="#a47bd0">S</text>
<path d="M42 180H214V232H42Z" fill="#8d7bb0"/>${pile(52, 204, 188, 6, 8)}
<g transform="rotate(-6 92 212)"><path d="M78 203h30v18h-30Z" fill="#38c3ff" stroke="#fff" stroke-width="2.500"/><text x="93" y="217" ${FONT} font-size="13" fill="#fff">25</text></g>
<circle cx="164" cy="211" r="12" fill="#ffd23f" stroke="#c98a14" stroke-width="2"/><g transform="translate(164 212) scale(.085)">${PIG}</g>
<path d="M54 76L42 118V160L84 76ZM104 76L42 206V226L116 76Z" fill="#fff" opacity=".13"/>
<path d="M42 76H214V240H42Z" fill="none" stroke="${INK}" stroke-width="5"/>
<path d="M18 240H238V262H18Z" fill="#ffd23f" stroke="${INK}" stroke-width="5"/>${bulbs(34, 222, 9, 251)}
${[74, 128, 182].map(x => `<path d="M${x - 20} 272h40v36h-40Z" fill="#ff7db5" stroke="#ffd23f" stroke-width="4"/><path d="M${x - 11} 290h22" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`).join('')}
<path d="M20 320H236V332H20Z" fill="#7c1296" stroke="${INK}" stroke-width="5"/>${ticket(212, 176) + ticket(212, 202) + ticket(212, 228)}<path d="M206 166h34v12h-34Z" fill="#e9ecfb" stroke="${INK}" stroke-width="4"/>
<path d="M14 18Q128 -8 242 18V64H14Z" fill="#c81a94" stroke="${INK}" stroke-width="5"/>
<path d="M23 25Q128 1 233 25V55H23Z" fill="none" stroke="#ffd23f" stroke-width="2.500"/>${bulbs(32, 224, 13, 55)}
<text x="128" y="43" ${FONT} font-size="27" fill="#ffe14d" stroke="${INK}" stroke-width="6" paint-order="stroke">PIGGIES</text></g>`;

const SIGN = `<svg class="ar-sign" viewBox="0 0 400 128" aria-hidden="true">
<rect x="6" y="6" width="388" height="116" rx="26" fill="#c81a94" stroke="${INK}" stroke-width="6"/>
<rect x="19" y="19" width="362" height="90" rx="17" fill="none" stroke="#ffd23f" stroke-width="4"/>${bulbs(34, 366, 17, 19) + bulbs(34, 366, 17, 109)}
<text x="200" y="86" ${FONT} font-size="62" textLength="290" lengthAdjust="spacingAndGlyphs" fill="#ffe14d" stroke="#3d0b3a" stroke-width="11" paint-order="stroke" stroke-linejoin="round">ARCADE</text></svg>`;
const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';

export function showMenu(root, { go }) {
  const have = () => load('pusher', null)?.pot, pot = have(), pounds = () => `\u00a3${(have() * 2 / 100).toFixed(2)}`;
  const money = pot >= 0 && h('b', {}, pounds());
  async function change() {
    unlockAudio();
    await visitChange(have, n => update('pusher', {}, old => ({ ...old, pot: old.pot + n })));
    money.textContent = pounds(); purse.classList.toggle('none', !have());
  }
  const purse = pot >= 0 && h('button', { class: `ar-pot tf-purse${pot ? '' : ' none'}`, type: 'button', 'aria-label': `${pounds()} in 2ps. Get more from the change machine`, onclick: change }, money, h('span', {}, ' in 2ps'));
  const scene = h('div', { class: 'ar-scene', html: `<svg viewBox="0 0 400 372" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
<path d="M-3000 318H3400V3000H-3000Z" fill="#4a1488"/><path d="M-3000 318H3400V326H-3000Z" fill="#2a0a52"/>
<ellipse cx="264" cy="341" rx="138" ry="15" fill="#35161f" opacity=".35"/><ellipse cx="82" cy="362" rx="50" ry="9" fill="#35161f" opacity=".35"/>
<g transform="translate(138 8)">${MACHINE}</g></svg>` });
  const me = h('div', { class: 'ar-me', html: person(getLook()) });
  me.addEventListener('click', () => { hop(me); wave(me); });
  scene.append(me);
  const page = h('main', { class: 'ar-menu' },
    h('header', {},
      h('a', { class: 'lp-icon-btn ar-back', href: '../', 'aria-label': 'All games', html: BACK }),
      purse,
      tickets() > 0 && h('p', { class: 'ar-pot ar-purse', 'aria-label': count(tickets()), html: `${TICKET}<b>${tickets()}</b>` }),
      h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Settings', html: SLIDERS, onclick: () => settingsDialog(['sound', 'haptics']) })),
    h('h1', { 'aria-label': 'Arcade', html: SIGN }),
    scene,
    h('nav', {},
      MODES.map(m => h('a', { class: 'lp-btn primary ar-play', href: m.href }, m.name)),
      h('div', {}, h('button', { class: 'lp-btn', type: 'button', onclick: () => go('#/character') }, 'Character'),
        h('button', { class: 'lp-btn', type: 'button', onclick: () => go('#/shop') }, 'Ticket shop'))));
  root.append(page);
  const stop = blinking(me), hello = setTimeout(() => wave(me), 500);
  return { destroy() { stop(); clearTimeout(hello); page.remove(); } };
}
