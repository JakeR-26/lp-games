// Things worn on top of the clothes or carried, drawn where they sit on the character (see BOX.all in person.js).
// `at` is the part of that space an item fills, for showing it on its own in the shop.
import { INK, blob, both, dark, dot, light, line, oval, shape, star } from './ink.js';

const GOLD = '#ffc93a', PINK = '#ff9fc4', SHINE = '#fff6cf';
const coin = (x, y, r) => oval(x, y, r, '#d98841', r, 3) + `<circle cx="${x}" cy="${y}" r="${r * .68}" fill="none" stroke="#f6bd7c" stroke-width="2"/>`;
const PIPS = { 5: [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]] };
/** One face of a dice, with its corner at x, y. */
const die = (x, y, s, n) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * .2}" fill="#fff" stroke="${INK}" stroke-width="4"/>` + PIPS[n].map(([a, b]) => dot(x + s / 2 + a * s * .25, y + s / 2 + b * s * .25, s * .09, '#d1283f')).join('');
const flower = (x, y, c, r = 6) => [0, 1, 2, 3, 4].map(i => oval(x + r * Math.cos(i * 1.257 - .3), y + r * Math.sin(i * 1.257 - .3), r * .8, c, r * .8, 2.5)).join('') + dot(x, y, r * .7, GOLD);

