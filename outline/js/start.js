// The start page: map or globe, how hard, and which way to play. The picture shows what the choices look like.
import { h, settingsDialog } from '../../shared/ui.js';
import { DIFFICULTIES, difficulty, orderOf } from './levels.js';
import { choices, choose, nextUnsolved, solvedIn, streakOf } from './progress.js';
import { createFlat } from './flat.js';
import { createGlobe } from './globe.js';
import { BACK, SLIDERS } from './icons.js';

const SAMPLE = 'IT';
const VIEWS = [{ id: 'map', name: 'Map' }, { id: 'globe', name: 'Globe' }];
const MODES = [{ id: 'levels', name: 'Levels' }, { id: 'streak', name: 'Streak' }];

export function showStart(root, { world, go }) {
  let now = choices(), view = null, width = 0, height = 0;
  if (!difficulty(now.difficulty)) now.difficulty = 'easy';

  const about = h('p', { class: 'ol-about' }), modeAbout = h('p', { class: 'ol-about' });
  const group = (key, label, options, extra) => h('fieldset', {}, h('legend', {}, label),
    h('div', { class: 'ol-pick' }, options.map(o => h('label', {},
      h('input', { type: 'radio', name: `ol-${key}`, value: o.id, checked: now[key] === o.id, onchange: () => pick(key, o.id) }), h('span', {}, o.name)))), extra);
  const main = h('button', { class: 'lp-btn primary ol-play', type: 'button' });
  const other = h('button', { class: 'lp-btn', type: 'button', onclick: () => go(`#/${now.difficulty}`) }, 'All levels');
  main.addEventListener('click', () => go(main.dataset.to));
  const picture = h('div', { class: 'ol-sample', 'aria-hidden': 'true' });
  const page = h('section', { class: 'ol-start' },
    h('header', {}, h('a', { class: 'lp-icon-btn', href: '../', 'aria-label': 'All games', html: BACK }), h('h1', {}, 'Name the Country'),
      h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Settings', html: SLIDERS, onclick: () => settingsDialog(['sound', 'haptics']) })),
    picture,
    h('div', { class: 'ol-options' },
      group('view', 'View', VIEWS), group('difficulty', 'Difficulty', DIFFICULTIES, about), group('mode', 'Game', MODES, modeAbout),
      h('div', { class: 'ol-go' }, main, other)));
  root.append(page);

  const look = () => difficulty(now.difficulty);
  function paint() {
    view?.destroy();
    view = (now.view === 'globe' ? createGlobe : createFlat)(picture, { world, id: SAMPLE, look: look(), top: 0 });
    if (width) view.resize(width, height);
  }
  function words() {
    const id = now.difficulty, streak = now.mode === 'streak';
    about.textContent = look().about;
    if (streak) {
      const { run, best } = streakOf(id);
      modeAbout.textContent = best ? `Longest streak on ${look().name}: ${best}` : 'Random countries until you get one wrong';
      main.textContent = run ? `Carry on, streak of ${run}` : 'Start a streak';
      main.dataset.to = `#/${id}/streak`;
    } else {
      const order = orderOf(id), done = solvedIn(id), next = nextUnsolved(id);
      modeAbout.textContent = `${order.filter(c => done[c]).length} of ${order.length} countries named on ${look().name}`;
      main.textContent = next ? `Play level ${next}` : 'All done. Play one again';
      main.dataset.to = `#/${id}/${next ?? 1 + Math.floor(Math.random() * order.length)}`;
    }
    other.classList.toggle('away', streak);
    other.disabled = streak;
  }
  function pick(key, value) {
    now = { ...now, [key]: value };
    choose({ [key]: value });
    if (key === 'view') paint();
    if (key === 'difficulty') view.show(look());
    words();
  }
  paint();
  words();
  const watch = new ResizeObserver(([{ contentRect: r }]) => {
    const w = Math.round(r.width), t = Math.round(r.height);
    if (!w || !t || (w === width && t === height)) return;
    width = w; height = t;
    view.resize(w, t);
  });
  watch.observe(picture);
  return { destroy() { watch.disconnect(); view.destroy(); page.remove(); } };
}
