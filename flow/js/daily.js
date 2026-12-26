// Daily puzzles: a month calendar and the page that plays one day's puzzle.
import { h } from '../../shared/ui.js';
import { load, update } from '../../shared/store.js';
import { getPack } from './levels.js';

// ---- Dates. No DOM, tested in Node. ----
// A day is a 'YYYY-MM-DD' string, or a whole number counted from START. The clock is read only in todayOf(), in
// local time; all sums are done in UTC, where every day has 24 hours, so clock changes cannot skip or repeat one.
export const START = '2026-12-26';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const pad = (n, len = 2) => String(n).padStart(len, '0');
const utc = date => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };

export const isDate = s => typeof s === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(s) && dateOf(indexOf(s)) === s;
export const todayOf = (now = new Date()) => `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
export const indexOf = (date, start = START) => utc(date) - utc(start);
export const dateOf = (index, start = START) => new Date((utc(start) + index) * 864e5).toISOString().slice(0, 10);
export const wrap = (index, count) => ((index % count) + count) % count;
/** 0 = Monday. */
export const weekday = date => wrap(utc(date) + 3, 7);
/** The first puzzle is always open, even if the device's clock is set too early. */
export const isOpen = (date, today) => date === START || (date > START && date <= today);
export const msToMidnight = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;

/** Months are 'YYYY-MM'. */
export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number), total = y * 12 + m - 1 + n;
  return `${pad(Math.floor(total / 12), 4)}-${pad(total % 12 + 1)}`;
}
/** { lead: blank cells before the 1st, days } for a grid whose weeks start on Monday. */
export function monthShape(month) {
  const first = `${month}-01`;
  return { lead: weekday(first), days: utc(`${addMonths(month, 1)}-01`) - utc(first) };
}
const monthName = month => `${MONTHS[month.slice(5) - 1]} ${month.slice(0, 4)}`;
const longDate = date => `${WEEKDAYS[weekday(date)]} ${+date.slice(8)} ${monthName(date.slice(0, 7))}`;
const shortDate = date => `${WEEKDAYS[weekday(date)].slice(0, 3)} ${+date.slice(8)} ${MONTHS[date.slice(5, 7) - 1].slice(0, 3)}`;

// ---- Saved results: one character per day from START. 0 not solved, 1 solved, 2 perfect. ----
const KEY = 'flow:daily';
const LIMIT = 36525;  // a hundred years, so damaged data cannot grow without end
export const clean = raw => typeof raw === 'string' ? raw.slice(0, LIMIT).replace(/[^012]/g, '0') : '';
export const resultAt = (days, index) => index >= 0 ? +(days[index] ?? 0) : 0;
/** Never lowers an earlier result. */
export function withResult(raw, index, result) {
  const days = clean(raw);
  if (!(index >= 0 && index < LIMIT) || resultAt(days, index) >= result) return days;
  return days.padEnd(index, '0').slice(0, index) + result + days.slice(index + 1);
}
export function solvedIn(days, month) {
  const from = indexOf(`${month}-01`), { days: count } = monthShape(month);
  let n = 0;
  for (let i = from; i < from + count; i++) if (resultAt(days, i)) n++;
  return n;
}

// ---- Pages ----
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const LEFT = svg('M15 5l-7 7 7 7'), RIGHT = svg('M9 5l7 7-7 7');
const iconBtn = (label, icon, onclick) => h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': label, html: icon, onclick });

let comeBackTo = null;  // month of the puzzle just played, so leaving it returns to the same page of the calendar

export function showDaily(root, nav) {
  let today = todayOf(), timer;
  const lastMonth = () => (today > START ? today : START).slice(0, 7);
  let month = comeBackTo && comeBackTo <= lastMonth() ? comeBackTo : lastMonth();
  comeBackTo = null;

  const title = h('h2', { 'aria-live': 'polite' });
  const prev = iconBtn('Previous month', LEFT, () => go(-1));
  const next = iconBtn('Next month', RIGHT, () => go(1));
  const cells = Array.from({ length: 42 }, () => h('button', { class: 'daily-day', type: 'button' }, h('span')));
  const grid = h('div', { class: 'daily-grid', onclick: e => {
    const date = e.target.closest('.daily-day')?.dataset.date;
    if (date && isOpen(date, todayOf())) nav(`#/daily/${date}`);
  } }, cells);
  const count = h('p', { class: 'daily-count' });
  const play = h('button', { class: 'lp-btn primary daily-play', type: 'button', onclick: () => {
    const now = todayOf();
    nav(`#/daily/${isOpen(now, now) ? now : START}`);
  } });
  const el = h('div', { class: 'daily' },
    h('header', { class: 'daily-top' }, iconBtn('Back', LEFT, () => nav('#/')), h('h1', {}, 'Daily puzzles')),
    h('section', { class: 'daily-card' },
      h('div', { class: 'daily-month' }, prev, title, next),
      h('div', { class: 'daily-week', 'aria-hidden': 'true' }, WEEKDAYS.map(d => h('span', {}, d.slice(0, 3)))),
      grid),
    h('div', { class: 'daily-foot' }, count,
      h('p', { class: 'daily-key', 'aria-hidden': 'true' },
        h('span', {}, h('i'), 'Solved'), h('span', {}, h('i', { class: 'star' }), 'Perfect'))),
    play);

  function render() {
    const days = clean(load(KEY, '')), { lead, days: length } = monthShape(month);
    const first = indexOf(`${month}-01`), at = i => resultAt(days, first + i);
    title.textContent = monthName(month);
    // aria-disabled, not disabled, so keyboard focus is not lost on reaching the last month.
    prev.setAttribute('aria-disabled', month <= START.slice(0, 7));
    next.setAttribute('aria-disabled', month >= lastMonth());
    cells.forEach((cell, i) => {
      const n = i - lead, inMonth = n >= 0 && n < length;
      cell.hidden = i >= Math.ceil((lead + length) / 7) * 7;
      cell.classList.toggle('blank', !inMonth);
      if (!inMonth) { cell.disabled = true; delete cell.dataset.date; cell.className = 'daily-day blank'; return; }
      const date = dateOf(first + n), open = isOpen(date, today), result = at(n);
      const joined = result && i % 7 < 6 && n + 1 < length && at(n + 1);
      cell.dataset.date = date;
      cell.disabled = !open;
      cell.className = `daily-day${open ? ' open' : ''}${result ? ' solved' : ''}${result === 2 ? ' perfect' : ''}${joined ? ' joined' : ''}${date === today ? ' today' : ''}`;
      cell.toggleAttribute('aria-current', date === today);
      if (date === today) cell.setAttribute('aria-current', 'date');
      cell.setAttribute('aria-label', `${longDate(date)}${date === today ? ', today' : ''}, ${
        result ? ['', 'solved', 'perfect'][result] : open ? 'ready to play' : date < START ? 'no puzzle' : 'not open yet'}`);
      cell.firstChild.textContent = n + 1;
    });
    const solved = solvedIn(days, month);
    count.textContent = solved ? `${solved} solved ${month === today.slice(0, 7) ? 'this month' : `in ${monthName(month).split(' ')[0]}`}` : 'Play any day you like';
    play.textContent = resultAt(days, Math.max(0, indexOf(today))) ? 'Play today’s puzzle again' : 'Play today’s puzzle';
  }

  function go(n) {
    const to = addMonths(month, n);
    if (to < START.slice(0, 7) || to > lastMonth()) return;
    month = to;
    render();
  }

  // The date can change while the page is open or asleep, or the person can travel.
  function refresh() {
    clearTimeout(timer);
    if (document.hidden) return;
    const wasLatest = month === lastMonth();
    today = todayOf();
    if (wasLatest || month > lastMonth()) month = lastMonth();
    render();
    timer = setTimeout(refresh, msToMidnight() + 50);
  }

  document.addEventListener('visibilitychange', refresh);
  root.append(el);
  refresh();
  return { destroy() { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); el.remove(); } };
}