// ---- hats: the brim sits just above the eyebrows. `covers` means nothing sticks out of the top ----
const BRIM = 'M46 76Q120 62 194 76Q198 90 188 90Q120 76 52 90Q42 90 46 76Z';
export const HATS = {
  none: {},
  bow: { art: shape('M152 50L126 34Q118 50 128 66ZM152 50L178 38Q184 54 174 68Z', '#ff5a9d') + oval(152, 51, 8, '#ff86b8') },
  party: { art: shape('M120 4L90 66Q120 76 150 66Z', '#4fb8f0') + line('M110 30L136 42M102 46L144 60', GOLD, 6) + oval(120, 6, 9, '#ff5a7d') },
  beanie: { covers: true, art: shape('M62 82C58 46 86 26 120 26C154 26 182 46 178 82Z', '#e8455c') + line('M88 38L82 70M108 30V68M132 30V68M152 38L158 70', dark('#e8455c'), 4) + shape('M57 72Q120 62 183 72V90Q120 80 57 90Z', '#fff4df') + oval(120, 22, 13, '#fff4df') },
  cap: { covers: true, art: shape('M62 82C58 44 86 28 120 28C154 28 182 44 178 82Q120 70 62 82Z', '#4379d8') + shape('M92 72C92 44 104 30 120 30C136 30 148 44 148 72Q120 68 92 72Z', '#fff4df') + star(120, 52, 11, GOLD, 3) + shape('M60 80Q120 58 180 80Q190 94 178 97Q120 76 62 97Q50 94 60 80Z', '#4379d8') },
  bucket: { covers: true, art: shape('M76 66C80 38 94 28 120 28C146 28 160 38 164 66Z', '#f6c744') + shape('M75 60Q120 52 165 60L192 90Q120 74 48 90Z', '#f6c744') + line('M77 62Q120 54 163 62', dark('#f6c744'), 4) + flower(142, 46, '#fff4df', 5) },
  flowers: { art: line('M66 80Q120 40 174 80', '#3f9e63', 7) + flower(70, 76, '#ff86b8') + flower(86, 62, '#fff4df') + flower(103, 54, '#b98cf0') + flower(121, 51, '#ff86b8', 7) + flower(139, 54, '#fff4df') + flower(155, 62, '#b98cf0') + flower(170, 76, '#ff86b8') },
  cat: { art: line('M66 84Q74 46 120 44Q166 46 174 84', INK, 9) + both(shape('M70 62L68 16L108 42Z', '#413c4c') + blob('M77 50L76 29L94 42Z', '#ff9fc4')) },
  headphones: { art: line('M64 104C50 20 190 20 176 104', INK, 15) + line('M64 104C50 20 190 20 176 104', '#7be0d4', 7) + both(shape('M50 98Q50 88 60 88H70V134H60Q50 134 50 124Z', '#ff5a9d')) },
  propeller: { covers: true, art: shape('M62 82C58 44 86 28 120 28C154 28 182 44 178 82Q120 70 62 82Z', '#f6c744') + blob('M90 74C88 50 100 32 118 30V72Q104 72 90 74Z', '#e8455c') + blob('M150 74C152 50 140 32 122 30V72Q136 72 150 74Z', '#4379d8') + shape('M60 78Q120 62 180 78V88Q120 74 60 88Z', '#3f9e63') + line('M120 28V16', INK, 6) + shape('M120 14Q98 2 84 12Q98 24 120 14ZM120 14Q142 2 156 12Q142 24 120 14Z', '#ff7a59') + dot(120, 14, 5, INK) },
  cowboy: { covers: true, art: shape('M72 74C74 32 88 12 104 20Q120 32 136 20C152 12 166 32 168 74Z', '#b4733f') + shape('M71 60Q120 70 169 60V76Q120 84 71 76Z', '#6b3a22') + star(120, 67, 8, GOLD, 2.5) + shape('M26 60Q50 80 120 76Q190 80 214 60Q206 92 120 90Q34 92 26 60Z', '#b4733f') },
  pirate: { covers: true, art: shape('M40 86C34 48 66 12 120 12C174 12 206 48 200 86Q120 58 40 86Z', '#2f2a3a') + line('M48 76C48 48 78 20 120 20C162 20 192 48 192 76', GOLD, 4) + oval(120, 40, 13, '#fff', 12, 0) + shape('M113 49H127V56H113Z', '#fff') + dot(115, 40, 3.5, INK) + dot(125, 40, 3.5, INK) },
  piggy: { covers: true, art: both(shape('M80 44Q52 20 52 58Q58 70 74 66Z', '#ff8db8')) + shape('M62 84C58 44 86 26 120 26C154 26 182 44 178 84Q120 72 62 84Z', PINK) + oval(120, 60, 17, '#ffb9d4', 12) + dot(114, 60, 3, INK, 4) + dot(126, 60, 3, INK, 4) + dot(95, 50, 4.5, INK) + dot(145, 50, 4.5, INK) },
  tophat: { covers: true, art: shape('M80 74L76 8Q120 -2 164 8L160 74Z', '#2f2a3a') + shape('M79 54Q120 46 161 54V74Q120 68 79 74Z', '#d1283f') + shape(BRIM, '#2f2a3a') + line('M90 16L92 46', '#5c5570', 5) },
  wizard: { covers: true, art: shape('M64 78Q98 52 104 14Q110 -4 146 6Q132 12 136 26Q144 58 176 78Z', '#5a3cc0') + star(112, 54, 8, GOLD, 0) + star(140, 60, 6, GOLD, 0) + star(118, 24, 5, GOLD, 0) + shape(BRIM, '#5a3cc0') + line('M72 72Q120 62 168 72', GOLD, 6) },
  unicorn: { art: both(shape('M74 60L70 26L98 44Z', '#fff') + blob('M80 51L78 37L90 45Z', '#ffb9d4')) + shape('M120 0L105 52Q120 60 135 52Z', '#ffd86b') + line('M113 24L125 18M109 38L130 28M107 50L133 40', '#e08a1e', 3) + flower(100, 56, '#7be0d4', 5) + flower(140, 56, '#ff86b8', 5) + flower(120, 60, '#b98cf0', 5) },
  halo: { art: `<ellipse cx="120" cy="18" rx="42" ry="11" fill="none" stroke="${INK}" stroke-width="15"/><ellipse cx="120" cy="18" rx="42" ry="11" fill="none" stroke="#ffe27a" stroke-width="8"/>` },
  crown: { covers: true, art: shape('M68 80L60 20L90 46L120 8L150 46L180 20L172 80Q120 66 68 80Z', GOLD) + line('M71 70Q120 56 169 70', '#e08a1e', 5) + both(oval(60, 20, 6, '#ff5a7d', 6, 3)) + oval(120, 9, 7, '#4fb8f0', 7, 3) + shape('M120 38L128 48L120 58L112 48Z', '#d1283f') + dot(94, 56, 4.5, '#4fb8f0') + dot(146, 56, 4.5, '#4fb8f0') },
  santa: { covers: true, art: shape('M62 80Q70 22 122 18Q168 20 192 74Q196 90 184 92Q160 50 142 56Q172 64 178 80Z', '#e02f3f') + oval(188, 94, 12, '#fff') + shape('M56 72Q120 60 184 72V90Q120 80 56 90Z', '#fff') },
  strawberry: { covers: true, art: shape('M60 84C56 44 88 22 120 22C152 22 184 44 180 84Q120 72 60 84Z', '#ef3d55') + [[82, 60], [100, 48], [120, 62], [140, 48], [158, 60], [74, 76], [166, 76]].map(([x, y]) => dot(x, y, 2.6, '#ffe27a', 4)).join('') + shape('M120 20L92 24L104 34L98 44L116 36L122 48L128 36L144 42L136 32L148 24Z', '#3f9e63') + line('M120 22V10', '#3f9e63', 6) },
  chef: { covers: true, art: shape('M76 68C44 66 48 26 80 30C86 4 154 4 160 30C192 26 196 66 164 68Z', '#fff') + shape('M74 62Q120 54 166 62V84Q120 74 74 84Z', '#fff') + line('M98 40Q100 50 98 58M142 40Q140 50 142 58', '#c9d3ee', 4) },
  frog: { covers: true, art: both(oval(84, 32, 17, '#6fc25a') + dot(84, 30, 9, '#fff') + dot(86, 31, 5, INK)) + shape('M60 84C56 46 86 30 120 30C154 30 184 46 180 84Q120 70 60 84Z', '#6fc25a') + line('M88 56Q120 72 152 56', INK) + both(dot(82, 62, 7, '#ff9fc4', 4)) },
  sundae: { covers: true, art: shape('M60 82C64 66 82 58 120 58C158 58 176 66 180 82Q120 70 60 82Z', '#e3a357') + shape('M66 64Q58 44 82 42Q88 20 120 20Q152 20 158 42Q182 44 174 64Q160 78 148 64Q134 80 120 66Q106 80 92 64Q80 78 66 64Z', '#ffb9d4') + oval(120, 14, 10, '#e02f3f') + line('M90 46L96 52M112 34L106 40M136 36L142 42M150 50L156 46', '#7be0d4', 4) },
  serpent: { covers: true, art: line('M70 74Q120 56 170 74', INK, 30) + line('M70 74Q120 56 170 74', '#58b868', 22) + line('M84 52Q120 36 156 52', INK, 28) + line('M84 52Q120 36 156 52', '#58b868', 20) + [[82, 70], [104, 65], [128, 65], [152, 69], [98, 46], [138, 45]].map(([x, y]) => dot(x, y, 5, '#ffd86b', 4)).join('') + line('M120 34Q126 26 132 26', INK, 24) + line('M120 34Q126 26 132 26', '#58b868', 16) + oval(140, 22, 18, '#58b868', 14) + dot(134, 17, 3.500, INK) + dot(147, 17, 3.5, INK) + line('M156 26L168 28L172 24M168 28L171 33', '#e8455c', 3) },
  viking: { covers: true, art: both(shape('M70 62Q40 62 36 18Q58 24 88 42Z', '#fff4df')) + shape('M62 84C58 44 86 28 120 28C154 28 182 44 178 84Q120 72 62 84Z', '#aab4cc') + shape('M110 29H130V76H110Z', GOLD) + shape('M58 72Q120 58 182 72V90Q120 78 58 90Z', GOLD) + [74, 96, 144, 166].map(x => dot(x, 78 - Math.abs(120 - x) * -.04, 3, '#8a5a1c')).join('') },
  dino: { covers: true, art: shape('M120 6L104 26H136ZM88 16L82 38L104 28ZM152 16L158 38L136 28ZM64 40L66 62L82 44ZM176 40L174 62L158 44Z', '#ff8a3c') + shape('M58 92C52 44 86 24 120 24C154 24 188 44 182 92Q170 70 120 70Q70 70 58 92Z', '#58b868') + both(dot(92, 50, 8, '#fff') + dot(94, 51, 4.500, INK)) + shape('M84 74L92 84L100 72L110 82L120 71L130 82L140 72L148 84L156 74Q120 64 84 74Z', '#fff') },
  ufo: { covers: true, art: `<path d="M84 60L62 104H178L156 60Z" fill="#c8ff7a" opacity=".28"/>` + shape('M86 44Q88 8 120 8Q152 8 154 44Z', '#bfe8ff') + oval(120, 34, 13, '#8fd45a', 14, 3) + dot(115, 32, 3.500, INK, 5) + dot(125, 32, 3.500, INK, 5) + shape('M44 58Q62 38 120 38Q178 38 196 58Q178 78 120 78Q62 78 44 58Z', '#b9a5e8') + [66, 92, 120, 148, 174].map((x, i) => oval(x, 60 + (i % 4 ? 3 : 0), 5, ['#ffe27a', '#ff86d0', '#7be0d4', '#ff86d0', '#ffe27a'][i], 5, 2.5)).join('') },
};

