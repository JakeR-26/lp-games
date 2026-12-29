// Everything the character can wear, and the saved look. Ids are saved on phones, so never rename one.
// Prices were set by playing the machines with tools/arcade/: at an easy pace each machine gives about 215 tickets a minute, so the first prize
// takes under a minute, ten minutes wins about 16 things, the dearest take over an hour and everything together about 17 hours.
// Something with `needs` is not sold: it opens once everything it names is owned.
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
    won('quiff', 'Quiff', 270), won('curtains', 'Curtains', 320), won('plaits', 'Plaits', 460), won('sidepony', 'Side ponytail', 560), won('spacebuns', 'Space buns', 690),
    won('mullet', 'Mullet', 820), won('waves', 'Mermaid waves', 950), won('mohawk', 'Mohawk', 1300), won('beehive', 'Beehive', 1700), won('flames', 'Flame hair', 3800)],
  hairColour: [o('black', 'Black', '#3a3038'), o('brown', 'Dark brown', '#6b412c'), o('chestnut', 'Chestnut', '#9c5a32'), o('ginger', 'Ginger', '#dc7434'), o('blonde', 'Blonde', '#f1c65d'),
    o('grey', 'Grey', '#c3c0c8'), o('pink', 'Pink', '#f07fae'), o('purple', 'Purple', '#8a5cc9'), o('blue', 'Blue', '#4379d8'), o('teal', 'Teal', '#249aa3')],
  eyes: [o('round', 'Round'), o('lashes', 'Lashes'), o('happy', 'Happy'), o('wink', 'Winking'), o('sleepy', 'Sleepy'),
    won('dizzy', 'Dizzy', 240), won('stars', 'Starry eyes', 420), won('hearts', 'Heart eyes', 520)],
  mouth: [o('smile', 'Smile'), o('grin', 'Grin'), o('cheeky', 'Cheeky'), o('smirk', 'Smirk'), o('ooh', 'Surprised'),
    won('fangs', 'Fangs', 230), won('gum', 'Bubblegum', 340), won('goldtooth', 'Gold tooth', 1250)],
  extra: [o('none', 'None'), o('blush', 'Rosy cheeks'), o('freckles', 'Freckles'), o('moustache', 'Moustache'), o('beard', 'Beard'),
    won('plaster', 'Plaster', 55), won('hearts', 'Heart cheeks', 100), won('stars', 'Star cheeks', 140), won('paint', 'Team paint', 170), won('whiskers', 'Cat face', 210),
    won('rainbow', 'Rainbow cheeks', 290), won('nose', 'Clown nose', 360), won('serpent', 'Snake face paint', 640)],
  glasses: [o('none', 'None'), o('round', 'Round'), o('square', 'Square'),
    won('shades', 'Sunglasses', 110), won('threed', '3D glasses', 180), won('hearts', 'Heart glasses', 270), won('stars', 'Star glasses', 490),
    won('eyepatch', 'Eye patch', 620), won('cateye', 'Cat-eye glasses', 760), won('monocle', 'Monocle', 1100), won('goggles', 'Ski goggles', 1500)],
  top: [o('tee', 'T-shirt'), o('stripes', 'Stripy'),
    won('shirt', 'Shirt', 140), won('hoodie', 'Hoodie', 240), won('heart', 'Heart T-shirt', 300), won('coin', '2p T-shirt', 360), won('dice', 'Dice T-shirt', 440),
    won('football', 'Football shirt', 620), won('flowers', 'Holiday shirt', 880), won('raincoat', 'Raincoat', 1050), won('pig', 'Piggy jumper', 1200),
    won('serpent', 'Snake jumper', 1350), won('varsity', 'Team jacket', 1650), won('rainbow', 'Rainbow jumper', 2100), won('suit', 'Smart suit', 3000),
    won('hero', 'Superhero top', 3900), won('space', 'Space suit', 6500), won('gold', 'Solid gold top', 9000)],
  topColour: CLOTH,
  bottoms: [o('trousers', 'Trousers'), o('shorts', 'Shorts'), o('skirt', 'Skirt'),
    won('joggers', 'Joggers', 270), won('dungarees', 'Dungarees', 300), won('spotty', 'Spotty leggings', 360), won('ripped', 'Ripped jeans', 430), won('flares', 'Flares', 620),
    won('pinafore', 'Pinafore dress', 750), won('tutu', 'Tutu', 1000), won('kilt', 'Kilt', 1350), won('scaly', 'Snakeskin trousers', 1800),
    won('mermaid', 'Mermaid tail', 5200), won('goldies', 'Solid gold trousers', 6000)],
  bottomsColour: CLOTH,
  shoes: [o('trainers', 'Trainers'),
    won('wellies', 'Wellies', 180), won('socks', 'Stripy socks', 290), won('boots', 'Boots', 400), won('slippers', 'Bunny slippers', 790), won('flippers', 'Flippers', 1150),
    won('piggy', 'Piggy slippers', 1400), won('western', 'Cowboy boots', 1700), won('skates', 'Roller skates', 2300), won('rocket', 'Rocket boots', 4800),
    won('winged', 'Winged gold trainers', 7500)],
  shoeColour: CLOTH,
  hat: [o('none', 'None'),
    won('bow', 'Bow', 110), won('party', 'Party hat', 180), won('beanie', 'Bobble hat', 240), won('cap', 'Cap', 360), won('bucket', 'Sun hat', 460),
    won('santa', 'Santa hat', 500), won('flowers', 'Flower crown', 560), won('strawberry', 'Strawberry hat', 620), won('cat', 'Cat ears', 690),
    won('headphones', 'Headphones', 820), won('chef', 'Chef hat', 900), won('propeller', 'Propeller cap', 1000), won('frog', 'Frog hat', 1200),
    won('sundae', 'Ice cream hat', 1350), won('cowboy', 'Cowboy hat', 1450), won('serpent', 'Snake hat', 1700), won('pirate', 'Pirate hat', 1950),
    won('viking', 'Viking helmet', 2200), won('piggy', 'Piggy hat', 2500), won('dino', 'Dinosaur hood', 2700), won('tophat', 'Top hat', 3000),
    won('wizard', 'Wizard hat', 3700), won('unicorn', 'Unicorn horn', 4450), won('halo', 'Halo', 5500), won('ufo', 'Flying saucer', 7500), won('crown', 'Crown', 10500)],
  neck: [o('none', 'None'),
    won('bowtie', 'Bow tie', 130), won('tie', 'Tie', 170), won('bandana', 'Bandana', 210), won('scarf', 'Scarf', 330), won('lei', 'Flower garland', 540),
    won('pearls', 'Pearls', 750), won('dice', 'Dice necklace', 980), won('medal', 'Medal', 1650), won('serpent', 'Snake scarf', 2400), won('chain', '2p gold chain', 5000)],
  // These three are also prizes in the ticket shop.
  hold: [o('none', 'None'),
    won('lolly', 'Lollipop', 85), won('balloon', 'Balloon', 220), won('icecream', 'Ice cream', 270), won('flowers', 'Bunch of flowers', 380), won('floss', 'Candyfloss', 430),
    won('die', 'Big dice', 640), won('sword', 'Foam sword', 700), won('wand', 'Magic wand', 820), won('ladder', 'Little ladder', 900), won('pennies', 'Bucket of 2ps', 1100),
    won('umbrella', 'Umbrella', 1250), won('teddy', 'Teddy', 1550), won('mic', 'Microphone', 1950), won('trophy', 'Gold trophy', 7000)],
  back: [o('none', 'None'),
    won('backpack', 'Backpack', 620), won('shell', 'Tortoise shell', 1200), won('cape', 'Hero cape', 1800), won('butterfly', 'Butterfly wings', 4100),
    won('batwings', 'Dragon wings', 5000), won('angel', 'Angel wings', 6000), won('rainbow', 'Rainbow cape', 7500), won('jetpack', 'Jetpack', 10000)],
  pal: [o('none', 'None'),
    won('duck', 'Duck', 360), won('hedgehog', 'Hedgehog', 560), won('tortoise', 'Tortoise', 690), won('snake', 'Snake', 960), won('bunny', 'Bunny', 1000),
    won('cat', 'Cat', 1300), won('dog', 'Dog', 1300), won('penguin', 'Penguin', 1750), won('piglet', 'Piglet', 2150), won('fox', 'Fox', 2600), won('lp', 'LP', 2800), won('bp', 'BP', 4600), { id: 'bplp', name: 'BP and LP together', needs: ['bp', 'lp'] }, won('robot', 'Robot', 5000),
    won('dino', 'Dinosaur', 6000), won('unicorn', 'Unicorn', 7200), won('dragon', 'Baby dragon', 8500), won('goldpig', 'Golden pig', 14500),
    won('goldsnake', 'Golden snake', 16000)],
};
/** Ticket shop prizes that go on the shelf and are not worn. Bought with unlock('prize', id). */
export const SHELF = [
    won('gobstopper', 'Gobstopper', 25), won('jelly', 'Jelly snake', 30), won('pencil', 'Pencil', 40), won('ball', 'Bouncy ball', 55), won('marbles', 'Marbles', 70),
    won('dicepair', 'Pair of dice', 90), won('magnet', 'Magnet', 110), won('yoyo', 'Yo-yo', 130), won('top', 'Spinning top', 160), won('whoopee', 'Whoopee cushion', 190),
    won('dominoes', 'Dominoes', 210), won('cards', 'Playing cards', 250), won('spring', 'Rainbow spring', 300), won('cube', 'Puzzle cube', 380),
    won('kaleidoscope', 'Kaleidoscope', 490), won('splasher', 'Water squirter', 590), won('snowglobe', 'Snow globe', 950), won('board', 'Snakes and ladders board', 1150),
    won('lava', 'Lava lamp', 1350), won('gumball', 'Bubblegum machine', 1700), won('radio', 'Radio', 2050), won('train', 'Toy train', 2400), won('disco', 'Disco ball', 2850),
    won('telescope', 'Telescope', 3000), won('guitar', 'Guitar', 3350), won('rocket', 'Moon rocket', 5500), won('jukebox', 'Jukebox', 7000),
    won('pinball', 'Pinball table', 8500), won('cabinet', 'Your own arcade machine', 10000), won('penny', 'Giant 2p', 12500), won('carousel', 'Carousel', 14000),
    won('goldladder', 'Golden ladder', 16500), won('neon', 'Neon pig sign', 18000)];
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
  if (item?.needs) return item.needs.every(x => isOpen(slot, x));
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
