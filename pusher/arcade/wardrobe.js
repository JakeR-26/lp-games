// Everything the character can wear, and the saved look. Ids are saved on phones, so never rename one.
// Prices: PIGGIES gives about 380 tickets for every 100 coins, before ticket bundles, so 40 is a minute's play and 1000 an evening's goal.
// Anything with a `tickets` price stays locked until it is bought; everything else is there from the start.
import { load, update } from '../../shared/store.js';

const KEY = 'arcade';
const o = (id, name, colour) => ({ id, name, colour });
const won = (id, name, tickets) => ({ id, name, tickets });
const CLOTH = [o('red', 'Red', '#dd3f4f'), o('orange', 'Orange', '#f08a3c'), o('yellow', 'Yellow', '#f6c744'), o('green', 'Green', '#3f9e63'),
  o('teal', 'Teal', '#249aa3'), o('blue', 'Blue', '#4379d8'), o('purple', 'Purple', '#8a5cc9'), o('pink', 'Pink', '#f07fae'), o('cream', 'Cream', '#f7ead2'), o('black', 'Black', '#413c4c')];

export const SLOTS = {
  skin: [o('porcelain', 'Porcelain', '#ffe3d1'), o('peach', 'Peach', '#fbcba7'), o('honey', 'Honey', '#eeb27f'), o('tan', 'Tan', '#d5935f'),
    o('bronze', 'Bronze', '#b4733f'), o('brown', 'Brown', '#8d5430'), o('deep', 'Deep brown', '#673a24'), o('ebony', 'Ebony', '#4a2a1e')],
  hair: [o('short', 'Short'), o('buzz', 'Buzz cut'), o('spiky', 'Spiky'), o('curly', 'Curly'), o('afro', 'Afro'), o('bob', 'Bob'), o('long', 'Long'),
    o('ponytail', 'Ponytail'), o('bunches', 'Bunches'), o('bun', 'Bun'), o('locs', 'Locs'), o('scarf', 'Headscarf'), o('none', 'None'),
    won('quiff', 'Quiff', 90), won('plaits', 'Plaits', 150), won('spacebuns', 'Space buns', 220), won('waves', 'Mermaid waves', 300), won('mohawk', 'Mohawk', 400)],
  hairColour: [o('black', 'Black', '#3a3038'), o('brown', 'Dark brown', '#6b412c'), o('chestnut', 'Chestnut', '#9c5a32'), o('ginger', 'Ginger', '#dc7434'), o('blonde', 'Blonde', '#f1c65d'),
    o('grey', 'Grey', '#c3c0c8'), o('pink', 'Pink', '#f07fae'), o('purple', 'Purple', '#8a5cc9'), o('blue', 'Blue', '#4379d8'), o('teal', 'Teal', '#249aa3')],
  eyes: [o('round', 'Round'), o('lashes', 'Lashes'), o('happy', 'Happy'), o('wink', 'Winking'), o('sleepy', 'Sleepy')],
  mouth: [o('smile', 'Smile'), o('grin', 'Grin'), o('cheeky', 'Cheeky'), o('smirk', 'Smirk'), o('ooh', 'Surprised')],
  extra: [o('none', 'None'), o('blush', 'Rosy cheeks'), o('freckles', 'Freckles'), o('moustache', 'Moustache'), o('beard', 'Beard'),
    won('plaster', 'Plaster', 20), won('hearts', 'Heart cheeks', 35), won('stars', 'Star cheeks', 50), won('whiskers', 'Cat face', 70), won('nose', 'Clown nose', 120)],
  glasses: [o('none', 'None'), o('round', 'Round'), o('square', 'Square'), won('shades', 'Sunglasses', 40), won('hearts', 'Heart glasses', 90), won('stars', 'Star glasses', 160), won('eyepatch', 'Eye patch', 200), won('monocle', 'Monocle', 350)],
  top: [o('tee', 'T-shirt'), o('stripes', 'Stripy'), won('shirt', 'Shirt', 50), won('hoodie', 'Hoodie', 80), won('heart', 'Heart T-shirt', 100), won('coin', '2p T-shirt', 120),
    won('football', 'Football shirt', 200), won('flowers', 'Holiday shirt', 280), won('pig', 'Piggy jumper', 380), won('varsity', 'Team jacket', 500), won('suit', 'Smart suit', 900), won('gold', 'Solid gold top', 2500)],
  topColour: CLOTH,
  bottoms: [o('trousers', 'Trousers'), o('shorts', 'Shorts'), o('skirt', 'Skirt'), won('joggers', 'Joggers', 90), won('dungarees', 'Dungarees', 100),
    won('ripped', 'Ripped jeans', 140), won('pinafore', 'Pinafore dress', 240), won('tutu', 'Tutu', 320), won('kilt', 'Kilt', 420), won('goldies', 'Solid gold trousers', 1800)],
  bottomsColour: CLOTH,
  shoes: [o('trainers', 'Trainers'), won('wellies', 'Wellies', 60), won('boots', 'Boots', 130), won('slippers', 'Bunny slippers', 250), won('skates', 'Roller skates', 700), won('winged', 'Winged gold trainers', 2200)],
  shoeColour: CLOTH,
  hat: [o('none', 'None'), won('bow', 'Bow', 40), won('party', 'Party hat', 60), won('beanie', 'Bobble hat', 80), won('cap', 'Cap', 120), won('bucket', 'Sun hat', 150), won('flowers', 'Flower crown', 180),
    won('cat', 'Cat ears', 220), won('headphones', 'Headphones', 260), won('propeller', 'Propeller cap', 320), won('cowboy', 'Cowboy hat', 450), won('pirate', 'Pirate hat', 600), won('piggy', 'Piggy hat', 750),
    won('tophat', 'Top hat', 900), won('wizard', 'Wizard hat', 1100), won('unicorn', 'Unicorn horn', 1300), won('halo', 'Halo', 1600), won('crown', 'Crown', 3000)],
  neck: [o('none', 'None'), won('bowtie', 'Bow tie', 45), won('bandana', 'Bandana', 70), won('scarf', 'Scarf', 110), won('pearls', 'Pearls', 240), won('medal', 'Medal', 500), won('chain', '2p gold chain', 1500)],
  // These three are also prizes in the ticket shop.
  hold: [o('none', 'None'), won('lolly', 'Lollipop', 30), won('balloon', 'Balloon', 75), won('icecream', 'Ice cream', 90), won('floss', 'Candyfloss', 140), won('wand', 'Magic wand', 260), won('pennies', 'Bucket of 2ps', 350), won('teddy', 'Teddy', 480), won('trophy', 'Gold trophy', 2000)],
  back: [o('none', 'None'), won('backpack', 'Backpack', 200), won('cape', 'Hero cape', 550), won('butterfly', 'Butterfly wings', 1200), won('angel', 'Angel wings', 1800), won('jetpack', 'Jetpack', 2800)],
  pal: [o('none', 'None'), won('duck', 'Duck', 120), won('tortoise', 'Tortoise', 220), won('cat', 'Cat', 400), won('dog', 'Dog', 400), won('piglet', 'Piglet', 650), won('robot', 'Robot', 1500), won('dragon', 'Baby dragon', 2400), won('goldpig', 'Golden pig', 4000)],
};
/** Ticket shop prizes that go on the shelf and are not worn. Bought with unlock('prize', id). */
export const SHELF = [won('gobstopper', 'Gobstopper', 10), won('pencil', 'Pencil', 15), won('ball', 'Bouncy ball', 20), won('marbles', 'Marbles', 25), won('yoyo', 'Yo-yo', 45), won('top', 'Spinning top', 55), won('whoopee', 'Whoopee cushion', 65), won('cards', 'Playing cards', 85),
  won('spring', 'Rainbow spring', 100), won('kaleidoscope', 'Kaleidoscope', 160), won('splasher', 'Water squirter', 190), won('snowglobe', 'Snow globe', 300), won('lava', 'Lava lamp', 420), won('radio', 'Radio', 620),
  won('disco', 'Disco ball', 850), won('guitar', 'Guitar', 1000), won('jukebox', 'Jukebox', 2000), won('cabinet', 'Your own arcade machine', 2800), won('penny', 'Giant 2p', 3500), won('neon', 'Neon pig sign', 5000)];