// ---- round the neck ----
const V = 'M100 170L120 206L140 170';
export const NECK = {
  none: {},
  bowtie: { art: shape('M120 176L101 166V188ZM120 176L139 166V188Z', '#d1283f') + oval(120, 177, 5, '#f0596c', 5, 3) },
  bandana: { art: shape('M88 168Q120 182 152 168L120 206Z', '#d1283f') + [[108, 180], [120, 186], [132, 180], [120, 196]].map(([x, y]) => dot(x, y, 2.4, '#fff')).join('') },
  scarf: { art: shape('M130 180L152 178L158 222L138 226Z', '#ff7a59') + line('M136 196L153 193M138 210L155 207', '#fff4df', 5) + shape('M88 164Q120 176 152 164L154 180Q120 198 86 180Z', '#ff7a59') + line('M106 172L104 186M132 172L134 187', '#fff4df', 5) },
  pearls: { art: Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 2 - 1; return oval(120 + t * 28, 188 - t * t * 18, 5.5, '#fff', 5.5, 2.5); }).join('') },
  medal: { art: line(V, INK, 12) + line(V, '#4379d8', 6) + oval(120, 214, 14, GOLD) + star(120, 214, 8, SHINE, 0) },
  chain: { art: line(V, INK, 10) + `<path d="${V}" fill="none" stroke="${GOLD}" stroke-width="5" stroke-dasharray="6 3"/>` + coin(120, 214, 16) + `<text x="120" y="221" text-anchor="middle" font-family="Arial Rounded MT Bold, Trebuchet MS, sans-serif" font-weight="900" font-size="19" fill="#6b2f17">2</text>` },
  tie: { art: shape('M112 170H128L124 182L132 218L120 230L108 218L116 182Z', '#4379d8') + line('M112 200L128 194M110 214L130 206', '#ffd86b') },
  lei: { art: Array.from({ length: 7 }, (_, i) => { const t = i / 6 * 2 - 1; return flower(120 + t * 32, 196 - t * t * 26, ['#ff86b8', '#fff4df', '#ffb35a'][i % 3], 5); }).join('') },
  dice: { art: line(V, INK, 9) + line(V, '#d5dbe8', 4) + `<g transform="rotate(12 120 215)">${die(106, 201, 28, 5)}</g>` },
  serpent: { art: line('M88 172Q120 196 152 172M146 178Q160 196 150 222', INK, 20) + line('M88 172Q120 196 152 172M146 178Q160 196 150 222', '#58b868', 12) + [[96, 178], [112, 184], [130, 183], [155, 200]].map(([x, y]) => dot(x, y, 3.5, '#ffd86b')).join('') + line('M148 236V244L144 248M148 244L152 248', '#e8455c', 3) + oval(149, 226, 11, '#58b868', 12) + dot(145, 223, 2.8, INK) + dot(154, 223, 2.8, INK) },
};

