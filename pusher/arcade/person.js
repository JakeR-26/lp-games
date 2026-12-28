// The player's character, drawn as SVG text from a look such as { skin: 'peach', hair: 'bob', ... }. No DOM.
// To add clothes or hair, add an entry to a slot here and list it in wardrobe.js. Hats, shoes and everything carried are in gear.js.
import { colourOf } from './wardrobe.js';
import { INK, blob, both, dark, dot, heart, light, limb, line, mix, oval, shape, star } from './ink.js';
import { BACK, HATS, HOLD, NECK, PALS, SHOES } from './gear.js';

export const BOX = { all: '0 0 240 340', head: '10 2 220 220', face: '54 50 132 132', body: '46 148 148 148', legs: '46 206 148 128', hat: '20 -4 200 200', feet: '70 246 100 86', chest: '56 138 128 128', side: '-6 60 250 280' };

const HEAD = 'M66 104C66 70 88 54 120 54C152 54 174 70 174 104C174 142 150 162 120 162C90 162 66 142 66 104Z';
const TORSO = 'M95 170Q120 162 145 170Q152 172 153 184L157 238Q120 248 83 238L87 184Q88 172 95 170Z';

// ---- hair: what goes behind the body and head, and what goes on top ----
const CAP = 'M63 108C52 62 82 38 120 38C158 38 188 62 177 108C171 101 169 93 167 85C148 88 128 83 114 71C106 84 90 91 73 89C71 96 68 103 63 108Z';
const FRINGE = 'M63 114C50 62 82 38 120 38C158 38 190 62 177 114C172 106 170 98 169 91C158 95 152 92 148 86C142 95 126 96 120 87C114 96 98 95 92 86C88 92 82 95 71 91C70 98 68 106 63 114Z';
const PULLED = 'M64 104C58 62 86 42 120 42C154 42 182 62 176 104C171 84 152 70 120 70C88 70 69 84 64 104Z';
const shine = c => line('M84 66Q94 53 110 50', light(c), 6);
const cloud = (list, fill) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`).join('') + list.map(([x, y, r]) => dot(x, y, r - 4, fill)).join('');
const PUFFS = [[72, 88, 17], [78, 66, 20], [98, 50, 21], [122, 44, 22], [146, 51, 21], [163, 67, 20], [168, 88, 17]];
const AFRO = [[58, 114, 23], [52, 88, 25], [64, 60, 27], [90, 40, 27], [120, 34, 27], [150, 40, 27], [176, 60, 27], [188, 88, 25], [182, 114, 23]];

const HAIR = {
  none: {},
  buzz: { front: c => shape('M66 98C66 66 90 50 120 50C150 50 174 66 174 98C166 82 148 76 120 76C92 76 74 82 66 98Z', mix(c, '#c79a80', .22)) },
  short: { front: c => shape(CAP, c) + shine(c) },
  spiky: { flat: 'short', front: c => shape('M64 108C56 94 54 80 58 68L46 60L66 54L62 38L84 42L88 24L106 36L120 18L133 35L152 24L155 42L177 37L173 54L194 60L182 69C186 82 184 96 176 108C172 100 170 94 168 86L152 92L144 78L128 92L118 77L102 92L92 80L74 91C71 97 68 103 64 108Z', c) + shine(c) },
  curly: { front: c => cloud(PUFFS, c) + dot(120, 66, 38, c, 15) + line('M88 60Q94 50 104 48', light(c), 5) + line('M124 40Q132 38 138 42', light(c), 5) },
  afro: { flat: 'curly', back: c => cloud(AFRO, c) + dot(120, 84, 64, c, 56), front: c => blob('M66 98C68 66 92 52 120 52C148 52 172 66 174 98C166 84 158 80 150 82C142 74 130 74 120 79C110 74 98 74 90 82C82 80 74 84 66 98Z', c) + line('M66 98C74 84 82 80 90 82C98 74 110 74 120 79C130 74 142 74 150 82C158 80 166 84 174 98', INK) + line('M70 54Q80 38 98 34', light(c), 6) },
  bob: { back: c => shape('M120 40C64 40 50 82 52 118L48 158Q50 172 68 170L172 170Q190 172 192 158L188 118C190 82 176 40 120 40Z', dark(c)), front: c => shape('M63 142C46 128 48 62 80 46C104 34 136 34 160 46C192 62 194 128 177 142C172 128 172 108 169 90C140 98 100 98 71 90C68 108 68 128 63 142Z', c) + shine(c) },
  long: { back: c => shape('M120 40C62 40 48 84 50 124L42 216Q62 226 80 216L160 216Q178 226 198 216L190 124C192 84 178 40 120 40Z', dark(c)), front: c => shape('M60 164C44 128 46 62 80 46C104 34 136 34 160 46C194 62 196 128 180 164C172 138 172 112 166 94C148 92 130 82 120 68C110 82 92 92 74 94C68 112 68 138 60 164Z', c) + shine(c) },
  ponytail: { back: c => shape('M150 52C172 26 212 40 212 84C212 122 200 142 206 166C184 164 172 144 176 112C178 90 170 74 150 72Z', c) + line('M194 72C200 96 190 118 192 140', dark(c), 4) + shape('M150 46L168 56L158 76L142 66Z', '#e8455c'), front: c => shape(PULLED, c) + shine(c) },
  bunches: { back: c => [1, -1].map(s => `<g transform="matrix(${s} 0 0 1 ${s < 0 ? 240 : 0} 0)">${shape('M178 78C208 66 226 96 218 130C214 150 208 156 210 170C190 170 180 152 182 128C183 110 176 98 172 92Z', c)}${line('M200 94C206 112 198 128 200 146', dark(c), 4)}${dot(177, 84, 10, INK, 11)}${dot(177, 84, 6, '#e8455c', 7)}</g>`).join(''), front: c => shape(FRINGE, c) + shine(c) },
  bun: { flat: 'buzz', back: c => shape('M120 8C142 8 152 22 148 38C146 50 94 50 92 38C88 22 98 8 120 8Z', c) + line('M106 24Q120 14 134 26', dark(c), 4), front: c => shape(PULLED, c) + shine(c) },
  locs: { back: c => [58, 70, 84, 156, 170, 182].map((x, i) => limb(`M${x < 120 ? x + 12 : x - 12} 80Q${x} 120 ${x} ${[164, 178, 186, 186, 178, 164][i]}`, c, 9)).join(''), front: c => shape(CAP, c) + [84, 100, 118, 136, 154].map(x => line(`M${x + 4} 46Q${x} 58 ${x - 4} 74`, dark(c), 4)).join('') },
  quiff: { flat: 'short', front: c => shape('M64 106C56 78 62 58 78 52C70 28 104 6 146 14C170 18 180 34 172 48C184 64 184 88 176 106C171 100 169 92 167 84C140 90 104 88 73 84C71 92 68 100 64 106Z', c) + line('M88 52Q104 26 142 28M98 66Q122 48 156 48', light(c), 5) },
  plaits: { back: c => both([150, 170, 190, 208].map((y, i) => oval(182 - i, y, 12 - i, c, 13)).join('') + shape('M168 216H188L190 230Q178 236 167 230Z', c) + line('M169 217H187', '#e8455c', 6)), front: c => shape('M60 136C46 70 76 38 120 38C164 38 194 70 180 136C172 122 170 104 166 92C148 88 132 78 120 62C108 78 92 88 74 92C70 104 68 122 60 136Z', c) + shine(c) },
  spacebuns: { flat: 'bob', back: c => both(oval(170, 40, 25, c) + line('M160 32Q172 26 180 38Q180 50 168 48', dark(c), 4)), front: c => shape(FRINGE, c) + shine(c) },
  waves: { back: c => shape('M120 38C60 38 44 80 50 112C36 126 52 140 42 154C30 170 48 182 40 198C32 216 52 232 72 224L168 224C188 232 208 216 200 198C192 182 210 170 198 154C188 140 204 126 190 112C196 80 180 38 120 38Z', dark(c)) + line('M58 130Q50 146 58 158Q48 176 58 194M182 130Q190 146 182 158Q192 176 182 194', c, 5), front: c => shape('M58 150C44 132 60 120 52 104C50 60 82 40 120 40C158 40 190 60 188 104C180 120 196 132 182 150C172 132 174 108 160 88C140 92 112 84 98 66C94 84 84 94 72 98C68 116 68 134 58 150Z', c) + shine(c) },
  mohawk: { flat: 'buzz', front: c => shape('M66 98C66 66 90 50 120 50C150 50 174 66 174 98C166 82 148 76 120 76C92 76 74 82 66 98Z', mix(c, '#c79a80', .5)) + shape('M96 84C84 60 80 38 88 14L104 26L120 2L136 26L152 14C160 38 156 60 144 84Q120 94 96 84Z', c) + line('M106 38L110 72M134 38L130 72M120 28V74', light(c), 4) },
  scarf: { covers: true, back: c => shape('M120 40C64 40 52 84 58 126C62 160 76 184 92 194L148 194C164 184 178 160 182 126C188 84 176 40 120 40Z', dark(c)),
    front: c => `<path fill-rule="evenodd" d="M120 38C66 38 50 82 56 124C60 160 84 186 120 188C156 186 180 160 184 124C190 82 174 38 120 38ZM120 72C152 72 164 92 162 116C160 142 142 157 120 157C98 157 80 142 78 116C76 92 88 72 120 72Z" fill="${c}" stroke="${INK}" stroke-width="4"/>` + line('M84 160C96 176 122 182 146 172', dark(c), 4) + line('M76 72Q90 54 110 50', light(c), 6) },
};

// ---- face ----
const twice = fn => fn(98) + fn(142);
const EYES = {
  round: () => twice(x => dot(x, 116, 8, INK, 10) + dot(x + 3, 112, 3, '#fff')),
  lashes: () => twice(x => dot(x, 116, 8, INK, 10) + dot(x + 3, 112, 3, '#fff')) + line('M91 110L83 106M93 106L87 99', INK, 3) + line('M149 110L157 106M147 106L153 99', INK, 3),
  happy: () => twice(x => line(`M${x - 9} 119Q${x} 106 ${x + 9} 119`, INK, 5)),
  wink: () => dot(98, 116, 8, INK, 10) + dot(101, 112, 3, '#fff') + line('M133 117Q142 109 151 117', INK, 5),
  sleepy: s => twice(x => dot(x, 118, 8, INK, 8) + dot(x + 3, 117, 2.5, '#fff') + `<path d="M${x - 11} 104H${x + 11}V115H${x - 11}Z" fill="${s}"/>` + line(`M${x - 10} 115H${x + 10}`, INK, 4)),
};
const MOUTH = {
  smile: () => line('M108 137Q120 148 132 137', INK),
  grin: () => shape('M104 134Q120 138 136 134Q134 152 120 152Q106 152 104 134Z', '#8c2438') + blob('M107 137Q120 140 133 137L132 141Q120 144 108 141Z', '#fff') + blob('M112 148Q120 142 128 148Q120 152 112 148Z', '#f0788a'),
  cheeky: () => line('M106 136Q120 146 134 136', INK) + shape('M117 141.5L130 139Q132 152 124 152Q117 152 117 141.5Z', '#f0788a'),
  ooh: () => `<ellipse cx="120" cy="141" rx="6" ry="7" fill="#8c2438" stroke="${INK}" stroke-width="4"/>`,
  smirk: () => line('M110 140Q124 145 133 134', INK),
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
    + `<g class="pc-body">${back.behind ?? ''}${limb(LEGS.left, skin, 18)}${limb(LEGS.right, skin, 18)}`
    + `<g class="pc-up"><g class="pc-back">${hair.back?.(hairC) ?? ''}</g>${low.on(lowC, skin)}${both(SHOES[look.shoes](shoeC))}${hold.art ?? ''}${arm('left')}${arm('right')}`
    + line('M120 156V170', INK, 32) + line('M120 156V168', dark(skin), 24)
    + shape(TORSO, topC) + top.on(topC) + (low.over ? low.over(lowC) : line('M84 236Q120 247 156 236', INK)) + (back.front ?? '') + (neck.art ?? '')
    + `<g class="pc-head">${hair.covers ? '' : [66, 174].map(x => `<circle cx="${x}" cy="114" r="11" fill="${skin}" stroke="${INK}" stroke-width="4"/>`).join('')}`
    + shape(HEAD, skin) + EXTRA[look.extra](skin, hairC)
    + `<g class="pc-eyes">${EYES[look.eyes](skin)}</g>` + line('M89 99Q98 94 106 98M134 98Q142 94 151 99', dark(hairC), 4) + (look.extra === 'nose' || look.extra === 'whiskers' ? '' : line('M117 127Q120 130 123 127', dark(dark(skin)), 3))
    + MOUTH[look.mouth]() + (hair.front?.(hairC) ?? '') + GLASSES[look.glasses]() + (hat.art ?? '') + `</g></g>${pal.art ?? ''}</g></svg>`;
}
