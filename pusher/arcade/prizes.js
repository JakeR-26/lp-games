// The ticket shop's prizes. Some only go on the player's shelf and are drawn here, in a 100 by 100 box. The rest can be held, worn on the
// back or kept at the character's side: those live in wardrobe.js and gear.js, and count towards the same collection.
import { INK, blob, dot, heart, light, line, oval, shape, star } from './ink.js';
import { BACK, HOLD, PALS } from './gear.js';
import { SHELF, SLOTS } from './wardrobe.js';

const GOLD = '#ffc93a', FONT = 'text-anchor="middle" font-family="Arial Rounded MT Bold, Trebuchet MS, sans-serif" font-weight="900"';
const PIG = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${shape('M-22 -22L-26 -40L-8 -30ZM22 -22L26 -40L8 -30Z', '#ff8db8')}${oval(0, 0, 32, '#ff9fc4', 28)}${oval(0, 8, 13, '#ffc9dd', 9)}${dot(-4, 8, 2.4, INK) + dot(4, 8, 2.4, INK) + dot(-13, -7, 4, INK) + dot(13, -7, 4, INK)}</g>`;
const ART = {
  gobstopper: () => oval(50, 54, 30, '#ff86b8') + blob('M23 44Q50 30 77 44L79 56Q50 42 21 56Z', '#7be0d4') + blob('M22 64Q50 52 78 64Q74 76 66 80Q50 68 34 80Q26 74 22 64Z', '#ffe27a') + line('M36 34Q42 30 48 30', '#fff', 5),
  pencil: () => `<g transform="rotate(38 50 50)">${shape('M40 16H60V70H40Z', '#ffc93a')}${shape('M40 16V8Q50 2 60 8V16Z', '#ff86b8')}${shape('M40 70H60L50 92Z', '#f3d3a4')}${blob('M46 83H54L50 92Z', INK)}${line('M47 22V66M54 22V66', '#e08a1e', 3)}</g>`,
  ball: () => oval(50, 52, 32, '#e8455c') + line('M20 46Q50 66 80 46M30 76Q50 40 70 76', '#ffe27a', 6) + line('M34 32Q40 27 46 26', '#fff', 5),
  marbles: () => [[32, 62, 18, '#4fb8f0'], [68, 62, 18, '#58b868'], [50, 34, 18, '#b05cf0']].map(([x, y, r, c]) => oval(x, y, r, c) + line(`M${x - 8} ${y + 8}Q${x} ${y - 6} ${x + 9} ${y - 6}`, light(light(c)), 6) + dot(x - 7, y - 7, 3, '#fff')).join(''),
  yoyo: () => line('M50 8Q56 20 50 34', INK, 4) + oval(50, 6, 6, 'none', 6, 3) + oval(50, 62, 29, '#4379d8') + oval(50, 62, 16, GOLD) + star(50, 62, 9, '#fff', 0),
  top: () => shape('M46 10H54V34H46Z', '#8a5a3c') + shape('M14 42Q50 22 86 42Q78 66 50 90Q22 66 14 42Z', '#7be0d4') + blob('M19 53Q50 40 81 53L73 65Q50 54 27 65Z', '#ff5a9d') + line('M26 42Q36 36 46 35', '#fff', 4),
  whoopee: () => shape('M42 24L36 8H64L58 24Q86 32 86 58Q84 88 50 90Q16 88 14 58Q14 32 42 24Z', '#ff86b8') + `<text x="50" y="66" ${FONT} font-size="21" fill="#a31355">PARP</text>` + line('M26 48Q30 38 40 36', '#fff', 5),
  cards: () => `<g transform="rotate(-14 40 56)">${shape('M20 24H58V80H20Z', '#4379d8')}${line('M28 32H50V72H28Z', '#fff', 3)}</g><g transform="rotate(12 62 54)">${shape('M44 22H82V80H44Z', '#fff')}${heart(63, 52, 11, '#e8455c', 0)}${heart(52, 32, 4, '#e8455c', 0)}</g>`,
  spring: () => Array.from({ length: 8 }, (_, i) => { const a = Math.PI * i / 7, x = 50 - 28 * Math.cos(a), y = 72 - 40 * Math.sin(a), c = ['#e8455c', '#ff8a3c', '#ffc93a', '#58b868', '#4fb8f0', '#4379d8', '#8a5cc9', '#ff86b8'][i]; return `<g transform="rotate(${(a * 57.3).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})">${`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="17" ry="7" fill="none" stroke="${INK}" stroke-width="9"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="17" ry="7" fill="none" stroke="${c}" stroke-width="4"/>`}</g>`; }).join(''),
  kaleidoscope: () => `<g transform="rotate(-32 50 50)">${shape('M10 38H72V64H10Z', '#b05cf0')}${shape('M70 32H88V70H70Z', GOLD)}${shape('M4 42H14V60H4Z', '#4379d8')}${star(28, 51, 8, '#ffe27a', 0) + star(52, 51, 8, '#7be0d4', 0)}</g>`,
  splasher: () => shape('M12 34H70V28H80V34H92V46H80V54H58L54 84H34L38 54H12Z', '#58b868') + shape('M24 34Q24 14 40 14Q56 14 56 34Z', '#4fb8f0') + line('M40 62H52', INK, 4) + shape('M12 34H26V54H12Z', '#ff8a3c') + line('M32 24Q34 20 38 20', '#fff', 4),
  snowglobe: () => oval(50, 42, 34, '#bfe8ff') + shape('M50 18L62 40H56L68 60H32L44 40H38Z', '#3f9e63') + blob('M20 58Q50 50 80 58Q70 76 50 76Q30 76 20 58Z', '#fff') + [[30, 32], [70, 34], [40, 24], [64, 20], [26, 46], [76, 48]].map(([x, y]) => dot(x, y, 2.6, '#fff')).join('') + shape('M22 72H78L84 90H16Z', '#d1283f'),
  lava: () => shape('M38 8H62L74 66H26Z', '#ff86d0') + oval(50, 50, 11, '#ff5a2e', 9, 0) + oval(44, 31, 6, '#ff5a2e', 7, 0) + oval(56, 18, 4, '#ff5a2e', 5, 0) + blob('M29 58Q50 50 71 58L73 64H27Z', '#ff5a2e') + shape('M26 66H74L64 78L74 92H26L36 78Z', '#8b93ab') + shape('M38 8L42 2H58L62 8Z', '#8b93ab'),
  radio: () => line('M66 26L82 6', INK, 5) + shape('M10 26H90V84H10Z', '#ff8a3c') + oval(34, 56, 17, '#fff4df') + dot(34, 56, 8, INK) + shape('M58 36H82V50H58Z', '#7be0d4') + dot(64, 66, 5, INK) + dot(78, 66, 5, INK) + line('M58 78H82', '#fff4df', 4),
  disco: () => line('M50 2V18', INK, 5) + oval(50, 52, 34, '#cfd6ea') + line('M18 42Q50 52 82 42M18 62Q50 72 82 62M50 18V86M36 21Q24 52 36 83M64 21Q76 52 64 83', '#8b93ab', 3) + blob('M39 47L49 49V67L38 65Z', '#ff86d0') + blob('M51 25H60L64 44L51 46Z', '#7be0d4') + blob('M67 47L78 43L78 60L67 63Z', '#ffe27a') + star(24, 22, 8, '#fff', 0),
  guitar: () => `<g transform="rotate(34 50 50)">${shape('M45 2H55V50H45Z', '#8a5a3c')}${shape('M40 -8H60V6H40Z', '#6b3a22')}${shape('M34 46Q50 38 66 46Q72 56 64 64Q82 72 76 90Q66 104 50 102Q34 104 24 90Q18 72 36 64Q28 56 34 46Z', '#e8455c')}${oval(50, 72, 8, '#6b3a22')}${line('M47 4V88M53 4V88', '#fff4df', 1.8)}${line('M41 90H59', INK, 5)}</g>`,
  jukebox: () => shape('M14 94V40Q14 6 50 6Q86 6 86 40V94Z', '#d1283f') + line('M23 88V42Q23 15 50 15Q77 15 77 42V88', GOLD, 6) + shape('M32 40Q32 24 50 24Q68 24 68 40V50H32Z', '#7be0d4') + oval(50, 40, 7, INK, 7, 0) + shape('M32 58H68V88H32Z', '#6b3a22') + line('M40 62V84M50 62V84M60 62V84', GOLD, 3),
  cabinet: () => shape('M20 94V14Q50 2 80 14V94Z', '#5a22b4') + shape('M26 18Q50 10 74 18V28H26Z', '#ffe14d') + shape('M28 34H72V58H28Z', '#1b2340') + PIG(50, 47, .26) + shape('M18 62H82V74H18Z', '#ff5a9d') + line('M34 68V60', INK, 5) + dot(34, 58, 5, '#e8455c') + dot(56, 68, 3.5, '#ffe14d') + dot(67, 68, 3.5, '#7be0d4') + shape('M42 80H58V90H42Z', '#1b2340'),
  penny: () => oval(50, 50, 44, '#d98841') + `<circle cx="50" cy="50" r="35" fill="none" stroke="#f6bd7c" stroke-width="4"/><text x="50" y="69" ${FONT} font-size="54" fill="#6b2f17">2</text>` + line('M20 36Q26 22 38 17', '#ffe0b8', 5) + star(80, 20, 10, '#fff6cf', 0),
  neon: () => `<rect x="4" y="8" width="92" height="84" rx="12" fill="#1d1038" stroke="${INK}" stroke-width="4"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#ff4fa8" stroke-width="8" opacity=".35"><circle cx="50" cy="52" r="26"/></g><g stroke="#ff86d0" stroke-width="4"><circle cx="50" cy="52" r="26"/><path d="M30 34L26 18L42 27M70 34L74 18L58 27"/></g><g stroke="#ffe27a" stroke-width="3.500"><ellipse cx="50" cy="58" rx="11" ry="7.500"/><path d="M46.500 57v2M53.500 57v2"/></g><path d="M37 46v3M63 46v3" stroke="#7be0d4" stroke-width="5"/></g>` + star(16, 80, 6, '#7be0d4', 0) + star(84, 80, 6, '#7be0d4', 0),
};
const frame = (box, art) => `<svg class="ar-prize-art" viewBox="${box}" aria-hidden="true" focusable="false">${art}</svg>`;
const GEAR = { hold: x => HOLD[x], back: x => BACK[x], pal: x => PALS[x] };

/** Every prize, cheapest first: { slot, id, name, tickets }. slot is 'prize' for those that only go on the shelf. */
export const PRIZES = [...SHELF.map(x => ({ ...x, slot: 'prize' })), ...Object.keys(GEAR).flatMap(slot => SLOTS[slot].filter(x => x.tickets).map(x => ({ ...x, slot })))]
  .sort((a, b) => a.tickets - b.tickets);
/** The prize on its own, as SVG text. */
export function prizeArt({ slot, id }) {
  if (slot === 'prize') return frame('-4 -8 108 112', ART[id]());
  const g = GEAR[slot](id);
  return frame(g.at, g.alone ?? g.behind ?? g.art);
}