// ---- on the back. `front` is what shows over the clothes, `alone` how the shop shows it when that differs ----
const strap = c => both(line('M99 170Q92 190 94 224', INK, 12) + line('M99 170Q92 190 94 224', c, 5));
const FEATHERS = shape('M142 190C160 128 214 116 232 134C236 150 226 156 230 168C228 182 216 184 218 196C210 210 198 206 196 218C180 228 156 222 142 214Z', '#fff');
const BUTTERFLY = shape('M144 188C164 118 236 110 236 154C236 188 198 202 150 204Z', '#ff8a3c') + blob('M166 178C180 146 220 136 222 156C222 176 194 188 166 190Z', '#ffd86b') + shape('M146 204C190 200 218 220 206 246C192 272 158 250 142 222Z', '#b05cf0') + dot(186, 230, 9, '#ffb9e4') + dot(214, 150, 5, '#fff');
const JET = shape('M44 226L52 252L57 240L62 256L67 240L74 226Z', '#ff8a3c') + blob('M51 228L59 246L67 228Z', '#ffe27a') + shape('M42 172Q42 152 59 144Q76 152 76 172V226H42Z', '#d5dbe8') + shape('M42 172Q42 152 59 144Q76 152 76 172Z', '#e8455c') + line('M50 184V214', '#fff', 5);
export const BACK = {
  none: {},
  backpack: { at: '56 130 128 128', behind: shape('M66 190Q62 156 92 156H148Q178 156 174 190V232Q174 246 160 246H80Q66 246 66 232Z', '#3f9e63'), front: strap('#2f7a4b'),
    alone: line('M104 150Q120 128 136 150', INK, 11) + line('M104 150Q120 128 136 150', '#2f7a4b', 4) + shape('M72 186Q72 146 120 146Q168 146 168 186V238Q168 252 154 252H86Q72 252 72 238Z', '#3f9e63') + shape('M72 180Q120 200 168 180V170Q164 146 120 146Q76 146 72 170Z', '#58b868') + shape('M90 208H150V240H90Z', '#58b868') + line('M100 217H140', GOLD, 4) + oval(120, 191, 6, GOLD, 6, 3) },
  cape: { at: '34 156 172 148', behind: shape('M92 168Q120 160 148 168L196 290Q174 300 158 288Q140 302 120 290Q100 302 82 288Q66 300 44 290Z', '#d1283f') + line('M84 204L70 280M156 204L170 280M120 200V280', dark('#d1283f'), 4), front: line('M97 171Q120 186 143 171', INK, 11) + line('M97 171Q120 186 143 171', '#d1283f', 5) + oval(120, 179, 6, GOLD, 6, 3) },
  butterfly: { at: '0 108 240 160', behind: both(BUTTERFLY) },
  angel: { at: '0 112 240 124', behind: both(FEATHERS + line('M168 176Q196 152 220 150M172 192Q194 176 214 176M172 206Q186 198 200 198', '#c9d3ee', 4)) },
  jetpack: { at: '30 136 180 128', behind: both(JET) + shape('M76 176H164V216H76Z', '#8b93ab'), front: strap('#5c6480') },
  shell: { at: '46 138 148 124', behind: shape('M120 146Q182 146 184 202Q182 254 120 254Q58 254 56 202Q58 146 120 146Z', '#4d8f4a') + shape('M120 172L148 186V216L120 232L92 216V186Z', '#7fbf5a') + line('M120 172V148M148 186L172 172M148 216L172 230M120 232V252M92 216L68 230M92 186L68 172', '#2f6636', 4), front: strap('#2f6636') },
  batwings: { at: '-4 92 248 156', behind: both(shape('M144 188Q160 120 212 100Q214 116 238 126Q228 142 236 162Q216 162 212 184Q194 178 184 202Q170 194 146 214Z', '#7a35c8') + line('M150 186Q176 132 210 106M152 192Q190 156 232 160M152 198Q178 178 210 182', '#4a1488', 4)) },
  rainbow: { at: '34 156 172 148', behind: shape('M92 168Q120 160 148 168L196 290Q174 300 158 288Q140 302 120 290Q100 302 82 288Q66 300 44 290Z', '#e8455c') + ['#ff8a3c', '#ffd23f', '#58b868', '#4fb8f0', '#8a5cc9'].map((c, i) => blob(`M${95 + i * 5} 170H${145 - i * 5}L${184 - i * 13} 288Q120 294 ${56 + i * 13} 288Z`, c)).join('') + line('M92 168L44 290M148 168L196 290', INK), front: line('M97 171Q120 186 143 171', INK, 11) + line('M97 171Q120 186 143 171', '#ffd23f', 5) + star(120, 180, 9, '#fff', 3) },
};