const listOf = slot => slot === 'prize' ? SHELF : SLOTS[slot];
/** The creator's tabs. `box` is the part of the character its pictures show, and `without` what they leave off to be clearer. */
export const TABS = [
  { id: 'skin', name: 'Skin', groups: [{ slot: 'skin', name: 'Skin tone' }] },
  { id: 'hair', name: 'Hair', groups: [{ slot: 'hairColour', name: 'Colour' }, { slot: 'hair', name: 'Style', box: 'head' }] },
  { id: 'face', name: 'Face', groups: [{ slot: 'eyes', name: 'Eyes', box: 'face' }, { slot: 'glasses', name: 'Glasses', box: 'face' }, { slot: 'mouth', name: 'Mouth', box: 'face' }, { slot: 'extra', name: 'Extras', box: 'face' }] },
  { id: 'top', name: 'Top', groups: [{ slot: 'topColour', name: 'Colour' }, { slot: 'top', name: 'Style', box: 'body' }] },
  { id: 'bottoms', name: 'Bottoms', groups: [{ slot: 'bottomsColour', name: 'Colour' }, { slot: 'bottoms', name: 'Style', box: 'legs' }] },
  { id: 'hats', name: 'Hats', groups: [{ slot: 'hat', name: 'Hats', box: 'hat', without: ['hold', 'back'] }] },
  { id: 'shoes', name: 'Shoes', groups: [{ slot: 'shoeColour', name: 'Colour' }, { slot: 'shoes', name: 'Style', box: 'feet' }] },
  { id: 'extras', name: 'Extras', groups: [{ slot: 'neck', name: 'Round your neck', box: 'chest' }, { slot: 'hold', name: 'In your hand', box: 'side', without: ['back', 'pal'] }, { slot: 'back', name: 'On your back', box: 'side', without: ['hold', 'pal'] }] },
  { id: 'pals', name: 'Pals', groups: [{ slot: 'pal', name: 'By your side', box: 'side', without: ['hold', 'back'] }] },
];
const FIRST = { skin: 'peach', hair: 'short', hairColour: 'chestnut', eyes: 'round', mouth: 'smile', extra: 'blush', glasses: 'none', top: 'stripes', topColour: 'teal', bottoms: 'trousers', bottomsColour: 'blue',
  shoes: 'trainers', shoeColour: 'red', hat: 'none', neck: 'none', hold: 'none', back: 'none', pal: 'none' };

