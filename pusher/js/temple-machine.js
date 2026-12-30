// The Temple of Tickets machine. It has the same slots, channels, pile and drop tray as Snakes and Ladders, so the coins behave the same: only the backboard is its own.
import { SNAKES } from './snakes-machine.js';

export const TEMPLE = { ...SNAKES, dice: [3.8, 9.1], board: [9.2, 24] };
