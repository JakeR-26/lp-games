// Line colours, in the order levels use them. Chosen by search for the widest gaps on the dark navy board, both in
// normal vision and with red-green colour blindness, so the odd brightness steps are deliberate.
// tests/flow-palette.test.js holds the distances: re-run it after changing any of these.
export const COLOURS = [
  ['#ff2100', 'Red'], ['#fffc00', 'Yellow'], ['#065fff', 'Blue'], ['#009e62', 'Green'],
  ['#e5a608', 'Orange'], ['#00e1ff', 'Cyan'], ['#e670d3', 'Pink'], ['#ffffff', 'White'],
  ['#874ace', 'Violet'], ['#90e800', 'Lime'], ['#d2009d', 'Fuchsia'], ['#96ffc2', 'Mint'],
  ['#969cff', 'Iris'], ['#fbb5c9', 'Salmon'], ['#18729a', 'Teal'], ['#947900', 'Khaki'],
  ['#98ab9e', 'Ash'], ['#9f5366', 'Damson'],
].map(([hex, name]) => ({ hex, name, letter: name[0] }));
