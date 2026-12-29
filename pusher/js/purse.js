// The way from a balance of 2ps to the change machine. It is only loaded when somebody goes there.
import { toast } from '../../shared/ui.js';

let there = false;
/** have() is how many 2ps the player has, add(n) gives them more and must save them. Resolves when they come back. */
export async function visitChange(have, add) {
  if (there) return;
  there = true;
  try { await (await import('../change/change.js')).openChange(have, add); }
  catch (e) { console.error(e); toast('The change machine didn\u2019t load. Try again in a moment.'); }
  there = false;
}
