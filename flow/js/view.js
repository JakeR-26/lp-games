// Draws the Join the Dots board. A still canvas holds the board shape and grid, a second holds the lines and
// repaints only the cells that changed, and dots are plain elements so a pulse costs no repainting.
import { h } from '../../shared/ui.js';
import { settings } from '../../shared/store.js';
import { COLOURS } from './palette.js';

const BOARD = '#10183a', EDGE = '#2c3868', GRID = 'rgb(150 172 255 / .19)', RIM = 'rgb(150 172 255 / .3)';
const DECK = '#1c2751', RAIL = '#7284c4';
const LINE = .38, BEND = .3, TINT = .24;   // in cells
const EASE = 30, CUT = 170, RIPPLE = 820;  // ms
const AIR = 20;                            // same as .dots-air in board.css
const DECK_TOP = .21, DECK_H = 1 - 2 * DECK_TOP;

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, to, t) => `rgb(${rgb(hex).map((v, i) => Math.round(v + (to[i] - v) * t)).join(' ')})`;
const luma = hex => { const [r, g, b] = rgb(hex); return .3 * r + .59 * g + .11 * b; };

export function createView(host, level, g) {
  const { w, h: rows } = level, holes = new Set(level.x || []), bridges = level.b || [], onBridge = new Set(bridges);
  const isCell = (x, y) => x >= 0 && y >= 0 && x < w && y < rows && !holes.has(y * w + x);
  const cx = c => c % w + .5, cy = c => Math.floor(c / w) + .5;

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
    const dots = pair.map(c => h('div', { class: 'dots-dot', style: `--x:${c % w};--y:${Math.floor(c / w)};${vars}` }, h('b'), h('i')));
    el.append(...dots);
    return { hex, deep, letter, dots, cells: [], shown: 0, goal: -1, tint: 1, tintGoal: 1, path: null };
  });

  let ghosts = [], dirty = null, raf = 0, last = 0, party = 0, fx = null, active = null, game = g;
  let cell = 0, dpr = 1, rect = null;

  // ---- Repainting -------------------------------------------------------------------------------------------
  function touch(cells, from = 0, to = cells.length - 1) {
    for (let i = Math.max(0, from); i <= to && i < cells.length; i++) {
      const x = cells[i] % w, y = Math.floor(cells[i] / w);
      dirty ??= [x, y, x + 1, y + 1];
      if (x < dirty[0]) dirty[0] = x;
      if (y < dirty[1]) dirty[1] = y;
      if (x >= dirty[2]) dirty[2] = x + 1;
      if (y >= dirty[3]) dirty[3] = y + 1;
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

  // Line through the cell centres from position a to b, with softly rounded bends.
  function route(cells, a, b) {
    const p = new Path2D(), end = Math.floor(b), part = b - end;
    let px = cx(cells[a]), py = cy(cells[a]);
    p.moveTo(px, py);
    for (let i = a + 1; i <= end; i++) {
      const x = cx(cells[i]), y = cy(cells[i]);
      const more = i < end ? 1 : part, next = cells[i + 1];
      if (more > 0 && next !== undefined && cells[i] - cells[i - 1] !== next - cells[i]) {
        const r = Math.min(BEND, more), nx = cx(next), ny = cy(next);
        p.lineTo(x + (px - x) * r, y + (py - y) * r);
        p.quadraticCurveTo(x, y, x + (nx - x) * r, y + (ny - y) * r);
      } else p.lineTo(x, y);
      px = x; py = y;
    }
    if (part && cells[end + 1] !== undefined) p.lineTo(px + (cx(cells[end + 1]) - px) * part, py + (cy(cells[end + 1]) - py) * part);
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
      fx = h('canvas', { width: Math.ceil(w * k), height: Math.ceil(rows * k), style: 'width:100%;height:100%;left:0;top:0' });
      layer.after(fx);
    }
    const c = fx.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, w, rows);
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

  const sideways = (cells, i) => Math.abs(cells[i] - (cells[i - 1] ?? cells[i + 1] ?? cells[i])) === 1;

  function paint([x0, y0, x1, y1]) {
    const seen = cells => cells.some(c => { const x = c % w, y = Math.floor(c / w); return x >= x0 && x < x1 && y >= y0 && y < y1; });
    const scale = cell * dpr;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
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
        ctx.fillRect(c % w, Math.floor(c / w), 1, 1);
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

  function paintBase(pad) {
    const s = cell * dpr, line = Math.max(1, Math.round(dpr)) / s, edge = pad / cell;
    bx.setTransform(s, 0, 0, s, pad * dpr, pad * dpr);
    bx.clearRect(-1, -1, w + 2, rows + 2);
    const shape = new Path2D();
    for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) if (isCell(x, y)) shape.rect(x, y, 1, 1);
    // Fat round-cornered outlines around every cell merge into one neat border that follows holes.
    bx.lineJoin = 'round';
    bx.strokeStyle = EDGE; bx.lineWidth = edge * 2; bx.stroke(shape);
    bx.strokeStyle = bx.fillStyle = BOARD; bx.lineWidth = Math.max(0, edge * 2 - line * 3); bx.stroke(shape); bx.fill(shape);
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
    const cells = L.cells.slice(from, Math.ceil(L.shown) + 1);
    if (cells.length < 2) return;
    ghosts.push({ cells, hex: L.hex, alpha: .9, path: route(cells, 0, Math.min(L.shown - from, cells.length - 1)) });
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
    const size = Math.max(1, Math.floor(Math.min((W - pad * 2) / w, (H - pad * 2) / rows) * ratio)) / ratio;
    const snap = v => `${Math.round(v * ratio) / ratio}px`;
    el.style.left = snap(px('paddingLeft') + (W - size * w) / 2);
    el.style.top = snap(px('paddingTop') + (H - size * rows) / 2);
    if (size === cell && ratio === dpr) return;
    cell = size; dpr = ratio;
    el.style.setProperty('--c', `${cell}px`);
    el.style.width = `${cell * w}px`; el.style.height = `${cell * rows}px`;
    for (const [c, p] of [[base, pad], [layer, 0]]) {
      const bw = cell * w + p * 2, bh = cell * rows + p * 2;
      c.width = Math.round(bw * dpr); c.height = Math.round(bh * dpr);
      c.style.cssText = `left:${-p}px;top:${-p}px;width:${bw}px;height:${bh}px`;
    }
    paintBase(pad);
    repaint();
  }
  // Straight away rather than next frame, so a resized board never flashes empty.
  function repaint() { if (cell) paint([0, 0, w, rows]); }

  const box = () => rect ??= el.getBoundingClientRect();
  function cellAt(clientX, clientY) {
    if (!cell) return null;
    const r = box(), dragging = !!game.active, slack = dragging ? Infinity : .4;
    let x = (clientX - r.left) / cell, y = (clientY - r.top) / cell;
    if (x < -slack || y < -slack || x > w + slack || y > rows + slack) return null;
    x = Math.min(Math.max(x, 0), w - .001); y = Math.min(Math.max(y, 0), rows - .001);
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    if (isCell(i, j)) return j * w + i;
    if (!dragging) return null;
    // Over a hole: the closest real neighbour.
    const near = [[fx, i - 1, j], [1 - fx, i + 1, j], [fy, i, j - 1], [1 - fy, i, j + 1]].filter(n => isCell(n[1], n[2])).sort((a, b) => a[0] - b[0])[0];
    return near ? near[2] * w + near[1] : null;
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
    el, cellAt, render, pulse, celebrate, finger, resize,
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
