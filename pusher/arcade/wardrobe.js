// Everything the character can wear, and the saved look. Ids are saved on phones, so never rename one.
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
    o('ponytail', 'Ponytail'), o('bunches', 'Bunches'), o('bun', 'Bun'), o('scarf', 'Headscarf'), o('none', 'None')],
  hairColour: [o('black', 'Black', '#3a3038'), o('brown', 'Dark brown', '#6b412c'), o('chestnut', 'Chestnut', '#9c5a32'), o('ginger', 'Ginger', '#dc7434'), o('blonde', 'Blonde', '#f1c65d'),
    o('grey', 'Grey', '#c3c0c8'), o('pink', 'Pink', '#f07fae'), o('purple', 'Purple', '#8a5cc9'), o('blue', 'Blue', '#4379d8'), o('teal', 'Teal', '#249aa3')],
  eyes: [o('round', 'Round'), o('lashes', 'Lashes'), o('happy', 'Happy'), o('wink', 'Winking'), o('sleepy', 'Sleepy')],
  mouth: [o('smile', 'Smile'), o('grin', 'Grin'), o('cheeky', 'Cheeky'), o('smirk', 'Smirk'), o('ooh', 'Surprised')],
  extra: [o('none', 'None'), o('blush', 'Rosy cheeks'), o('freckles', 'Freckles'), o('moustache', 'Moustache'), o('beard', 'Beard')],
  glasses: [o('none', 'None'), o('round', 'Round'), o('square', 'Square'), won('shades', 'Sunglasses', 40)],
  top: [o('tee', 'T-shirt'), o('stripes', 'Stripy'), won('shirt', 'Shirt', 50), won('hoodie', 'Hoodie', 80), won('coin', '2p T-shirt', 120)],
  topColour: CLOTH,
  bottoms: [o('trousers', 'Trousers'), o('shorts', 'Shorts'), o('skirt', 'Skirt'), won('dungarees', 'Dungarees', 100)],
  bottomsColour: CLOTH,
};
/** The creator's tabs. `box` is the part of the character its pictures show. */
export const TABS = [
  { id: 'skin', name: 'Skin', groups: [{ slot: 'skin', name: 'Skin tone' }] },
  { id: 'hair', name: 'Hair', groups: [{ slot: 'hairColour', name: 'Colour' }, { slot: 'hair', name: 'Style', box: 'head' }] },
  { id: 'face', name: 'Face', groups: [{ slot: 'eyes', name: 'Eyes', box: 'face' }, { slot: 'mouth', name: 'Mouth', box: 'face' }, { slot: 'extra', name: 'Extras', box: 'face' }] },
  { id: 'glasses', name: 'Glasses', groups: [{ slot: 'glasses', name: 'Glasses', box: 'face' }] },
  { id: 'top', name: 'Top', groups: [{ slot: 'topColour', name: 'Colour' }, { slot: 'top', name: 'Style', box: 'body' }] },
  { id: 'bottoms', name: 'Bottoms', groups: [{ slot: 'bottomsColour', name: 'Colour' }, { slot: 'bottoms', name: 'Style', box: 'legs' }] },
];
const FIRST = { skin: 'peach', hair: 'short', hairColour: 'chestnut', eyes: 'round', mouth: 'smile', extra: 'blush', glasses: 'none', top: 'stripes', topColour: 'teal', bottoms: 'trousers', bottomsColour: 'blue' };

export const colourOf = (slot, id) => SLOTS[slot].find(x => x.id === id).colour;
export const hasLook = () => !!load(KEY, null)?.look;
export const tickets = () => Math.max(0, Math.floor(load(KEY, null)?.tickets) || 0);
/** For the games: add what was just won. */
export const addTickets = n => update(KEY, {}, all => ({ ...all, tickets: tickets() + n }));
export function isOpen(slot, id) {
  const item = SLOTS[slot].find(x => x.id === id), owned = load(KEY, null)?.owned;
  return !!item && (!item.tickets || (Array.isArray(owned) && owned.includes(`${slot}:${id}`)));
}
/** Pays for an item. Says whether it is now open; takes nothing if it already was or there are too few tickets. */
export function unlock(slot, id) {
  if (isOpen(slot, id)) return true;
  const price = SLOTS[slot].find(x => x.id === id)?.tickets;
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
  if (Math.random() < .5) look.glasses = 'none';
  if (Math.random() < .5) look.extra = 'none';
  while (look.bottomsColour === look.topColour) look.bottomsColour = pick(CLOTH);
  return look;
}