export function playDaily(root, date, nav) {
  let gone = false, game = null, page = null;
  const toCalendar = () => nav('#/daily');
  const show = (...kids) => { page?.remove(); page = h('div', { class: 'daily daily-note' }, kids); root.append(page); };
  const button = (label, onclick, primary) => h('button', { class: `lp-btn ${primary ? 'primary' : ''}`, type: 'button', onclick }, label);
  const destroy = () => { gone = true; game?.destroy(); page?.remove(); };

  if (!isDate(date) || !isOpen(date, todayOf())) {
    const later = isDate(date) && date > START;
    show(h('h1', {}, later ? 'Not open yet' : 'No puzzle here'),
      h('p', {}, later ? `This one opens on ${longDate(date)}.` : `Daily puzzles start on ${longDate(START)}.`),
      button('Open the calendar', toCalendar, true));
    return { destroy };
  }

  comeBackTo = date.slice(0, 7);
  const index = indexOf(date);
  // replace, as between ordinary levels, so Back always leads to the calendar. Null switches the button off.
  const to = n => isOpen(dateOf(index + n), todayOf()) ? () => location.replace(`#/daily/${dateOf(index + n)}`) : null;

  async function start() {
    try {
      const [{ startLevel }, data] = await Promise.all([import('./game.js'), getPack('daily')]);
      if (gone) return;
      page?.remove();
      page = null;
      game = startLevel(root, {
        pack: 'daily', index, level: data.levels[wrap(indexOf(date, data.start), data.levels.length)], title: shortDate(date),
        onExit: toCalendar,
        onPrev: to(-1),
        onNext: to(1),
        nextLabel: 'Next day', exitLabel: 'Back to calendar',
        onWin: ({ moves, best }) => update(KEY, '', raw => withResult(raw, index, moves <= best ? 2 : 1)),
      });
    } catch (e) {
      console.error(e);
      if (gone) return;
      show(h('h1', {}, 'Could not load this puzzle'), h('p', {}, 'Check your connection and try again.'),
        // A reload when online: some browsers remember that a module failed and never ask again.
        button('Try again', () => { if (navigator.onLine) location.reload(); else start(); }, true), button('Open the calendar', toCalendar));
    }
  }
  start();
  return { destroy };
}
