// Draws the Join the Dots board, flat or as a box (shape.js says where its cells are). A still canvas holds the board
// shape and grid, a second holds the lines and repaints only the cells that changed, and dots are plain elements so a
// pulse costs no repainting.
import { h } from '../../shared/ui.js';
import { settings } from '../../shared/store.js';
import { COLOURS } from './palette.js';
import { shapeOf } from './shape.js';

const BOARD = '#10183a', EDGE = '#2c3868', GRID = 'rgb(150 172 255 / .19)', RIM = 'rgb(150 172 255 / .3)';
const DECK = '#1c2751', RAIL = '#7284c4';
const LINE = .38, BEND = .3, FOLD = .3, TINT = .24;   // in cells; FOLD is part of half a cell
const EASE = 30, CUT = 170, RIPPLE = 820;  // ms
const AIR = 20;                            // same as .dots-air in board.css
const SIDES = { top: ['#2b3870', '#212c5c'], left: ['#1b2553', '#151e45'], right: ['#131b42', '#0e1536'] }, CREASE = '#8fa2ea', FACE_GRID = 'rgb(150 172 255 / .27)';
const DECK_TOP = .21, DECK_H = 1 - 2 * DECK_TOP;

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, to, t) => `rgb(${rgb(hex).map((v, i) => Math.round(v + (to[i] - v) * t)).join(' ')})`;
const luma = hex => { const [r, g, b] = rgb(hex); return .3 * r + .59 * g + .11 * b; };

