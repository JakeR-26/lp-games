// Things worn on top of the clothes or carried, drawn where they sit on the character (see BOX.all in person.js).
// `at` is the part of that space an item fills, for showing it on its own in the shop.
import { INK, blob, both, dark, dot, light, limb, line, oval, shape, star } from './ink.js';

const GOLD = '#ffc93a', PINK = '#ff9fc4', SHINE = '#fff6cf';
const coin = (x, y, r) => oval(x, y, r, '#d98841', r, 3) + `<circle cx="${x}" cy="${y}" r="${r * .68}" fill="none" stroke="#f6bd7c" stroke-width="2"/>`;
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
};

// ---- at the character's side, standing on y = 324 and looking towards them ----
const eye = (x, y, r = 3) => dot(x, y, r, INK) + dot(x + r * .35, y - r * .35, r * .35, '#fff');
const feet = (xs, c) => xs.map(x => limb(`M${x} 310V320`, c, 6)).join('');
const ear = (d, c) => shape(d, c);
const pig = (c, snout) => line('M12 300Q0 296 4 288Q10 284 10 292', INK, 4) + feet([20, 30, 44, 54], c) + oval(36, 302, 26, c, 17) + ear('M44 284L42 268L56 276ZM66 284L70 268L58 275Z', dark(c)) + oval(56, 290, 17, c, 15) + oval(62, 294, 8, snout, 6, 3) + dot(59.500, 294, 1.5, INK) + dot(64.500, 294, 1.5, INK) + eye(50, 287) + eye(65, 285);
export const PALS = {
  none: {},
  duck: { at: '0 256 84 76', art: oval(34, 306, 24, '#ffd23f', 16) + shape('M60 286L76 291L60 298Z', '#ff8a3c') + oval(52, 286, 15, '#ffd23f', 14) + eye(56, 282) + line('M20 304Q30 314 40 304', '#e09a1a', 4) },
  tortoise: { at: '0 256 88 76', art: feet([18, 52], '#8fbf5a') + oval(70, 300, 11, '#8fbf5a', 10) + eye(73, 297, 2.5) + shape('M8 312Q10 278 36 278Q62 278 64 312Z', '#4d8f4a') + line('M24 310L28 292H44L48 310M28 292L22 284M44 292L50 284', '#2f6636', 3.5) },
  cat: { at: '-4 250 88 82', art: line('M14 316Q-8 306 6 284', INK, 13) + line('M14 316Q-8 306 6 284', '#f09a3e', 5) + shape('M14 323Q12 292 34 290Q56 292 54 323Z', '#f09a3e') + ear('M26 272L24 252L40 262ZM56 272L60 252L44 262Z', '#f09a3e') + oval(42, 276, 19, '#f09a3e', 16) + eye(36, 274) + eye(50, 274) + shape('M41 280H47L44 284Z', '#ff86b8') + line('M22 278L12 276M22 283L12 285', INK, 2.5) + line('M38 262V268M46 262V268', '#b9621c', 3) },
  dog: { at: '-2 250 88 82', art: line('M10 310Q-2 300 4 290', INK, 12) + line('M10 310Q-2 300 4 290', '#fff4df', 5) + shape('M12 323Q10 292 34 290Q58 292 56 323Z', '#fff4df') + oval(44, 276, 20, '#fff4df', 17) + shape('M28 264Q14 262 16 282Q20 294 28 284ZM60 264Q74 262 72 282Q68 294 60 284Z', '#9c5a32') + dot(53, 272, 7.5, '#9c5a32') + eye(37, 273) + eye(53, 273) + dot(46, 281, 4.500, INK, 3.5) + shape('M43 287H50Q50 295 46.500 295Q43 295 43 287Z', '#ff7a92') },
  piglet: { at: '-4 254 86 78', art: pig(PINK, '#ffc9dd') },
  robot: { at: '-2 236 84 96', art: line('M40 262V248', INK, 5) + oval(40, 245, 5, '#ff5a7d', 5, 3) + feet([28, 52], '#8b93ab') + shape('M20 290H60V314H20Z', '#aab4cc') + line('M20 298L8 306M60 298L72 292', INK, 7) + shape('M16 262H64V290H16Z', '#d5dbe8') + shape('M22 268H58V284H22Z', '#22304f') + dot(32, 276, 4, '#7be0d4') + dot(48, 276, 4, '#7be0d4') + dot(32, 302, 3.5, '#ff5a7d') + dot(42, 302, 3.500, GOLD) },
  dragon: { at: '-14 232 100 100', art: line('M16 314Q-8 312 -4 290', INK, 13) + line('M16 314Q-8 312 -4 290', '#58b868', 5) + shape('M-4 292L-12 282L4 282Z', '#ff8a3c') + shape('M22 296Q0 288 -4 262Q12 268 18 262Q24 272 32 276Z', '#ff8a3c') + shape('M14 323Q12 290 36 288Q60 290 58 323Z', '#58b868') + blob('M28 321Q28 298 40 298Q52 300 52 321Z', '#d9f0a8') + shape('M34 258L30 240L44 252ZM54 256L62 240L64 258Z', '#fff4df') + oval(48, 270, 21, '#58b868', 17) + oval(58, 277, 11, '#7fd08a', 8, 3) + dot(56, 275, 1.6, INK) + dot(62, 275, 1.6, INK) + eye(42, 265, 3.500) + eye(57, 263, 3.500) },
  goldpig: { at: '-6 244 92 88', art: pig(GOLD, '#ffe9a8') + star(12, 266, 8, SHINE, 0) + star(76, 262, 5, SHINE, 0) + line('M22 296Q28 290 36 291', SHINE, 4) },
};