// ---- in the hand at 72, 232. Drawn before the hand, so the hand closes over it ----
const stick = (x, y, c = '#fff4df') => line(`M78 246L${x} ${y}`, INK, 9) + line(`M78 246L${x} ${y}`, c, 4);
export const HOLD = {
  none: {},
  lolly: { at: '12 142 84 108', art: stick(48, 184) + oval(44, 172, 20, '#ff86b8') + line('M44 172Q50 166 52 174Q48 184 38 178Q32 166 44 160Q58 158 60 172', '#fff', 4) },
  balloon: { at: '-14 40 120 200', art: line('M74 232Q40 180 34 124', INK, 3) + shape('M34 120L27 130H41Z', '#e8455c') + oval(32, 90, 26, '#e8455c', 31) + line('M18 84Q20 70 30 68', '#ffb3bd', 5) },
  icecream: { at: '14 134 90 116', art: shape('M34 190L76 186L74 246Z', '#e3a357') + line('M42 200L72 222M46 188L74 208M68 188L62 218', '#b4733f', 3) + oval(42, 178, 14, '#ff9fc4') + oval(66, 174, 14, '#fff4df') + oval(53, 160, 14, '#8a5a3c') + oval(54, 145, 5, '#e8455c', 5, 3) },
  floss: { at: '-6 122 104 130', art: stick(50, 190) + [[28, 176, 17], [62, 178, 17], [24, 156, 17], [66, 156, 17], [45, 144, 18]].map(([x, y, r]) => oval(x, y, r, '#ffa9d6')).join('') + dot(45, 164, 26, '#ffa9d6') + line('M32 160Q38 150 48 152M44 174Q54 174 58 166', '#fff', 4) },
  wand: { at: '4 136 90 116', art: stick(46, 180, '#b98cf0') + star(42, 168, 24, GOLD) + dot(18, 146, 3, SHINE) + dot(72, 150, 3.5, SHINE) },
  pennies: { at: '26 226 92 76', art: coin(58, 254, 9) + coin(72, 251, 9) + coin(86, 254, 9) + shape('M46 256H98L92 292H52Z', '#4fb8f0') + line('M48 264H96', '#fff', 4) + `<path d="M48 256Q72 206 96 256" fill="none" stroke="${INK}" stroke-width="4"/>` },
  teddy: { at: '26 218 92 98', art: oval(56, 296, 9, '#c98a4e') + oval(88, 296, 9, '#c98a4e') + oval(72, 282, 19, '#c98a4e', 18) + dot(72, 284, 10, '#f3d3a4') + oval(56, 242, 8, '#c98a4e') + oval(88, 242, 8, '#c98a4e') + oval(72, 254, 20, '#c98a4e', 17) + dot(72, 260, 8, '#f3d3a4', 6) + dot(65, 252, 2.8, INK) + dot(79, 252, 2.8, INK) + dot(72, 258, 3, INK, 2) },
  trophy: { at: '6 150 100 104', art: line('M30 176Q14 178 22 196Q28 204 38 202M74 176Q90 178 82 196Q76 204 66 202', INK, 10) + line('M30 176Q14 178 22 196Q28 204 38 202M74 176Q90 178 82 196Q76 204 66 202', GOLD, 4) + shape('M28 164H76Q78 206 52 212Q26 206 28 164Z', GOLD) + shape('M46 210H60L66 236H40Z', GOLD) + shape('M34 234H72V246H34Z', '#6b3a22') + star(52, 184, 11, SHINE, 0) },
  flowers: { at: '6 158 88 92', art: line('M76 242L36 196M76 242L52 188M76 242L68 190', '#3f9e63', 4) + flower(34, 192, '#ff86b8', 8) + flower(68, 184, '#b98cf0', 8) + flower(51, 174, '#ffb35a', 8) + shape('M44 212L82 204L80 246H70Z', '#fff4df') },
  die: { at: '18 224 88 88', art: `<g transform="rotate(-10 62 266)">${die(32, 238, 56, 5)}</g>` },
  sword: { at: '0 128 96 126', art: line('M76 240L26 148', INK, 20) + line('M76 240L26 148', '#7be0d4', 12) + line('M70 226L30 154', '#d6fff9', 3) + line('M50 224L84 206', INK, 14) + line('M50 224L84 206', '#ff8a3c', 6) },
  ladder: { at: '0 142 106 176', art: `<g transform="rotate(-8 60 230)">${line('M44 150V310M76 150V310M44 170H76M44 194H76M44 218H76M44 242H76M44 266H76M44 290H76', INK, 11)}${line('M44 150V310M76 150V310M44 170H76M44 194H76M44 218H76M44 242H76M44 266H76M44 290H76', '#ffb347', 4)}</g>` },
  umbrella: { at: '-28 60 128 190', art: line('M74 240L42 100', INK, 8) + line('M74 240L42 100', '#fff4df', 3) + shape('M-16 128Q-18 74 32 72Q80 74 98 106Q86 100 78 112Q64 98 52 116Q34 100 24 122Q6 108 -16 128Z', '#ff5a9d') + line('M34 74Q18 92 24 120M34 74Q50 90 52 114', '#ffc1da', 4) + oval(31, 70, 4, GOLD, 4, 3) },
  mic: { at: '14 168 84 84', art: line('M76 242L54 206', INK, 18) + line('M76 242L54 206', '#5a3cc0', 10) + oval(46, 192, 17, '#d5dbe8') + line('M34 188L56 198M38 180L60 190M40 204L52 180', '#8b93ab', 3) + star(24, 178, 6, SHINE, 0) },
};