export const colourOf = (slot, id) => SLOTS[slot].find(x => x.id === id).colour;
export const tickets = () => Math.max(0, Math.floor(load(KEY, null)?.tickets) || 0);
/** For the games: add what was just won. */
export const addTickets = n => update(KEY, {}, all => ({ ...all, tickets: tickets() + n }));
export function isOpen(slot, id) {
  const item = listOf(slot).find(x => x.id === id), owned = load(KEY, null)?.owned;
  return !!item && (!item.tickets || (Array.isArray(owned) && owned.includes(`${slot}:${id}`)));
}
/** Pays for an item. Says whether it is now open; takes nothing if it already was or there are too few tickets. */
export function unlock(slot, id) {
  if (isOpen(slot, id)) return true;
  const price = listOf(slot).find(x => x.id === id)?.tickets;
  if (!price || tickets() < price) return false;
  update(KEY, {}, all => ({ ...all, tickets: tickets() - price, owned: [...(Array.isArray(all.owned) ? all.owned : []), `${slot}:${id}`] }));
  return true;
}
/** The saved look, with anything missing, unknown or still locked put right. */
export function getLook() {
  const old = load(KEY, null)?.look ?? {};
  return Object.fromEntries(Object.keys(SLOTS).map(s => [s, isOpen(s, old[s]) ? old[s] : FIRST[s]]));
}
export const saveLook = look => update(KEY, {}, all => ({ ...all, look }));

const pick = list => list[Math.random() * list.length | 0].id;
export function randomLook() {
  const look = Object.fromEntries(Object.keys(SLOTS).map(s => [s, pick(SLOTS[s].filter(x => isOpen(s, x.id)))]));
  look.pal = getLook().pal;          // a pal stays by your side
  if (Math.random() < .5) look.glasses = 'none';
  for (const s of ['extra', 'hat', 'neck', 'hold', 'back']) if (Math.random() < .5) look[s] = 'none';
  while (look.bottomsColour === look.topColour) look.bottomsColour = pick(CLOTH);
  return look;
}