export function createView(host, level, g) {
  const { w, h: rows } = level, holes = g.holes, bridges = level.b || [], onBridge = new Set(bridges);
  const isCell = (x, y) => x >= 0 && y >= 0 && x < w && y < rows && !holes.has(y * w + x);
  const shape = shapeOf(level), { width, height, folds } = shape;
  // Everything the painter asks about a cell, worked out once: where it is, its middle and the rectangle around it.
  const cells = Array.from({ length: w * rows }, (_, c) => holes.has(c) ? null : shape.cell(c));
  const cx = c => cells[c].x, cy = c => cells[c].y;

  const base = h('canvas'), layer = h('canvas'), glow = h('div', { class: 'dots-glow' });
  // el is exactly the grid of cells; its border, the glow and a margin that also takes touches hang outside it.
  const el = h('div', { class: 'dots-view' }, base, layer, h('div', { class: 'dots-air' }, glow));
  const bx = base.getContext('2d'), ctx = layer.getContext('2d');

  // One record per colour. cells is what is on screen, which may briefly be longer than the real line while its
  // end glides back; shown and goal are positions along cells.
  const lines = level.p.map((pair, i) => {
    const { hex, letter } = COLOURS[i % COLOURS.length];
    const deep = mix(hex, [6, 8, 40], .38);
    const vars = `--hue:${hex};--lit:${mix(hex, [255, 255, 255], .35)};--deep:${deep};--on:${luma(hex) > 120 ? '#10142c' : '#fff'}`;
    const dots = pair.map(c => h('div', { class: 'dots-dot', style: `--x:${cx(c) - .5};--y:${cy(c) - .5};${vars}` }, h('b'), h('i')));
    el.append(...dots);
    return { hex, deep, letter, dots, cells: [], shown: 0, goal: -1, tint: 1, tintGoal: 1, path: null };
  });

  let ghosts = [], dirty = null, raf = 0, last = 0, party = 0, fx = null, active = null, game = g;
  let cell = 0, dpr = 1, rect = null;

  // ---- Repainting -------------------------------------------------------------------------------------------
  function touch(line, from = 0, to = line.length - 1) {
    for (let i = Math.max(0, from); i <= to && i < line.length; i++) {
      const [x0, y0, x1, y1] = cells[line[i]].box;
      dirty ??= [x0, y0, x1, y1];
      if (x0 < dirty[0]) dirty[0] = x0;
      if (y0 < dirty[1]) dirty[1] = y0;
      if (x1 > dirty[2]) dirty[2] = x1;
      if (y1 > dirty[3]) dirty[3] = y1;
    }
  }
  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(now - last, 50) : 16, still = reduced.matches;
    last = now;
    let moving = false;
    for (const L of lines) {
      if (L.shown !== L.goal && L.goal >= 0) {
        const was = L.shown, gap = L.goal - was;
        L.shown = still || Math.abs(gap) < .02 ? L.goal : was + gap * (1 - Math.exp(-dt / EASE));
        L.path = null;
        touch(L.cells, Math.floor(Math.min(was, L.shown)) - 1, Math.ceil(Math.max(was, L.shown)) + 1);
        if (L.shown === L.goal) L.cells.length = L.goal + 1;
        else moving = true;
      }
      if (L.tint !== L.tintGoal) {
        const d = L.tintGoal - L.tint;
        L.tint = still || Math.abs(d) < .03 ? L.tintGoal : L.tint + d * (1 - Math.exp(-dt / 50));
        touch(L.cells);
        if (L.tint !== L.tintGoal) moving = true;
      }
    }
    if (ghosts.length) {
      for (const s of ghosts) { s.alpha -= still ? 1 : dt / CUT; touch(s.cells); }
      ghosts = ghosts.filter(s => s.alpha > 0);
      if (ghosts.length) moving = true;
    }
    if (party) {
      if (party < 0) party = now;
      if (now - party >= RIPPLE) endParty();
      else { ripple(now - party); moving = true; }
    }
    if (dirty && cell) { paint(dirty); dirty = null; }
    if (moving) raf = requestAnimationFrame(frame);
  }

  // Line through the cell centres from position a to b, with softly rounded bends. On a box it also passes through
  // the middle of each side it crosses, because that is where it folds over an edge: two short legs for every step.
  function route(line, a, b) {
    const p = new Path2D(), legs = folds ? 2 : 1, stop = Math.min(b, line.length - 1) * legs, end = Math.floor(stop), part = stop - end;
    const point = i => i % legs ? shape.between(line[(i - 1) / 2], line[(i + 1) / 2]) : [cx(line[i / legs]), cy(line[i / legs])];
    let [px, py] = point(a * legs), next = a * legs < line.length * legs - legs ? point(a * legs + 1) : null;
    p.moveTo(px, py);
    for (let i = a * legs + 1; i <= end; i++) {
      const [x, y] = next, more = i < end ? 1 : part;
      next = i < (line.length - 1) * legs ? point(i + 1) : null;
      if (more > 0 && next && Math.abs((x - px) * (next[1] - y) - (y - py) * (next[0] - x)) > .01) {
        const r = Math.min(i % legs ? FOLD : BEND * legs, more), [nx, ny] = next;
        p.lineTo(x + (px - x) * r, y + (py - y) * r);
        p.quadraticCurveTo(x, y, x + (nx - x) * r, y + (ny - y) * r);
      } else p.lineTo(x, y);
      px = x; py = y;
    }
    if (part && next) p.lineTo(px + (next[0] - px) * part, py + (next[1] - py) * part);
    return p;
  }

  function stroke(path, style, width, off = 0) {
    ctx.strokeStyle = style; ctx.lineWidth = width;
    if (off) ctx.translate(-off, -off);
    ctx.stroke(path);
    if (off) ctx.translate(off, off);
  }
  function paintLine(L, path) {
    stroke(path, L.deep, LINE);
    stroke(path, L.hex, LINE - .045, .012);
    stroke(path, 'rgb(255 255 255 / .34)', .055, .085);
  }
  // The win: a bright bead runs along every line, on its own short-lived canvas so the lines are not repainted.
  function ripple(t) {
    const k = Math.min(dpr, 1.5) * cell;
    if (!fx) {
      fx = h('canvas', { width: Math.ceil(width * k), height: Math.ceil(height * k), style: 'width:100%;height:100%;left:0;top:0' });
      layer.after(fx);
    }
    const c = fx.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, width, height);
    c.lineCap = c.lineJoin = 'round';
    const heads = lines.map((L, i) => Math.max(0, (t - 160 * i / lines.length) / (RIPPLE - 160)) * (L.shown + 2.6));
    lines.forEach((L, i) => { if (heads[i] && L.cells.length > 1) bead(c, L, heads[i]); });
    for (const b of bridges) {
      const x = b % w, y = Math.floor(b / w) + DECK_TOP;
      c.clearRect(x, y, 1, DECK_H);
      lines.forEach((L, i) => {
        const at = L.cells.findIndex((n, j) => n === b && sideways(L.cells, j));
        if (at < 0 || heads[i] < at - 1 || heads[i] > at + 4) return;
        c.save(); c.beginPath(); c.rect(x, y, 1, DECK_H); c.clip();
        bead(c, L, heads[i]);
        c.restore();
      });
    }
  }
  function bead(c, L, head) {
    for (const [len, width, a] of [[2.2, LINE, .28], [1.3, LINE * .72, .4], [.5, LINE * .42, .75]]) {
      const lead = head - (2.2 - len) / 2, from = Math.max(0, lead - len), to = Math.min(lead, L.shown);
      if (to <= from) continue;
      const start = Math.max(0, Math.floor(from) - 1);
      c.setLineDash([lead - from, 999]); c.lineDashOffset = start - from;
      c.strokeStyle = `rgb(255 255 255 / ${a})`; c.lineWidth = width;
      c.stroke(route(L.cells, start, to));
    }
  }
  function endParty() { party = 0; fx?.remove(); fx = null; }

  const sideways = (line, i) => Math.abs(line[i] - (line[i - 1] ?? line[i + 1] ?? line[i])) === 1;

  function paint([x0, y0, x1, y1]) {
    const seen = line => line.some(c => { const b = cells[c].box; return b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0; });
    const scale = cell * dpr;
    // Whole pixels, or the rim of the repainted patch would show as a faint seam.
    const left = Math.floor(x0 * scale + .001), top = Math.floor(y0 * scale + .001);
    const area = [left, top, Math.ceil(x1 * scale - .001) - left, Math.ceil(y1 * scale - .001) - top];
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath(); ctx.rect(...area); ctx.clip();
    ctx.clearRect(...area);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';

    const shown = lines.filter(L => L.goal >= 0 && L.cells.length > 1 && seen(L.cells));
    for (const s of ghosts) {
      if (!seen(s.cells)) continue;
      ctx.globalAlpha = s.alpha;
      stroke(s.path, s.hex, LINE);
    }
    for (const L of shown) {
      ctx.fillStyle = L.hex;
      for (let i = 0; i < L.cells.length && i < L.shown + 1; i++) {
        const c = L.cells[i];
        if (onBridge.has(c) && sideways(L.cells, i)) continue;
        ctx.globalAlpha = TINT * L.tint * Math.min(1, L.shown + 1 - i);
        if (folds) ctx.fill(cells[c].path ??= quad(cells[c].at));
        else ctx.fillRect(c % w, Math.floor(c / w), 1, 1);
      }
    }
    ctx.globalAlpha = 1;
    for (const L of shown) paintLine(L, L.path ??= route(L.cells, 0, L.shown));

    // Bridges last: the deck hides the upright line, then the sideways line is laid on top.
    for (const c of bridges) {
      const x = c % w, y = Math.floor(c / w);
      if (x < x0 || x >= x1 || y < y0 || y >= y1) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, 1, 1); ctx.clip();
      ctx.fillStyle = 'rgb(3 6 24 / .4)'; ctx.fillRect(x, y + DECK_TOP - .06, 1, DECK_H + .14);
      ctx.fillStyle = DECK; ctx.fillRect(x, y + DECK_TOP, 1, DECK_H);
      const over = [];
      for (const L of shown) L.cells.forEach((k, i) => { if (k === c && sideways(L.cells, i) && L.shown > i - 1) over.push([L, i]); });
      for (const [L, i] of over) {
        ctx.globalAlpha = TINT * L.tint * Math.min(1, L.shown + 1 - i);
        ctx.fillStyle = L.hex; ctx.fillRect(x, y + DECK_TOP, 1, DECK_H);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = RAIL;
      ctx.fillRect(x, y + DECK_TOP, 1, .035); ctx.fillRect(x, y + 1 - DECK_TOP - .035, 1, .035);
      for (const [L, i] of over) {
        paintLine(L, route(L.cells, Math.max(0, i - 1), Math.min(L.shown, i + 1)));
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // A leaning rectangle, m cells across and n down.
  function quad([x, y, ux, uy, vx, vy], m = 1, n = 1) {
    const p = new Path2D();
    p.moveTo(x, y); p.lineTo(x + ux * m, y + uy * m); p.lineTo(x + ux * m + vx * n, y + uy * m + vy * n); p.lineTo(x + vx * n, y + vy * n);
    p.closePath();
    return p;
  }
  // Three sides, each lit differently, with a bright crease where they meet.
  function paintBox(line, edge) {
    const sides = shape.sides.map(({ name, at, m, n }) => ({ name, at, m, n, path: quad(at, m, n) }));
    bx.lineJoin = bx.lineCap = 'round';
    bx.strokeStyle = EDGE; bx.lineWidth = edge * 2;
    for (const { path } of sides) bx.stroke(path);
    for (const { name, at: [x, y, ux, uy, vx, vy], m, n, path } of sides) {
      const fill = bx.createLinearGradient(x + ux * m / 2, y + uy * m / 2, x + ux * m / 2 + vx * n, y + uy * m / 2 + vy * n);
      SIDES[name].forEach((colour, i) => fill.addColorStop(i, colour));
      bx.fillStyle = fill; bx.fill(path);
      bx.strokeStyle = FACE_GRID; bx.lineWidth = line; bx.beginPath();
      for (let i = 1; i < m; i++) { bx.moveTo(x + ux * i, y + uy * i); bx.lineTo(x + ux * i + vx * n, y + uy * i + vy * n); }
      for (let i = 1; i < n; i++) { bx.moveTo(x + vx * i, y + vy * i); bx.lineTo(x + vx * i + ux * m, y + vy * i + uy * m); }
      bx.stroke();
    }
    bx.strokeStyle = CREASE; bx.lineWidth = Math.max(line * 1.5, .045); bx.beginPath();
    for (const [x, y] of shape.arms) { bx.moveTo(...shape.corner); bx.lineTo(x, y); }
    bx.stroke();
  }

  function paintBase(pad) {
    const s = cell * dpr, line = Math.max(1, Math.round(dpr)) / s, edge = pad / cell;
    bx.setTransform(s, 0, 0, s, pad * dpr, pad * dpr);
    bx.clearRect(-1, -1, width + 2, height + 2);
    if (folds) return paintBox(line, edge);
    const all = new Path2D();
    for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) if (isCell(x, y)) all.rect(x, y, 1, 1);
    // Fat round-cornered outlines around every cell merge into one neat border that follows holes.
    bx.lineJoin = 'round';
    bx.strokeStyle = EDGE; bx.lineWidth = edge * 2; bx.stroke(all);
    bx.strokeStyle = bx.fillStyle = BOARD; bx.lineWidth = Math.max(0, edge * 2 - line * 3); bx.stroke(all); bx.fill(all);
    for (let y = 0; y <= rows; y++) for (let x = 0; x <= w; x++) {
      const here = isCell(x, y), up = isCell(x, y - 1), back = isCell(x - 1, y);
      if (here || up) { bx.fillStyle = here && up ? GRID : RIM; bx.fillRect(x - line / 2, y - line / 2, 1, line); }
      if (here || back) { bx.fillStyle = here && back ? GRID : RIM; bx.fillRect(x - line / 2, y - line / 2, line, 1); }
    }
    bx.fillStyle = RAIL; // sides of the underpass
    for (const c of bridges) for (const x of [DECK_TOP, 1 - DECK_TOP - .025]) bx.fillRect(c % w + x, Math.floor(c / w), .025, 1);
  }

  // ---- State -> picture ------------------------------------------------------------------------------------
  function fade(L, from) {
    const line = L.cells.slice(from, Math.ceil(L.shown) + 1);
    if (line.length < 2) return;
    ghosts.push({ cells: line, hex: L.hex, alpha: .9, path: route(line, 0, Math.min(L.shown - from, line.length - 1)) });
  }

  function setLine(L, next, drawing) {
    const goal = next.length - 1;
    let same = 0;
    while (same < next.length && L.cells[same] === next[same]) same++;
    if (same === next.length && goal === L.goal) return false;
    touch(L.cells);
    if (same === next.length && same && drawing && L.shown - goal <= 3) { L.goal = goal; return true; } // glide back
    if (L.shown > same - 1) { fade(L, Math.max(0, same - 1)); L.shown = Math.max(0, same - 1); }
    L.cells = [...next]; L.goal = goal; L.path = null;
    return true;
  }

  function render(now = game) {
    game = now;
    const drawing = now.active ? now.active.colour : null;
    let changed = false;
    lines.forEach((L, i) => {
      if (setLine(L, now.paths[i], i === drawing)) changed = true;
      const t = i === drawing ? .5 : 1;
      if (t !== L.tintGoal) { L.tintGoal = t; changed = true; }
    });
    if (drawing !== active) {
      lines[active]?.dots.forEach(d => d.classList.remove('on'));
      lines[drawing]?.dots.forEach(d => d.classList.add('on'));
      if (drawing !== null) glow.style.setProperty('--hue', lines[drawing].hex);
      active = drawing;
    }
    if (changed) { endParty(); wake(); }
  }

  function pop(dot, delay = 0, size = 1.28, rings = true) {
    const [ring, ball] = dot.children, o = { duration: 360, delay, easing: 'ease-out' };
    if (reduced.matches) return void ring.animate([{ opacity: .8 }, { opacity: 0 }], o);
    ball.animate([{ transform: 'scale(1)' }, { transform: `scale(${size})`, offset: .35 }, { transform: 'scale(1)' }], o);
    if (rings) ring.animate([{ transform: 'scale(1)', opacity: .9 }, { transform: 'scale(1.75)', opacity: 0 }], o);
  }
  const pulse = colour => lines[colour]?.dots.forEach(d => pop(d));

  function celebrate() {
    lines.forEach((L, i) => {
      const delay = 160 * i / lines.length, [first, second] = L.cells[0] === level.p[i][1] ? [1, 0] : [0, 1];
      pop(L.dots[first], delay, 1.18, false);
      pop(L.dots[second], Math.min(delay + 420, 520), 1.18, false);
    });
    if (!reduced.matches) { party = -1; wake(); }
  }

  // ---- Size and position -----------------------------------------------------------------------------------
  function resize() {
    const s = getComputedStyle(host), px = k => parseFloat(s[k]) || 0;
    const W = host.clientWidth - px('paddingLeft') - px('paddingRight'), H = host.clientHeight - px('paddingTop') - px('paddingBottom');
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    rect = null;
    if (W <= 0 || H <= 0) return;
    const pad = Math.round(Math.max(5, Math.min(W, H) * .016) * ratio) / ratio;
    // Whole device pixels per cell keep every grid line sharp.
    const size = Math.max(1, Math.floor(Math.min((W - pad * 2) / width, (H - pad * 2) / height) * ratio)) / ratio;
    const snap = v => `${Math.round(v * ratio) / ratio}px`;
    el.style.left = snap(px('paddingLeft') + (W - size * width) / 2);
    el.style.top = snap(px('paddingTop') + (H - size * height) / 2);
    if (size === cell && ratio === dpr) return;
    cell = size; dpr = ratio;
    el.style.setProperty('--c', `${cell}px`);
    // Up to a whole pixel, as a leaning side rarely ends on one and a stretched canvas would blur.
    const across = Math.ceil(cell * width * dpr - .01) / dpr, down = Math.ceil(cell * height * dpr - .01) / dpr;
    el.style.width = `${across}px`; el.style.height = `${down}px`;
    for (const [c, p] of [[base, pad], [layer, 0]]) {
      const bw = across + p * 2, bh = down + p * 2;
      c.width = Math.round(bw * dpr); c.height = Math.round(bh * dpr);
      c.style.cssText = `left:${-p}px;top:${-p}px;width:${bw}px;height:${bh}px`;
    }
    paintBase(pad);
    repaint();
  }
  // Straight away rather than next frame, so a resized board never flashes empty.
  function repaint() { if (cell) paint([0, 0, width, height]); }

  const box = () => rect ??= el.getBoundingClientRect();
  function cellAt(clientX, clientY) {
    if (!cell) return null;
    const r = box(), dragging = !!game.active, slack = dragging ? Infinity : .4;
    let x = (clientX - r.left) / cell, y = (clientY - r.top) / cell;
    if (folds) {
      const near = shape.nearest(x, y);
      return near.off <= slack ? near.cell : null;
    }
    if (x < -slack || y < -slack || x > w + slack || y > rows + slack) return null;
    x = Math.min(Math.max(x, 0), w - .001); y = Math.min(Math.max(y, 0), rows - .001);
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    if (isCell(i, j)) return j * w + i;
    if (!dragging) return null;
    // Over a hole: the closest real neighbour.
    const near = [[fx, i - 1, j], [1 - fx, i + 1, j], [fy, i, j - 1], [1 - fy, i, j + 1]].filter(n => isCell(n[1], n[2])).sort((a, b) => a[0] - b[0])[0];
    return near ? near[2] * w + near[1] : null;
  }

  /** Middle of a cell and the size of one, on the page. */
  function centre(c) {
    const r = el.getBoundingClientRect();
    return [r.left + cx(c) * cell, r.top + cy(c) * cell, cell];
  }
  /** Lays a one pixel square over a cell, leaning as the cell does. */
  function square(c) {
    const [x, y, ux, uy, vx, vy] = cells[c].at.map(v => v * cell);
    return `matrix(${ux},${uy},${vx},${vy},${x},${y})`;
  }

  function finger(clientX, clientY) {
    if (clientX == null || active === null) return void glow.classList.remove('on');
    const r = box();
    glow.style.transform = `translate(${clientX - r.left + AIR}px,${clientY - r.top + AIR}px)`;
    glow.classList.add('on');
  }

  function letters() {
    const on = settings.get('labels');
    for (const L of lines) for (const d of L.dots) d.lastChild.textContent = on ? L.letter : '';
  }

  // ---- Wiring ----------------------------------------------------------------------------------------------
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const recheck = () => { rect = null; };                               // the board may have moved since the last touch
  const back = () => { if (!document.hidden) repaint(); };              // phones can drop canvas contents in the background
  const watcher = new ResizeObserver(resize);
  const unsubscribe = settings.onChange(name => { if (name === 'labels') letters(); });
  el.addEventListener('pointerdown', recheck, true);
  document.addEventListener('visibilitychange', back);
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.append(el);
  watcher.observe(host);
  letters();
  resize();
  // A board that opens part-played appears as it was left, without drawing itself in.
  lines.forEach((L, i) => { L.cells = [...g.paths[i]]; L.goal = L.cells.length - 1; L.shown = Math.max(0, L.goal); });
  repaint();
  render(g);

  return {
    el, cellAt, centre, square, render, pulse, celebrate, finger, resize,
    destroy() {
      cancelAnimationFrame(raf);
      watcher.disconnect(); unsubscribe();
      el.removeEventListener('pointerdown', recheck, true);
      document.removeEventListener('visibilitychange', back);
      base.width = layer.width = 0;   // iPhones are slow to give back canvas memory otherwise
      el.remove();
    },
  };
}