// ---- shoes: the left one, standing on y = 322. `c` is the shoe colour ----
const lace = (y, c) => line(`M98 ${y}H110`, c, 3);
export const SHOES = {
  trainers: c => shape('M86 322Q84 304 98 302H112Q116 304 116 322Z', c) + blob('M87 317H115V321H87Z', '#fff4df'),
  wellies: c => shape('M84 322Q82 306 91 303V274H117V322Z', c) + line('M93 282H115', light(c), 5) + blob('M86 317H115V321H86Z', dark(c)),
  boots: c => shape('M84 322Q82 306 92 303V284H117V322Z', c) + lace(291, '#ffd879') + lace(298, '#ffd879') + lace(305, '#ffd879') + blob('M86 316H115V321H86Z', INK),
  slippers: () => shape('M92 306Q82 286 90 284Q98 286 98 304ZM104 304Q104 284 112 286Q116 292 110 306Z', '#fff') + shape('M82 322Q80 302 100 301Q118 302 118 322Z', '#fff') + dot(93, 312, 2.4, INK) + dot(107, 312, 2.4, INK) + dot(100, 316, 3, '#ff86b8', 2.2),
  skates: c => shape('M85 314Q83 300 92 298V282H117V314Z', '#fff') + lace(290, c) + lace(297, c) + line('M84 314H118', INK, 7) + line('M86 314H116', c, 3) + oval(92, 321, 5.5, c, 5.5, 3) + oval(110, 321, 5.5, c, 5.5, 3),
  winged: () => shape('M88 304Q66 300 64 284Q76 288 80 284Q86 288 94 296Z', '#fff') + shape('M86 322Q84 304 98 302H112Q116 304 116 322Z', GOLD) + blob('M87 317H115V321H87Z', '#fff') + star(101, 310, 5, SHINE, 0),
  socks: c => shape('M88 304V262H116V304Z', '#fff') + [268, 280, 292].map(y => blob(`M90 ${y}H114V${y + 6}H90Z`, c)).join('') + shape('M86 322Q84 304 98 302H112Q116 304 116 322Z', c) + blob('M87 317H115V321H87Z', '#fff4df'),
  flippers: c => shape('M96 300H116L116 314Q112 326 84 326Q66 328 60 318Q78 314 96 300Z', c) + line('M102 308Q92 318 74 320M108 312Q100 320 90 322', dark(c), 3),
  piggy: () => shape('M86 308L82 294L95 302ZM114 308L117 294L105 302Z', '#ff8db8') + shape('M82 322Q80 302 100 301Q118 302 118 322Z', PINK) + dot(92, 310, 2.4, INK) + dot(109, 310, 2.4, INK) + oval(100, 316, 7, '#ffc9dd', 4.500, 2.5) + dot(98, 316, 1.2, INK) + dot(102, 316, 1.2, INK),
  western: c => shape('M80 322Q82 306 93 302L90 270Q104 278 118 270L117 322H104L102 317L98 322Z', c) + line('M98 282Q104 292 110 282M100 294H110', GOLD, 3),
  rocket: () => shape('M90 322L94 336L100 326L106 338L112 322Z', '#ff8a3c') + blob('M97 322L101 330L106 322Z', '#ffe27a') + shape('M84 320Q82 304 92 300V280H117V320Z', '#d5dbe8') + shape('M84 306L72 322L86 320Z', '#e8455c') + line('M93 288H115', '#e8455c', 6) + dot(104, 304, 4.500, '#4fb8f0'),
};
