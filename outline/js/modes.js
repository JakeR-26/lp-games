// The two ways to play. A mode says which country to show and what a right or wrong answer leads to.
import { nextUnsolved, recordWin, starsFor, streakCountry, streakOf, streakRight, streakWrong } from './progress.js';
import { orderOf } from './levels.js';

/** Levels: as many guesses as you like, with stars. On easy the hints are the continent, then the first letter. */
export function levelMode(level, n) {
  const id = orderOf(level.id)[n - 1];
  return {
    id, title: `${level.name} ${n}`, note: '', hint: level.hints ? 'words' : null, onlyOneGuess: false, exit: `#/${level.id}`,
    giveUp: { button: 'Show answer', title: 'Show the answer?', body: 'This level will stay unsolved, so you can try it again later.' },
    right(wrong, hints) {
      const stars = starsFor(wrong, hints);
      recordWin(level.id, id, stars);
      return { stars, ...this.end() };
    },
    wrong() { return this.end(); },
    end() {
      const next = nextUnsolved(level.id, n), more = next && next !== n;
      return {
        text: next ? '' : `That is every country on ${level.name}.`,
        buttons: [...(more ? [{ label: 'Next country', to: `#/${level.id}/${next}` }] : []), { label: 'All levels', to: `#/${level.id}` }],
      };
    },
  };
}

/** Streak: random countries, one guess each, until one is wrong. On easy the hint is the flag, and it costs nothing. */
export function streakMode(level) {
  const id = streakCountry(level.id), { run, best } = streakOf(level.id), here = `#/${level.id}/streak`;
  return {
    id, title: `Streak ${run}`, note: `Longest ${best}`, hint: level.hints ? 'flag' : null, onlyOneGuess: true, exit: '#/',
    giveUp: { button: 'Give up', title: 'Give up?', body: run ? `This ends your streak of ${run}.` : 'You will see the answer and can start again.' },
    right() {
      const now = streakRight(level.id);
      return { text: `Streak of ${now.run}`, note: `Longest ${now.best}`, title: `Streak ${now.run}`, buttons: [{ label: 'Next country', to: here }] };
    },
    wrong() {
      streakWrong(level.id);
      return {
        text: `Your streak was ${run}. Longest: ${best}.`,
        buttons: [{ label: 'New streak', to: here }, { label: 'Change options', to: '#/' }],
      };
    },
  };
}
