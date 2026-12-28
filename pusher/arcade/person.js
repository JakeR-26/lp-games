// The player's character, drawn as SVG text from a look such as { skin: 'peach', hair: 'bob', ... }. No DOM.
// To add a hat or new clothes, add an entry to a slot here and list it in wardrobe.js.
import { colourOf } from './wardrobe.js';

const INK = '#35161f';
export const BOX = { all: '0 0 240 340', head: '10 2 220 220', face: '54 50 132 132', body: '46 148 148 148', legs: '46 206 148 128' };

const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const dark = c => mix(c, '#2a0b20', .24), light = c => mix(c, '#ffffff', .34);
const line = (d, colour, w = 4) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
const blob = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const dot = (x, y, r, fill, ry = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${fill}"/>`;
/** An arm or leg: a thick line with an outline round it. */
const limb = (d, colour, w) => line(d, INK, w + 8) + line(d, colour, w);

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
  spiky: { front: c => shape('M64 108C56 94 54 80 58 68L46 60L66 54L62 38L84 42L88 24L106 36L120 18L133 35L152 24L155 42L177 37L173 54L194 60L182 69C186 82 184 96 176 108C172 100 170 94 168 86L152 92L144 78L128 92L118 77L102 92L92 80L74 91C71 97 68 103 64 108Z', c) + shine(c) },
  curly: { front: c => cloud(PUFFS, c) + dot(120, 66, 38, c, 15) + line('M88 60Q94 50 104 48', light(c), 5) + line('M124 40Q132 38 138 42', light(c), 5) },
  afro: { back: c => cloud(AFRO, c) + dot(120, 84, 64, c, 56), front: c => blob('M66 98C68 66 92 52 120 52C148 52 172 66 174 98C166 84 158 80 150 82C142 74 130 74 120 79C110 74 98 74 90 82C82 80 74 84 66 98Z', c) + line('M66 98C74 84 82 80 90 82C98 74 110 74 120 79C130 74 142 74 150 82C158 80 166 84 174 98', INK) + line('M70 54Q80 38 98 34', light(c), 6) },
  bob: { back: c => shape('M120 40C64 40 50 82 52 118L48 158Q50 172 68 170L172 170Q190 172 192 158L188 118C190 82 176 40 120 40Z', dark(c)), front: c => shape('M63 142C46 128 48 62 80 46C104 34 136 34 160 46C192 62 194 128 177 142C172 128 172 108 169 90C140 98 100 98 71 90C68 108 68 128 63 142Z', c) + shine(c) },
  long: { back: c => shape('M120 40C62 40 48 84 50 124L42 216Q62 226 80 216L160 216Q178 226 198 216L190 124C192 84 178 40 120 40Z', dark(c)), front: c => shape('M60 164C44 128 46 62 80 46C104 34 136 34 160 46C194 62 196 128 180 164C172 138 172 112 166 94C148 92 130 82 120 68C110 82 92 92 74 94C68 112 68 138 60 164Z', c) + shine(c) },
  ponytail: { back: c => shape('M150 52C172 26 212 40 212 84C212 122 200 142 206 166C184 164 172 144 176 112C178 90 170 74 150 72Z', c) + line('M194 72C200 96 190 118 192 140', dark(c), 4) + shape('M150 46L168 56L158 76L142 66Z', '#e8455c'), front: c => shape(PULLED, c) + shine(c) },
  bunches: { back: c => [1, -1].map(s => `<g transform="matrix(${s} 0 0 1 ${s < 0 ? 240 : 0} 0)">${shape('M178 78C208 66 226 96 218 130C214 150 208 156 210 170C190 170 180 152 182 128C183 110 176 98 172 92Z', c)}${line('M200 94C206 112 198 128 200 146', dark(c), 4)}${dot(177, 84, 10, INK, 11)}${dot(177, 84, 6, '#e8455c', 7)}</g>`).join(''), front: c => shape(FRINGE, c) + shine(c) },
  bun: { back: c => shape('M120 8C142 8 152 22 148 38C146 50 94 50 92 38C88 22 98 8 120 8Z', c) + line('M106 24Q120 14 134 26', dark(c), 4), front: c => shape(PULLED, c) + shine(c) },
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
  beard: (s, c) => `<path fill-rule="evenodd" d="M67 114C71 127 82 132 94 133C106 127 134 127 146 133C158 132 169 127 173 114C176 152 150 175 120 175C90 175 64 152 67 114ZM102 136C102 150 110 157 120 157C130 157 138 150 138 136C130 132 110 132 102 136Z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
};
const pair = d => `<g fill="#fff" fill-opacity=".12" stroke="#222034" stroke-width="5">${d}</g>` + line('M116 114Q120 110 124 114M80 111L66 106M160 111L174 106', '#222034', 4);
const GLASSES = {
  none: () => '',
  round: () => pair('<circle cx="98" cy="116" r="18"/><circle cx="142" cy="116" r="18"/>'),
  square: () => pair('<rect x="79" y="102" width="37" height="28" rx="7"/><rect x="124" y="102" width="37" height="28" rx="7"/>'),
  shades: () => shape('M76 104Q98 100 117 106Q120 108 123 106Q142 100 164 104Q164 130 144 130Q128 130 123 114H117Q112 130 96 130Q76 130 76 104Z', '#222034') + line('M86 110L96 108M132 110L142 108', '#7d86b8', 4),
};

// ---- clothes ----
const ARM = { left: 'M94 183Q76 202 73 228', leftTop: 'M94 183Q85 192 80 203', right: 'M146 183Q164 202 167 228', rightTop: 'M146 183Q155 192 160 203' };
const TOP = {
  tee: { on: c => line('M106 169Q120 180 134 169', dark(c)) },
  stripes: { on: () => blob('M86.500 192L85.700 204Q120 212 154.300 204L153.500 192Q120 200 86.500 192ZM84.800 215L84 227Q120 236 156 227L155.200 215Q120 223 84.800 215Z', '#fff4df') + line('M106 169Q120 180 134 169', INK, 3) },
  coin: { on: c => line('M106 169Q120 180 134 169', dark(c)) + `<circle cx="120" cy="208" r="17" fill="#d98841" stroke="${INK}" stroke-width="3.500"/><circle cx="120" cy="208" r="12" fill="none" stroke="#f6bd7c" stroke-width="2.500"/>` + line('M115 204Q115 200 120 200Q125 200 125 204Q125 207 115 216H126', '#6b2f17', 3.5) },
  hoodie: { long: true, on: c => shape('M98 214H142L148 234Q120 240 92 234Z', dark(c)) + line('M112 178V196M128 178V192', '#fff4df') + line('M94 172Q120 194 146 172', dark(c), 9) },
  shirt: { long: true, on: c => line('M120 178V240', dark(c), 3) + [192, 208, 224].map(y => dot(127, y, 2.6, '#fff4df')).join('') + shape('M102 166L120 180L108 192L96 172ZM138 166L120 180L132 192L144 172Z', light(c)) },
};
const LEGS = { left: 'M105 240L103 296', right: 'M135 240L137 296', leftTop: 'M105 240L104 268', rightTop: 'M135 240L136 268' };
const hips = c => shape('M83 232Q120 242 157 232L159 254Q140 262 120 256Q100 262 81 254Z', c);
const BOTTOMS = {
  trousers: { on: c => limb(LEGS.left, c, 24) + limb(LEGS.right, c, 24) + hips(c) + line('M120 246V258', dark(c), 3) },
  shorts: { on: c => limb(LEGS.leftTop, c, 27) + limb(LEGS.rightTop, c, 27) + hips(c) + line('M120 246V258', dark(c), 3) },
  skirt: { on: c => shape('M84 232Q120 242 156 232L172 278Q120 294 68 278Z', c) + line('M104 246L98 276M120 248V280M136 246L142 276', dark(c), 3) },
  dungarees: { on: c => limb(LEGS.left, c, 26) + limb(LEGS.right, c, 26) + hips(c) + line('M120 246V258', dark(c), 3),
    over: c => line('M100 172L103 198M140 172L137 198', INK, 13) + line('M100 172L103 198M140 172L137 198', c, 6) + shape('M100 196H140L145 238Q120 244 95 238Z', c) + shape('M109 212H131V224Q120 230 109 224Z', light(c)) + dot(104, 201, 3.4, '#ffd879') + dot(136, 201, 3.4, '#ffd879') },
};
const shoe = 'M86 322Q84 304 98 302H112Q116 304 116 322Z';
const oneShoe = shape(shoe, '#e8455c') + blob('M87 317H115V321H87Z', '#fff4df');
const SHOES = oneShoe + `<g transform="matrix(-1 0 0 1 240 0)">${oneShoe}</g>`;

/** The whole character as SVG text. `box` crops it: all, head, face, body or legs. */
export function person(look, box = 'all') {
  const skin = colourOf('skin', look.skin), hairC = colourOf('hairColour', look.hairColour), topC = colourOf('topColour', look.topColour), lowC = colourOf('bottomsColour', look.bottomsColour);
  const hair = HAIR[look.hair], top = TOP[look.top], low = BOTTOMS[look.bottoms];
  const arm = side => `<g class="pc-arm-${side}">${limb(ARM[side], skin, 17)}${top.long ? limb(ARM[side], topC, 21) + dot(side === 'left' ? 72 : 168, 233, 13, INK) + dot(side === 'left' ? 72 : 168, 233, 9, skin) : limb(ARM[side + 'Top'], topC, 21)}</g>`;
  return `<svg class="pc" viewBox="${BOX[box]}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">`
    + `<g class="pc-body">${limb(LEGS.left, skin, 18)}${limb(LEGS.right, skin, 18)}`
    + `<g class="pc-up"><g class="pc-back">${hair.back?.(hairC) ?? ''}</g>${low.on(lowC)}${SHOES}${arm('left')}${arm('right')}`
    + line('M120 156V170', INK, 32) + line('M120 156V168', dark(skin), 24)
    + shape(TORSO, topC) + top.on(topC) + (low.over ? low.over(lowC) : line('M84 236Q120 247 156 236', INK))
    + `<g class="pc-head">${hair.covers ? '' : [66, 174].map(x => `<circle cx="${x}" cy="114" r="11" fill="${skin}" stroke="${INK}" stroke-width="4"/>`).join('')}`
    + shape(HEAD, skin) + EXTRA[look.extra](skin, hairC)
    + `<g class="pc-eyes">${EYES[look.eyes](skin)}</g>` + line('M89 99Q98 94 106 98M134 98Q142 94 151 99', dark(hairC), 4) + line('M117 127Q120 130 123 127', dark(dark(skin)), 3)
    + MOUTH[look.mouth]() + (hair.front?.(hairC) ?? '') + GLASSES[look.glasses]() + '</g></g></g></svg>';
}
