// The boards of the Snakes and Ladders machine: only what is on them. How they are played is in snakes-rules.js.
/**
 * The boards. The machine starts on the first, and each time the jackpot is won the player picks one of two others. They pay alike: check with tools/arcade/boards.js.
 * Games in progress are saved by a board's place in this list, so only add to the end.
 * jumps: where each ladder and snake takes you: up for a ladder, down for a snake. One may end where another starts, and then you go on. The rest say what is on each square, and how much of it.
 * silly: a board that need not have 5 snakes and 5 ladders. slim: how thick to draw them, 1 if it is left out.
 * plain: the two colours of the squares with nothing on them.
 */
export const LAYOUTS = [{
  name: 'Jungle', plain: ['#1c8a55', '#26a768'],
  jumps: { 8: 27, 9: 51, 39: 79, 63: 97, 70: 89, 37: 3, 60: 40, 76: 15, 95: 48, 98: 44 },
  tickets: { 2: 2, 5: 3, 7: 3, 11: 3, 14: 4, 17: 5, 20: 4, 22: 3, 23: 6, 28: 5, 30: 4, 32: 8, 33: 5, 43: 6, 45: 9, 46: 6, 49: 4, 54: 13, 55: 6, 57: 8,
    58: 5, 61: 8, 68: 10, 69: 6, 71: 8, 73: 8, 75: 13, 77: 8, 80: 6, 83: 10, 85: 20, 87: 8, 90: 8, 91: 10, 92: 13, 94: 6, 99: 30 },
  jackpot: { 10: 50, 19: 50, 36: 100, 42: 100, 64: 100, 74: 100, 82: 100, 88: 200, 96: 200 },      // not written on the square: it only says pot booster
  again: { 4: 1, 25: 1, 38: 1, 66: 1, 81: 1 },   // another roll straight away
  shower: { 6: 1, 34: 1, 72: 1, 84: 1 },         // more 2ps rain onto the pile
  double: { 16: 1, 21: 1, 52: 1, 93: 1 },        // the next tickets won on a square count twice
  bundle: { 13: 1, 47: 1, 67: 1 },               // a ticket bundle drops onto the pile, to push off
}, {
  name: 'Ocean', plain: ['#23508f', '#2f66ad'],
  jumps: { 8: 84, 16: 6, 26: 44, 33: 11, 49: 75, 60: 2, 69: 88, 80: 81, 91: 70, 98: 3 },
  tickets: { 5: 2, 7: 3, 9: 3, 12: 3, 13: 4, 14: 5, 15: 4, 17: 3, 20: 6, 21: 5, 24: 4, 28: 8, 30: 5, 32: 6, 35: 9, 40: 6,
    42: 4, 43: 13, 47: 6, 52: 8, 54: 5, 56: 8, 57: 10, 59: 6, 62: 8, 68: 8, 71: 13, 74: 8, 76: 6, 79: 10, 85: 20, 87: 8, 89: 8, 92: 10, 93: 13, 95: 6, 99: 30 },
  jackpot: { 4: 50, 10: 50, 31: 100, 34: 100, 37: 100, 41: 100, 64: 100, 72: 200, 97: 200 },
  again: { 22: 1, 29: 1, 66: 1, 82: 1, 94: 1 },
  shower: { 25: 1, 51: 1, 67: 1, 77: 1 },
  double: { 39: 1, 50: 1, 61: 1, 86: 1 },
  bundle: { 19: 1, 48: 1, 73: 1 },
}, {
  name: 'Twilight', plain: ['#6b3585', '#8247a0'],
  jumps: { 3: 42, 8: 28, 26: 7, 40: 81, 44: 77, 55: 86, 56: 25, 73: 34, 92: 32, 98: 58 },
  tickets: { 4: 2, 12: 3, 15: 3, 17: 3, 19: 4, 21: 5, 24: 4, 27: 3, 29: 6, 30: 5, 33: 4, 37: 8, 38: 5, 45: 6, 48: 9, 50: 6,
    51: 4, 53: 13, 59: 6, 62: 8, 64: 5, 65: 8, 67: 10, 68: 6, 69: 8, 70: 8, 76: 13, 78: 8, 79: 6, 82: 10, 84: 20, 85: 8, 88: 8, 90: 10, 93: 13, 95: 6, 99: 30 },
  jackpot: { 5: 50, 9: 50, 20: 100, 31: 100, 46: 100, 61: 100, 71: 100, 74: 200, 97: 200 },
  again: { 2: 1, 11: 1, 14: 1, 72: 1, 96: 1 },
  shower: { 6: 1, 23: 1, 35: 1, 75: 1 },
  double: { 10: 1, 16: 1, 22: 1, 87: 1 },
  bundle: { 54: 1, 60: 1, 94: 1 },
}, {
  name: 'Desert', plain: ['#8f4326', '#ab5a34'],
  jumps: { 7: 14, 13: 88, 21: 60, 22: 3, 47: 75, 51: 9, 62: 82, 63: 38, 92: 52, 98: 35 },
  tickets: { 6: 2, 15: 3, 16: 3, 18: 3, 19: 4, 20: 5, 24: 4, 25: 3, 26: 6, 29: 5, 30: 4, 36: 8, 39: 5, 40: 6, 42: 9, 44: 6,
    45: 4, 46: 13, 49: 6, 53: 8, 56: 5, 57: 8, 59: 10, 61: 6, 64: 8, 65: 8, 66: 13, 70: 8, 71: 6, 73: 10, 74: 20, 76: 8, 83: 8, 85: 10, 86: 13, 93: 6, 99: 30 },
  jackpot: { 2: 50, 5: 50, 10: 100, 27: 100, 31: 100, 37: 100, 72: 100, 80: 200, 97: 200 },
  again: { 8: 1, 17: 1, 32: 1, 79: 1, 96: 1 },
  shower: { 11: 1, 23: 1, 34: 1, 87: 1 },
  double: { 4: 1, 55: 1, 81: 1, 84: 1 },
  bundle: { 67: 1, 78: 1, 95: 1 },
}, {
  name: 'Snake Pit', silly: true, slim: .74, plain: ['#6b2338', '#823048'],
  jumps: { 6: 36, 8: 12, 10: 52, 13: 29, 18: 2, 24: 4, 26: 13, 28: 55, 29: 53, 31: 51, 36: 24, 41: 20, 58: 18, 64: 58, 65: 26, 71: 69, 73: 87, 75: 67, 77: 97, 78: 62, 86: 94, 88: 92, 89: 91, 91: 71, 98: 80 },
  again: { 4: 1, 44: 1, 83: 1 },
  tickets: { 2: 3, 7: 4, 9: 4, 22: 4, 30: 11, 33: 6, 42: 9, 45: 10, 53: 9, 57: 14, 63: 18, 68: 17, 69: 10, 76: 18, 79: 19, 81: 15, 85: 19, 99: 30 },
  jackpot: { 16: 50, 19: 100, 60: 200, 93: 200, 96: 200 },
  bundle: { 37: 1, 66: 1, 70: 1 },
  shower: { 39: 1, 46: 1, 61: 1, 74: 1 },
  double: { 59: 1, 95: 1 },
}];
