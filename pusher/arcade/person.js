// The player's character, drawn as SVG text from a look such as { skin: 'peach', hair: 'bob', ... }. No DOM.
// To add something, draw it here (face, clothes), in hair.js, gear.js (hats, shoes, things carried) or pals.js, and list it in wardrobe.js.
import { colourOf } from './wardrobe.js';
import { INK, blob, both, dark, dot, heart, light, limb, line, oval, shape, star } from './ink.js';
import { HAIR } from './hair.js';
import { BACK, HATS, HOLD, NECK, SHOES } from './gear.js';
import { PALS } from './pals.js';

export const BOX = { all: '0 0 240 340', head: '10 2 220 220', face: '54 50 132 132', body: '46 148 148 148', legs: '46 206 148 128', hat: '20 -4 200 200', feet: '70 246 100 86', chest: '56 138 128 128', side: '-22 60 274 280' };

const HEAD = 'M66 104C66 70 88 54 120 54C152 54 174 70 174 104C174 142 150 162 120 162C90 162 66 142 66 104Z';
const TORSO = 'M95 170Q120 162 145 170Q152 172 153 184L157 238Q120 248 83 238L87 184Q88 172 95 170Z';

// ---- face ----
const twice = fn => fn(98) + fn(142);
const EYES = {
  round: () => twice(x => dot(x, 116, 8, INK, 10) + dot(x + 3, 112, 3, '#fff')),
  lashes: () => twice(x => dot(x, 116, 8, INK, 10) + dot(x + 3, 112, 3, '#fff')) + line('M91 110L83 106M93 106L87 99', INK, 3) + line('M149 110L157 106M147 106L153 99', INK, 3),
  happy: () => twice(x => line(`M${x - 9} 119Q${x} 106 ${x + 9} 119`, INK, 5)),
  wink: () => dot(98, 116, 8, INK, 10) + dot(101, 112, 3, '#fff') + line('M133 117Q142 109 151 117', INK, 5),
  sleepy: s => twice(x => dot(x, 118, 8, INK, 8) + dot(x + 3, 117, 2.5, '#fff') + `<path d="M${x - 11} 104H${x + 11}V115H${x - 11}Z" fill="${s}"/>` + line(`M${x - 10} 115H${x + 10}`, INK, 4)),
  dizzy: () => twice(x => dot(x, 116, 11, '#fff') + `<path d="M${x} 116q3 -3 4 1q-1 5 -6 3q-5 -4 -1 -9q6 -4 11 2" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="${x}" cy="116" r="11" fill="none" stroke="${INK}" stroke-width="3"/>`),
  stars: () => twice(x => star(x, 116, 13, '#ffc93a', 3)),
  hearts: () => twice(x => heart(x, 115, 11, '#ff4f6d', 3)),
};
const MOUTH = {
  smile: () => line('M108 137Q120 148 132 137', INK),
  grin: () => shape('M104 134Q120 138 136 134Q134 152 120 152Q106 152 104 134Z', '#8c2438') + blob('M107 137Q120 140 133 137L132 141Q120 144 108 141Z', '#fff') + blob('M112 148Q120 142 128 148Q120 152 112 148Z', '#f0788a'),
  cheeky: () => line('M106 136Q120 146 134 136', INK) + shape('M117 141.5L130 139Q132 152 124 152Q117 152 117 141.5Z', '#f0788a'),
  ooh: () => `<ellipse cx="120" cy="141" rx="6" ry="7" fill="#8c2438" stroke="${INK}" stroke-width="4"/>`,
  smirk: () => line('M110 140Q124 145 133 134', INK),
  fangs: () => shape('M104 135Q120 141 136 135Q134 150 120 150Q106 150 104 135Z', '#8c2438') + blob('M108 138L113 139L111 147ZM132 138L127 139L129 147Z', '#fff'),
  gum: () => oval(122, 144, 14, '#ff8dc7') + dot(117, 139, 3.5, '#fff'),
  goldtooth: () => shape('M104 134Q120 138 136 134Q134 152 120 152Q106 152 104 134Z', '#8c2438') + blob('M107 137Q120 140 133 137L132 143Q120 146 108 143Z', '#fff') + shape('M122 139.500L129 138.500V145L122 146Z', '#ffc93a').replace('stroke-width="4"', 'stroke-width="1.5"') + star(137, 129, 5, '#fff6cf', 0),
};
const EXTRA = {
  none: () => '',
  blush: () => dot(84, 133, 9, '#ff6f7d', 6).replace('/>', ' opacity=".5"/>') + dot(156, 133, 9, '#ff6f7d', 6).replace('/>', ' opacity=".5"/>'),
  freckles: s => [[82, 129], [90, 133], [82, 137], [158, 129], [150, 133], [158, 137]].map(([x, y]) => dot(x, y, 2.2, dark(dark(s)))).join(''),
  moustache: (s, c) => shape('M120 130C114 124 102 126 96 136C106 140 116 138 120 134C124 138 134 140 144 136C138 126 126 124 120 130Z', c),
  plaster: () => `<g transform="rotate(-24 152 134)">${shape('M138 128H166V139H138Z', '#f6c9a0')}${dot(148, 133.500, 1.500, '#b97b4c') + dot(156, 133.500, 1.500, '#b97b4c')}</g>`,
  hearts: () => heart(85, 133, 8, '#ff5a7d', 0) + heart(155, 133, 8, '#ff5a7d', 0),
  stars: () => star(84, 133, 9, '#ffc93a', 0) + star(156, 133, 9, '#ffc93a', 0),
  whiskers: () => line('M92 130L70 126M92 136L70 138M148 130L170 126M148 136L170 138', INK, 3) + shape('M113 124H127L120 132Z', '#f0788a'),
  nose: () => oval(120, 128, 9, '#ef3340') + dot(117, 125, 2.5, '#fff'),
  beard: (s, c) => `<path fill-rule="evenodd" d="M67 114C71 127 82 132 94 133C106 127 134 127 146 133C158 132 169 127 173 114C176 152 150 175 120 175C90 175 64 152 67 114ZM102 136C102 150 110 157 120 157C130 157 138 150 138 136C130 132 110 132 102 136Z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
  paint: () => both(line('M76 126L92 130', '#4379d8', 5) + line('M77 135L91 138', '#fff', 5)),
  rainbow: () => both(line('M74 138Q84 118 95 134', '#e8455c', 4) + line('M78 139Q85 125 91 136', '#ffd23f', 4) + line('M82 140Q85 132 88 138', '#4fb8f0', 4)),
  serpent: s => `<path d="M68 96Q80 84 94 90Q80 106 86 130Q90 148 104 158Q78 150 68 126ZM172 96Q160 84 146 90Q160 106 154 130Q150 148 136 158Q162 150 172 126Z" fill="#58b868"/>` + [[76, 104], [76, 120], [82, 136], [164, 104], [164, 120], [158, 136]].map(([x, y]) => dot(x, y, 3.2, '#ffd86b')).join(''),
};
const pair = d => `<g fill="#fff" fill-opacity=".12" stroke="#222034" stroke-width="5">${d}</g>` + line('M116 114Q120 110 124 114M80 111L66 106M160 111L174 106', '#222034', 4);
const GLASSES = {
  none: () => '',
  round: () => pair('<circle cx="98" cy="116" r="18"/><circle cx="142" cy="116" r="18"/>'),
  square: () => pair('<rect x="79" y="102" width="37" height="28" rx="7"/><rect x="124" y="102" width="37" height="28" rx="7"/>'),
  hearts: () => heart(98, 116, 19, '#ff4f86') + heart(142, 116, 19, '#ff4f86') + line('M114 112Q120 109 126 112M78 108L66 105M162 108L174 105', INK) + line('M88 110L92 107M132 110L136 107', '#fff'),
  stars: () => star(98, 116, 23, '#ffc93a') + star(142, 116, 23, '#ffc93a') + line('M117 112H123M76 109L66 105M164 109L174 105', INK) + dot(98, 117, 5, INK) + dot(142, 117, 5, INK),
  eyepatch: () => line('M70 84L172 122', INK, 4) + shape('M80 104Q98 98 114 106Q114 130 98 132Q80 128 80 104Z', '#2b2533'),
  monocle: () => `<circle cx="142" cy="116" r="19" fill="#fff" fill-opacity=".16" stroke="#d99a1c" stroke-width="5"/>` + line('M159 125Q172 146 160 172', '#d99a1c', 3),
  shades: () => shape('M76 104Q98 100 117 106Q120 108 123 106Q142 100 164 104Q164 130 144 130Q128 130 123 114H117Q112 130 96 130Q76 130 76 104Z', '#222034') + line('M86 110L96 108M132 110L142 108', '#7d86b8', 4),
  threed: () => blob('M82 106H115V128H82Z', '#e8455c').replace('/>', ' opacity=".72"/>') + blob('M125 106H158V128H125Z', '#35b8e8').replace('/>', ' opacity=".72"/>') + `<path d="M79 103H161V131H124L120 122L116 131H79Z" fill="none" stroke="#fff" stroke-width="5"/>` + line('M76 100H164V134H123L120 127L117 134H76Z', INK, 2.5) + line('M76 110L66 106M164 110L174 106', '#fff', 4),
  cateye: () => pair('<path d="M78 98Q100 100 115 108Q116 130 98 131Q82 130 78 98ZM162 98Q140 100 125 108Q124 130 142 131Q158 130 162 98Z"/>').replaceAll('#222034', '#c8206a'),
  goggles: () => line('M66 112H174', INK, 16) + line('M66 112H174', '#4379d8', 9) + shape('M76 100Q120 92 164 100Q168 130 142 132Q128 132 120 124Q112 132 98 132Q72 130 76 100Z', '#ff9d3c') + blob('M84 105Q104 99 122 100L104 124Q88 128 84 105Z', '#ffd79a') + dot(148, 116, 3, '#fff'),
};

// ---- clothes ----
const ARM = { left: 'M94 183Q76 202 73 228', leftTop: 'M94 183Q85 192 80 203', right: 'M146 183Q164 202 167 228', rightTop: 'M146 183Q155 192 160 203' };
const TOP = {
  tee: { on: c => line('M106 169Q120 180 134 169', dark(c)) },
  stripes: { on: () => blob('M86.500 192L85.700 204Q120 212 154.300 204L153.500 192Q120 200 86.500 192ZM84.800 215L84 227Q120 236 156 227L155.200 215Q120 223 84.800 215Z', '#fff4df') + line('M106 169Q120 180 134 169', INK, 3) },
  coin: { on: c => line('M106 169Q120 180 134 169', dark(c)) + `<circle cx="120" cy="208" r="17" fill="#d98841" stroke="${INK}" stroke-width="3.500"/><circle cx="120" cy="208" r="12" fill="none" stroke="#f6bd7c" stroke-width="2.500"/>` + line('M115 204Q115 200 120 200Q125 200 125 204Q125 207 115 216H126', '#6b2f17', 3.5) },
  heart: { on: c => line('M106 169Q120 180 134 169', dark(c)) + heart(120, 206, 16, '#ff5a7d') },
  football: { on: c => line('M106 169L120 182L134 169', '#fff4df', 6) + line('M102 176V240M138 176V240', '#fff4df', 6) + `<text x="120" y="222" text-anchor="middle" font-family="Arial Rounded MT Bold, Trebuchet MS, sans-serif" font-weight="900" font-size="32" fill="#fff4df">7</text>` },
  flowers: { on: c => [[100, 190], [140, 194], [118, 212], [96, 224], [144, 226]].map(([x, y]) => [0, 1, 2, 3, 4].map(i => dot(x + 5 * Math.cos(i * 1.257), y + 5 * Math.sin(i * 1.257), 3.6, '#fff4df')).join('') + dot(x, y, 2.8, '#ff8a3c')).join('') + shape('M104 166L120 186L108 194L96 172ZM136 166L120 186L132 194L144 172Z', light(c)) + line('M120 188V240', dark(c), 3) },
  pig: { long: true, on: c => line('M104 170Q120 182 136 170', dark(c), 7) + shape('M100 196L104 182L116 190ZM140 196L136 182L124 190Z', '#ff8db8') + oval(120, 208, 22, '#ff9fc4', 19) + oval(120, 213, 9, '#ffb9d4', 6.5, 3) + dot(116.500, 213, 1.8, INK) + dot(123.500, 213, 1.8, INK) + dot(111, 203, 2.6, INK) + dot(129, 203, 2.6, INK) },
  varsity: { long: true, sleeve: '#fff4df', on: c => line('M120 180V240', dark(c), 3) + [194, 210, 226].map(y => dot(126, y, 2.6, '#fff4df')).join('') + line('M96 172Q120 192 144 172', '#fff4df', 7) + `<text x="103" y="212" text-anchor="middle" font-family="Arial Rounded MT Bold, Trebuchet MS, sans-serif" font-weight="900" font-size="22" fill="#fff4df">P</text>` + line('M86 232Q120 243 154 232', '#fff4df', 6) },
  suit: { long: true, on: c => shape('M106 168L120 226L134 168Q120 172 106 168Z', '#fffaf2') + shape('M101 167L120 226L104 206L108 200L94 190ZM139 167L120 226L136 206L132 200L146 190Z', dark(c)) + shape('M120 184L108 177V191ZM120 184L132 177V191Z', '#d1283f') + dot(120, 206, 2.4, INK) + dot(120, 214, 2.4, INK) + line('M120 226V240', dark(c), 3) },
  gold: { long: true, colour: '#f2b632', on: c => [[98, 190], [114, 198], [132, 188], [144, 204], [102, 214], [124, 220], [142, 228], [94, 230], [112, 234]].map(([x, y], i) => i % 2 ? star(x, y, 6, '#fff6cf', 0) : dot(x, y, 3.4, '#fff6cf')).join('') + line('M94 172Q120 194 146 172', dark(c), 8) },
  hoodie: { long: true, on: c => shape('M98 214H142L148 234Q120 240 92 234Z', dark(c)) + line('M112 178V196M128 178V192', '#fff4df') + line('M94 172Q120 194 146 172', dark(c), 9) },
  shirt: { long: true, on: c => line('M120 178V240', dark(c), 3) + [192, 208, 224].map(y => dot(127, y, 2.6, '#fff4df')).join('') + shape('M102 166L120 180L108 192L96 172ZM138 166L120 180L132 192L144 172Z', light(c)) },
  dice: { on: c => line('M106 169Q120 180 134 169', dark(c)) + `<g transform="rotate(-8 120 208)"><rect x="103" y="191" width="34" height="34" rx="7" fill="#fff" stroke="${INK}" stroke-width="3.500"/>${[[112, 200], [128, 200], [120, 208], [112, 216], [128, 216]].map(([x, y]) => dot(x, y, 3.2, '#d1283f')).join('')}</g>` },
  raincoat: { long: true, on: c => line('M94 172Q120 194 146 172', dark(c), 9) + line('M120 186V240', dark(c), 4) + [198, 214, 230].map(y => line(`M114 ${y}H126`, '#fff4df', 5)).join('') + shape('M92 214H108V228H91ZM148 214H132V228H149Z', light(c)) },
  serpent: { long: true, on: c => line('M104 170Q120 182 136 170', dark(c), 7) + line('M96 232Q92 218 112 220Q142 222 136 208Q130 200 112 200', INK, 13) + line('M96 232Q92 218 112 220Q142 222 136 208Q130 200 112 200', '#8fe07a', 7) + oval(108, 197, 10, '#8fe07a', 8, 3) + dot(104, 195, 2, INK) + dot(111, 195, 2, INK) + line('M98 199L91 202', '#e8455c', 3) },
  rainbow: { long: true, on: () => ['#e8455c', '#ff8a3c', '#ffd23f', '#58b868', '#4fb8f0', '#8a5cc9'].map((c, i) => blob(`M${88 - i * .7} ${181 + i * 9}Q120 ${187 + i * 9} ${152 + i * .7} ${181 + i * 9}V${190.500 + i * 9}Q120 ${197 + i * 9} ${87.500 - i * .7} ${190.500 + i * 9}Z`, c)).join('') },
  hero: { long: true, on: c => shape('M120 190L146 194Q144 220 120 234Q96 220 94 194Z', '#ffd23f') + star(120, 210, 13, '#e8455c', 3) + line('M104 168Q120 178 136 168', light(c), 5) },
  space: { long: true, colour: '#eef1fa', on: () => line('M98 170Q120 186 142 170', INK, 14) + line('M98 170Q120 186 142 170', '#8b93ab', 7) + shape('M100 200H140V226H100Z', '#c9d3ee') + dot(109, 208, 3.500, '#e8455c') + dot(120, 208, 3.500, '#ffd23f') + dot(131, 208, 3.500, '#58b868') + line('M107 219H133', '#4379d8', 5) + line('M88 190L100 200M152 190L140 200', '#ff8a3c', 4) },
};
const LEGS = { left: 'M105 240L103 296', right: 'M135 240L137 296', leftTop: 'M105 240L104 268', rightTop: 'M135 240L136 268' };
const hips = c => shape('M83 232Q120 242 157 232L159 254Q140 262 120 256Q100 262 81 254Z', c);
const BOTTOMS = {
  trousers: { on: c => limb(LEGS.left, c, 24) + limb(LEGS.right, c, 24) + hips(c) + line('M120 246V258', dark(c), 3) },
  shorts: { on: c => limb(LEGS.leftTop, c, 27) + limb(LEGS.rightTop, c, 27) + hips(c) + line('M120 246V258', dark(c), 3) },
  skirt: { on: c => shape('M84 232Q120 242 156 232L172 278Q120 294 68 278Z', c) + line('M104 246L98 276M120 248V280M136 246L142 276', dark(c), 3) },
  joggers: { on: c => limb(LEGS.left, c, 24) + limb(LEGS.right, c, 24) + hips(c) + line('M94 260L92 292M146 260L148 292', '#fff4df', 5) + line('M114 246V256M126 246V256', '#fff4df', 3) },
  ripped: { on: (c, s) => limb(LEGS.left, c, 24) + limb(LEGS.right, c, 24) + hips(c) + line('M120 246V258', dark(c), 3) + [[104, 272], [137, 280]].map(([x, y]) => blob(`M${x - 8} ${y - 4}L${x + 8} ${y - 5}L${x + 7} ${y + 5}L${x - 7} ${y + 4}Z`, s) + line(`M${x - 8} ${y}H${x + 8}`, light(c), 2)).join('') },
  tutu: { on: c => shape('M84 232Q120 242 156 232C176 240 190 254 184 264Q176 274 166 266Q158 280 146 270Q134 284 120 272Q106 284 94 270Q82 280 74 266Q64 274 56 264C50 254 64 240 84 232Z', light(c)) + line('M100 246L88 262M112 248L106 266M128 248L134 266M140 246L152 262', c, 3) },
  kilt: { on: c => shape('M84 232Q120 242 156 232L164 276Q120 288 76 276Z', c) + line('M80 254Q120 266 160 254M78 268Q120 280 162 268', dark(c), 4) + line('M100 240L95 279M120 242V282M140 240L145 279', dark(c), 4) + line('M79 261Q120 273 161 261M110 241L107 281M130 241L133 281', '#ffd879', 1.5) + oval(120, 262, 8, '#fff4df', 9, 3) },
  goldies: { colour: '#f2b632', on: c => limb(LEGS.left, c, 24) + limb(LEGS.right, c, 24) + hips(c) + line('M120 246V258', dark(c), 3) + star(103, 274, 6, '#fff6cf', 0) + star(138, 284, 6, '#fff6cf', 0) + dot(136, 264, 3, '#fff6cf') + dot(104, 292, 3, '#fff6cf') + dot(92, 248, 3, '#fff6cf') + dot(148, 248, 3, '#fff6cf') },
  pinafore: { on: c => shape('M84 232Q120 242 156 232L174 280Q120 296 66 280Z', c) + line('M102 248L95 278M120 250V282M138 248L145 278', dark(c), 3),
    over: c => line('M100 172L102 196M140 172L138 196', INK, 14) + line('M100 172L102 196M140 172L138 196', c, 7) + shape('M97 192H143L150 238Q120 246 90 238Z', c) + heart(120, 214, 9, light(c), 3) },
  dungarees: { on: c => limb(LEGS.left, c, 26) + limb(LEGS.right, c, 26) + hips(c) + line('M120 246V258', dark(c), 3),
    over: c => line('M100 172L103 198M140 172L137 198', INK, 13) + line('M100 172L103 198M140 172L137 198', c, 6) + shape('M100 196H140L145 238Q120 244 95 238Z', c) + shape('M109 212H131V224Q120 230 109 224Z', light(c)) + dot(104, 201, 3.4, '#ffd879') + dot(136, 201, 3.4, '#ffd879') },
  spotty: { on: c => limb(LEGS.left, c, 21) + limb(LEGS.right, c, 21) + hips(c) + [[96, 250], [112, 250], [130, 250], [146, 248], [99, 268], [108, 280], [98, 292], [132, 266], [142, 278], [133, 291]].map(([x, y]) => dot(x, y, 3.2, '#fff4df')).join('') },
  flares: { on: c => shape('M84 240L90 278L78 314H116L119 256L121 256L124 314H162L150 278L156 240Z', c) + hips(c) + line('M120 246V258M92 306H112M128 306H148', dark(c), 3) },
  scaly: { on: c => limb(LEGS.left, c, 24) + limb(LEGS.right, c, 24) + hips(c) + [[104, 266], [104, 280], [104, 293], [136, 266], [136, 280], [137, 293], [100, 249], [120, 252], [140, 249]].map(([x, y]) => blob(`M${x} ${y - 6}L${x + 6} ${y}L${x} ${y + 6}L${x - 6} ${y}Z`, light(c)) + blob(`M${x} ${y - 2.5}L${x + 2.500} ${y}L${x} ${y + 2.500}L${x - 2.500} ${y}Z`, dark(c))).join('') },
  mermaid: { barefoot: true, on: c => shape('M112 300Q86 296 72 318Q96 328 120 314Q144 328 168 318Q154 296 128 300Z', light(c)) + shape('M83 232Q120 242 157 232Q166 270 130 304H110Q74 270 83 232Z', c) + [[104, 254], [120, 256], [136, 254], [96, 268], [112, 270], [128, 270], [144, 268], [106, 284], [120, 285], [134, 284]].map(([x, y]) => line(`M${x - 6} ${y}Q${x} ${y + 7} ${x + 6} ${y}`, light(c), 3)).join('') },
};
/** The whole character as SVG text. `box` crops it to one of the shapes in BOX. */
export function person(look, box = 'all') {
  const skin = colourOf('skin', look.skin), hairC = colourOf('hairColour', look.hairColour), shoeC = colourOf('shoeColour', look.shoeColour);
  const top = TOP[look.top], low = BOTTOMS[look.bottoms], hat = HATS[look.hat], neck = NECK[look.neck], back = BACK[look.back], hold = HOLD[look.hold], pal = PALS[look.pal];
  const topC = top.colour ?? colourOf('topColour', look.topColour), lowC = low.colour ?? colourOf('bottomsColour', look.bottomsColour);
  // Tall hair is pressed flat by a hat that covers the head.
  const worn = HAIR[look.hair], hair = hat.covers && worn.flat ? HAIR[worn.flat] : worn;
  const arm = side => { const x = side === 'left' ? 72 : 168; return `<g class="pc-arm-${side}">${limb(ARM[side], skin, 17)}${top.long ? limb(ARM[side], top.sleeve ?? topC, 21) + dot(x, 233, 13, INK) + dot(x, 233, 9, skin) : limb(ARM[side + 'Top'], topC, 21)}</g>`; };
  return `<svg class="pc" viewBox="${BOX[box]}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">`
    + `<g class="pc-body">${back.behind ?? ''}${low.barefoot ? '' : limb(LEGS.left, skin, 18) + limb(LEGS.right, skin, 18)}`
    + `<g class="pc-up"><g class="pc-back">${hair.back?.(hairC) ?? ''}</g>${low.on(lowC, skin)}${low.barefoot ? '' : both(SHOES[look.shoes](shoeC))}${hold.art ?? ''}${arm('left')}${arm('right')}`
    + line('M120 156V170', INK, 32) + line('M120 156V168', dark(skin), 24)
    + shape(TORSO, topC) + top.on(topC) + (low.over ? low.over(lowC) : line('M84 236Q120 247 156 236', INK)) + (back.front ?? '') + (neck.art ?? '')
    + `<g class="pc-head">${hair.covers ? '' : [66, 174].map(x => `<circle cx="${x}" cy="114" r="11" fill="${skin}" stroke="${INK}" stroke-width="4"/>`).join('')}`
    + shape(HEAD, skin) + EXTRA[look.extra](skin, hairC)
    + `<g class="pc-eyes">${EYES[look.eyes](skin)}</g>` + line('M89 99Q98 94 106 98M134 98Q142 94 151 99', dark(hairC), 4) + (look.extra === 'nose' || look.extra === 'whiskers' ? '' : line('M117 127Q120 130 123 127', dark(dark(skin)), 3))
    + MOUTH[look.mouth]() + (hair.front?.(hairC) ?? '') + GLASSES[look.glasses]() + (hat.art ?? '') + `</g></g>${pal.art ?? ''}</g></svg>`;
}
