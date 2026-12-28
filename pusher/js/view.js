// Draws the machine with WebGL 2: one draw call for every coin, one for the machine, one for the moving shelf,
// and the same again from the light's point of view for shadows.
import { M as CLASSIC, HALF, MAX, onBoard } from './physics.js';
import { coinTexture, machineArt, pigArt, pigSign, PART, PIG_PART } from './art.js';

const LIGHT = norm([-.34, -.42, 1]);
const SHADOW = 2048;
function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const LOOK = `
uniform highp sampler2DShadow uShade; uniform vec3 uEye; uniform vec3 uSun;
// The arcade around the machine, as seen in shiny metal: a warm ceiling, two strip lights and a coloured glow.
vec3 room(vec3 d, float rough) {
  vec3 c = mix(vec3(.10,.07,.07), vec3(.50,.43,.38), smoothstep(-.5, .9, d.z));
  float e = .05 + rough * .5;
  float a = smoothstep(e, 0., abs(d.y + .42)) * smoothstep(.95 + e, .5, abs(d.x)) * step(0., d.z);
  float b = smoothstep(e, 0., abs(d.y - .30)) * smoothstep(.95 + e, .5, abs(d.x)) * step(0., d.z);
  c += (vec3(2.6,2.2,1.75) * a + vec3(1.2,1.25,1.4) * b) * .13 / e * (.35 + e);
  c += vec3(.35,.10,.12) * smoothstep(.3, 1., -d.x) + vec3(.06,.20,.24) * smoothstep(.3, 1., d.x);
  return c;
}
float sun(vec4 s) {
  vec3 p = s.xyz; float t = 1.1 / ${SHADOW}.;
  float v = texture(uShade, p) * 2.;
  v += texture(uShade, p + vec3(t, t * .4, 0.)) + texture(uShade, p + vec3(-t, -t * .4, 0.));
  v += texture(uShade, p + vec3(t * .4, -t, 0.)) + texture(uShade, p + vec3(-t * .4, t, 0.));
  return v / 6.;
}
vec3 finish(vec3 c) { c *= .62; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;
const COIN_V = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
layout(location=2) in vec3 iPos; layout(location=3) in vec4 iRot; layout(location=4) in float iAge;
uniform mat4 uView, uShadow;
out vec3 vPos, vNor, vX, vY; out vec2 vUv; out vec4 vSh; out float vAge; flat out float vSide;
vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vPos = iPos + turn(iRot, aPos); vNor = turn(iRot, aNor);
  vX = turn(iRot, vec3(1,0,0)); vY = turn(iRot, vec3(0,1,0));
  vSide = aPos.z < 0. ? 1. : 0.;
  vUv = vec2((aPos.x * (vSide > .5 ? -1. : 1.) * .5 + .5) * .5 + vSide * .5, .5 - aPos.y * .5);
  vAge = iAge;
  vSh = uShadow * vec4(vPos + vNor * .035, 1.);
  gl_Position = uView * vec4(vPos, 1.);
}`;
const COIN_F = `#version 300 es
precision highp float;
in vec3 vPos, vNor, vX, vY; in vec2 vUv; in vec4 vSh; in float vAge; flat in float vSide;
uniform sampler2D uFace; out vec4 o; ${LOOK}
void main() {
  vec3 t = texture(uFace, vUv).xyz;
  vec3 n = normalize(vNor);
  float flat_ = smoothstep(.8, .98, abs(dot(n, normalize(cross(vX, vY)))));
  vec2 s = (t.xy * 2. - 1.) * flat_;
  n = normalize(n + (vSide > .5 ? -vX : vX) * s.x * .95 + vY * s.y * .95);
  vec3 v = normalize(uEye - vPos), r = reflect(-v, n);
  float worn = mix(.55, 1., t.z);                       // dirt gathers in the low parts
  float age = clamp(vAge + (1. - t.z) * .25 * flat_, 0., 1.);
  vec3 f0 = mix(vec3(1.,.44,.22), vec3(.42,.19,.10), age) * worn;
  float rough = mix(.22, .6, age), lit = sun(vSh);
  float fr = pow(1. - max(dot(n, v), 0.), 5.);
  vec3 h = normalize(uSun + v);
  float g = pow(max(dot(n, h), 0.), mix(90., 16., age)) * mix(2.6, .5, age);
  vec3 c = room(r, rough) * mix(f0, vec3(1.), fr * .35) * (.42 + .58 * lit);
  c += f0 * max(dot(n, uSun), 0.) * lit * (.62 + g);
  o = vec4(finish(c), 1.);
}`;
const BOX_V = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aUv;
uniform mat4 uView, uShadow; uniform float uSlide;
out vec3 vPos, vNor; out vec4 vCol, vSh; out vec2 vUv;
void main() {
  vPos = aPos + vec3(0., uSlide, 0.); vNor = aNor; vCol = aCol; vUv = aUv;
  vSh = uShadow * vec4(vPos + aNor * .05, 1.);
  gl_Position = uView * vec4(vPos, 1.);
}`;
const BOX_F = `#version 300 es
precision highp float;
in vec3 vPos, vNor; in vec4 vCol, vSh; in vec2 vUv;
uniform sampler2D uArt; uniform float uFront; out vec4 o; ${LOOK}
void main() {
  vec3 n = normalize(vNor), v = normalize(uEye - vPos);
  float lit = sun(vSh) * max(dot(n, uSun), 0.);
  vec3 base = vCol.rgb; float kind = vCol.a;             // 0 paint, 1 metal, 2 picture, 3 lit picture
  if (kind > 1.5 && kind < 3.5) { base = texture(uArt, vUv).rgb; base *= base; }
  vec3 c;
  if (kind > .5 && kind < 1.5) {
    float grain = fract(sin(floor(vPos.x * 38.) * 12.99) * 43758.5) - .5;
    vec3 m = normalize(n + vec3(grain * .05, 0., 0.));
    c = base * (room(reflect(-v, m), .55) * (.40 + .60 * sun(vSh)) + lit * .55);
  } else {
    c = base * (.40 + .85 * lit + (kind > 2.5 ? .7 : 0.));
    c += room(reflect(-v, n), .35) * .05;
  }
  if (vPos.y > uFront) c *= smoothstep(-5.5, .3, vPos.z) * .92 + .08;   // the drop below the edge is dark
  o = vec4(finish(c), 1.);
  if (kind > 3.5) o = vec4(finish(room(reflect(-v, n), .3) + .25), .10 + .5 * pow(1. - abs(dot(n, v)), 3.));   // clear plastic
}`;
const NONE_F = `#version 300 es
precision mediump float; void main() {}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getShaderInfoLog(gl.getAttachedShaders(p)[1]) || 'shader');
  const u = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}

// A coin turned on a lathe: flat face, rounded shoulder, side.
function coinMesh() {
  const N = 30, prof = [[0, 1, 0], [.93, 1, 0], [.962, 1, .25], [.99, .72, .8], [1, .35, 1]], v = [], ix = [];
  const rings = [...prof.map(([r, z, o]) => [r, z * HALF, o, 1]), ...prof.map(([r, z, o]) => [r, -z * HALF, o, -1]).reverse()];
  for (const [r, z, out, s] of rings) for (let i = 0; i <= N; i++) {
    const a = i / N * 2 * Math.PI, up = Math.sqrt(1 - out * out) * s;
    v.push(r * Math.cos(a), r * Math.sin(a), z, out * Math.cos(a), out * Math.sin(a), up);
  }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) {
    const a = k * (N + 1) + i, b = a + N + 1;
    ix.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}

const SIGN = 6.4;      // height of the sign
const RED = [.30, .035, .055], CREAM = [.80, .62, .36], DARK = [.035, .03, .045], STEEL = [.36, .37, .41], CHROME = [.95, .95, 1], TEAL = [.03, .13, .15];
function mesher() {
  const v = [];
  // Corners go round anticlockwise as seen from the front.
  const quad = (a, b, c, d, col, kind = 0, part = null) => {
    const n = norm(cross(b.map((x, i) => x - a[i]), d.map((x, i) => x - a[i])));
    const [u, w, U, W] = part || [0, 0, 0, 0], uv = [[u, w + W], [u + U, w + W], [u + U, w], [u, w]], p = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) v.push(...p[i], ...n, ...col, kind, ...uv[i]);
  };
  const box = (x0, x1, y0, y1, z0, z1, col, kind = 0, top = col, topKind = kind) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], top, topKind);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, kind);
    quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col, kind);
    quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col, kind);
  };
  return { v, quad, box };
}
/** The PIGGIES machine's own parts: lane walls, what is under the clear tray, the sign, and the slots at the front. */
function topAndSlots(M, quad, box) {
  const W = M.halfW, G = W + M.gutterW + 2.6, { low, high } = M.top, F = -M.frontY - .6;
  for (const p of M.pegs) if (p.to) {
    const a = onBoard(p.s), b = onBoard(p.to), c = onBoard(p.s, M.glass + .1), d = onBoard(p.to, M.glass + .1), l = p.x - p.r, r = p.x + p.r;
    quad([l, c.y, c.z], [r, c.y, c.z], [r, d.y, d.z], [l, d.y, d.z], CREAM);
    quad([l, a.y, a.z], [l, c.y, c.z], [l, d.y, d.z], [l, b.y, b.z], CREAM);
    quad([r, c.y, c.z], [r, a.y, a.z], [r, b.y, b.z], [r, d.y, d.z], CREAM);
    quad([l, b.y, b.z], [l, d.y, d.z], [r, d.y, d.z], [r, b.y, b.z], CREAM);
  }
  quad([-W, low[0], low[1] - .1], [W, low[0], low[1] - .1], [W, high[0], high[1] - 1], [-W, high[0], high[1] - 1], TEAL);
  quad([-G, high[0], high[1] + SIGN], [G, high[0], high[1] + SIGN], [G, high[0] + 1, high[1] + 22], [-G, high[0] + 1, high[1] + 22], DARK);
  // A sloping front with three slots.
  const { y, z, dy, dz } = CONSOLE, at = (t, up) => [y + dy * t + up * .4, z + dz * t + up];
  quad([-G, ...at(1, 0)], [G, ...at(1, 0)], [G, ...at(0, 0)], [-G, ...at(0, 0)], RED);
  quad([-G, ...at(1, 0).map((v, i) => v - i * 14)], [G, ...at(1, 0).map((v, i) => v - i * 14)], [G, ...at(1, 0)], [-G, ...at(1, 0)], DARK);
  for (const x of M.slots) {
    const plate = (w, a, b, up, col, kind) => quad([x - w, ...at(b, up)], [x + w, ...at(b, up)], [x + w, ...at(a, up)], [x - w, ...at(a, up)], col, kind);
    plate(PLATE, .1, .9, .04, CREAM, 0); plate(PLATE - .25, .14, .86, .06, CHROME, 1); plate(1.3, .46, .54, .08, [0, 0, 0], 0);
  }
}
/** The sloping front the slots are in: its top edge, and how it runs down towards the player. */
const PLATE = 2.9;                                     // half the width of a slot's plate
const CONSOLE = { y: -3.6, z: -2.4, dy: -5.4, dz: -2.4 };
function signMesh(M) {
  const { v, quad } = mesher(), W = M.halfW, [y, z] = M.top.high;
  quad([-W, y, z - 1], [W, y, z - 1], [W, y, z + SIGN], [-W, y, z + SIGN], RED, 3, [0, 0, 1, 1]);
  return new Float32Array(v);
}
function machineMesh(M) {
  const PARTS = M.top ? PIG_PART : PART;
  const { v, quad, box } = mesher(), W = M.halfW, G = W + M.gutterW, F = -M.frontY, B = M.back, end = topOf(M);
  const Y = M.rampY, Z = M.rampZ;
  quad([-W, Y, 0], [W, Y, 0], [W, B, 0], [-W, B, 0], STEEL, 1);
  quad([-W, 0, Z], [W, 0, Z], [W, Y, 0], [-W, Y, 0], STEEL, 1);
  quad([-W, 0, -7], [W, 0, -7], [W, 0, Z - .14], [-W, 0, Z - .14], TEAL);
  quad([-W, 0, Z - .14], [W, 0, Z - .14], [W, 0, Z], [-W, 0, Z], CHROME, 1);
  for (const s of [-1, 1]) quad(...(s > 0 ? [[W, 0, 0], [W, Y, 0], [W, Y, 0], [W, 0, Z]] : [[-W, Y, 0], [-W, 0, 0], [-W, 0, Z], [-W, Y, 0]]), DARK);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -G : W, x1 = s < 0 ? -W : G;
    // the side of the bed, and the slot coins are lost down
    const p = [[s * W, 0, -7], [s * W, M.gutterY, -7], [s * W, M.gutterY, 0], [s * W, 0, 0]];
    quad(...(s > 0 ? p : [p[1], p[0], p[3], p[2]]), DARK);
    const q = [[s * G, M.gutterY, -7], [s * G, F, -7], [s * G, F, 1.7], [s * G, M.gutterY, 1.7]];
    quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), RED);
    quad([x0, M.gutterY, -7], [x1, M.gutterY, -7], [x1, M.gutterY, 1.7], [x0, M.gutterY, 1.7], RED);
    box(x0, x1, M.gutterY, B, -1, 1.7, RED);
    box(s < 0 ? -W - .28 : W, s < 0 ? -W : W + .28, M.gutterY, B, 1.7, 1.86, CREAM);
    // outside of the cabinet, and panels beside the sloping board
    box(s < 0 ? -G - 2.6 : G, s < 0 ? -G : G + 2.6, F - .6, B, -22, 1.7, RED);
    box(s < 0 ? -G - 2.6 : W, s < 0 ? -W : G + 2.6, B, end.y + 1, -1, end.z + SIGN + 1, RED);
    box(s < 0 ? -W - .28 : W, s < 0 ? -W : W + .28, B - .12, B, 1.7, end.z + SIGN + 1, CREAM);
  }
  quad([-W, B, 0], [W, B, 0], [W, B, M.lipZ - .1], [-W, B, M.lipZ - .1], DARK);
  quad([-W, B - .02, M.lipZ - .1], [W, B - .02, M.lipZ - .1], [W, B, M.lipZ], [-W, B, M.lipZ], CHROME, 1);
  quad([-W, B, M.lipZ], [W, B, M.lipZ], [W, end.y, end.z], [-W, end.y, end.z], DARK, 2, PARTS.board);
  if (M.top) {
    topAndSlots(M, quad, box);
  } else {
    // where coins go in
    const a = onBoard(M.boardLen - .05, .9), b = onBoard(M.boardLen + .5, .9), c = onBoard(M.boardLen - .05);
    quad([-W, a.y, a.z], [W, a.y, a.z], [W, b.y, b.z], [-W, b.y, b.z], CHROME, 1);
    quad([-W, c.y, c.z], [W, c.y, c.z], [W, a.y, a.z], [-W, a.y, a.z], DARK);
    quad([-W, b.y, b.z], [W, b.y, b.z], [W, b.y, b.z + SIGN], [-W, b.y, b.z + SIGN], RED, 3, PART.sign);
    quad([-G - 2.6, b.y, b.z + SIGN], [G + 2.6, b.y, b.z + SIGN], [G + 2.6, b.y + 1, b.z + 22], [-G - 2.6, b.y + 1, b.z + 22], DARK);
  }
  // The panel in front, that won coins drop behind.
  box(-G, G, F - .6, F, -22, -2.4, RED, 0, CREAM);
  for (const p of M.pegs) {
    if (p.to) continue;
    const P = onBoard(p.s), Q = onBoard(p.s, M.glass + .1), r = p.r ?? M.pegR, up = [0, Math.sin(M.lean), Math.cos(M.lean)], cap = [];
    for (let i = 0; i < 10; i++) {
      const at = k => { const t = k / 10 * 2 * Math.PI, u = r * Math.sin(t); return [p.x + r * Math.cos(t), up[1] * u, up[2] * u]; };
      const A = at(i), C = at(i + 1), on = (o, q) => [q[0], q[1] + o.y, q[2] + o.z];
      quad(on(Q, A), on(P, A), on(P, C), on(Q, C), CHROME, 1);
      cap.push(on(Q, A));
    }
    for (let i = 1; i < 8; i += 2) quad(cap[0], cap[i], cap[i + 1], cap[i + 2] || cap[9], CHROME, 1);
  }
  return new Float32Array(v);
}
/** The highest, furthest back part of the machine that is not the sign. */
const topOf = M => M.top ? { y: M.top.high[0], z: M.top.high[1] } : onBoard(M.boardLen);
/** The clear tray at the top and the lip that turns coins down behind the glass. */
function clearMesh(M) {
  const { v, quad } = mesher(), W = M.halfW, { low, high, lipLow, lipHigh } = M.top;
  quad([-W, ...low], [W, ...low], [W, ...high], [-W, ...high], CHROME, 4);
  quad([-W, ...lipLow], [W, ...lipLow], [W, ...lipHigh], [-W, ...lipHigh], CHROME, 4);
  return new Float32Array(v);
}
/** Each letter behind its lane, unlit then lit. */
function letterMesh(M) {
  const { v, quad } = mesher(), a = onBoard(M.laneS[0], .012), b = onBoard(M.laneS[1], .012);
  for (const l of M.lanes) if (l.letter >= 0) for (const lit of [0, 1])
    quad([l.from, a.y, a.z], [l.to, a.y, a.z], [l.to, b.y, b.z], [l.from, b.y, b.z], DARK, lit ? 3 : 2, PIG_PART.letter(l.letter, lit));
  return new Float32Array(v);
}
function shelfMesh(M) {
  const { v, quad } = mesher(), W = M.halfW - .02, Z = M.shelfZ;
  quad([-W, 0, Z], [W, 0, Z], [W, 11, Z], [-W, 11, Z], STEEL, 1);
  quad([-W, 0, .03], [W, 0, .03], [W, 0, Z - .07], [-W, 0, Z - .07], RED, 2, (M.top ? PIG_PART : PART).shelf);
  quad([-W, -.01, Z - .09], [W, -.01, Z - .09], [W, -.01, Z], [-W, -.01, Z], CHROME, 1);
  return new Float32Array(v);
}

function lightMatrix(M) {
  const f = LIGHT.map(x => -x), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const x1 = M.halfW + 2.4, b = M.back, end = topOf(M);
  for (const x of [-x1, x1]) for (const [y, z] of [[-3.4, -5], [-3.4, 2], [b, -1], [b, 3], [end.y, end.z + 1]]) {
    [r, u, f].forEach((a, i) => { const d = dot(a, [x, y, z]); lo[i] = Math.min(lo[i], d); hi[i] = Math.max(hi[i], d); });
  }
  const m = new Float32Array(16), rows = [r, u, f];
  rows.forEach((a, i) => { const k = 2 / (hi[i] - lo[i]); m[i] = a[0] * k; m[4 + i] = a[1] * k; m[8 + i] = a[2] * k; m[12 + i] = -(hi[i] + lo[i]) / (hi[i] - lo[i]); });
  m[15] = 1;
  return m;
}

export function createView(canvas, M = CLASSIC) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const coin = program(gl, COIN_V, COIN_F), box = program(gl, BOX_V, BOX_F);
  const coinS = program(gl, COIN_V, NONE_F), boxS = program(gl, BOX_V, NONE_F);
  const F = 4, buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const attr = (i, n, stride, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * F, off * F); if (div) gl.vertexAttribDivisor(i, div); };

  const cm = coinMesh(), coins = gl.createVertexArray();
  gl.bindVertexArray(coins);
  buffer(cm.v); attr(0, 3, 6, 0); attr(1, 3, 6, 3);
  buffer(cm.ix, gl.ELEMENT_ARRAY_BUFFER);
  const inst = new Float32Array((MAX + 1) * 8), instB = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instB); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  attr(2, 3, 8, 0, 1); attr(3, 4, 8, 3, 1); attr(4, 1, 8, 7, 1);
  const solid = data => {
    const a = gl.createVertexArray(); gl.bindVertexArray(a); buffer(data);
    attr(0, 3, 12, 0); attr(1, 3, 12, 3); attr(2, 4, 12, 6); attr(3, 2, 12, 10);
    return { a, n: data.length / 12 };
  };
  const machine = solid(machineMesh(M)), shelf = solid(shelfMesh(M)), clear = M.top && solid(clearMesh(M)), letters = M.top && solid(letterMesh(M)), sign = M.top && solid(signMesh(M));
  gl.bindVertexArray(null);

  const texture = (unit, put) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); put();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const af = gl.getExtension('EXT_texture_filter_anisotropic');
    if (af) gl.texParameteri(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  };
  const face = coinTexture();
  texture(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, face.width, face.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, face.data));
  texture(1, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, M.top ? pigArt([...'PIGGIES']) : machineArt()));
  if (M.top) texture(3, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pigSign(0)));
  gl.activeTexture(gl.TEXTURE2);
  const depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);

  const toLight = lightMatrix(M), toShade = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) toShade[c * 4 + r] = r < 3 ? toLight[c * 4 + r] * .5 + toLight[c * 4 + 3] * .5 : toLight[c * 4 + r];
  const view = new Float32Array(16);
  let eye = [0, 0, 0], cam = null, rect = { left: 0, top: 0, width: 1, height: 1 };

  for (const [prog, tex] of [[coin, 'uFace'], [box, 'uArt']]) {
    gl.useProgram(prog.p); gl.uniform1i(prog.u[tex], tex === 'uFace' ? 0 : 1); gl.uniform1i(prog.u.uShade, 2);
    gl.uniform3fv(prog.u.uSun, LIGHT); gl.uniformMatrix4fv(prog.u.uShadow, false, toShade);
  }
  gl.useProgram(box.p); gl.uniform1f(box.u.uFront, M.top ? -M.frontY - .1 : -1e3);
  gl.enable(gl.DEPTH_TEST);

  /** Fit the machine between the bars at the top and bottom of the screen. */
  function resize(padTop = 0, padBottom = 0) {
    rect = canvas.getBoundingClientRect();
    const w = rect.width, h = rect.height, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const k = Math.max(0, Math.min(1, (w / (h - padTop - padBottom) - .55) / .5));
    const tall = Math.max(0, Math.min(1, (.62 - w / (h - padTop - padBottom)) / .12));   // look down more steeply to fill a tall screen
    const tilt = (57 + 9 * tall - 10 * k) * Math.PI / 180, dist = 66;
    const target = [0, 10, 1], back = [0, -Math.cos(tilt), Math.sin(tilt)];
    eye = target.map((t, i) => t + back[i] * dist);
    const f = back.map(x => -x), r = [1, 0, 0], u = cross(r, f);
    const at = p => { const d = p.map((x, i) => x - eye[i]), z = dot(d, f); return [dot(d, r) / z, dot(d, u) / z]; };
    const end = topOf(M), top = M.top ? end : onBoard(M.boardLen + .5);
    // On wide screens the bars sit either side of the sign, so show all of it. Tall ones have the room already.
    const sign = k > .3; if (sign) padTop = 6;
    let maxX = 0, lo = 1e9, hi = -1e9;
    const low = M.top ? [0, CONSOLE.y + CONSOLE.dy, CONSOLE.z + CONSOLE.dz] : [0, -M.frontY, -3.2];
    for (const p of [[M.halfW + 1.15, 0, 0], [M.halfW + .3, top.y, top.z], [0, top.y, top.z + (sign || M.top ? SIGN : 1.2)], low]) {
      const [x, y] = at(p); maxX = Math.max(maxX, x); lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    const s = Math.min(w / 2 / maxX, (h - padTop - padBottom) / (hi - lo));   // pixels for one unit at distance 1
    const sx = 2 * s / w, sy = 2 * s / h;
    // On a screen with room to spare the sign goes just under the bar and the rest is left at the bottom.
    const mid = (padBottom + (h - padTop)) / 2 / h * 2 - 1, room = 1 - (padTop + 8) / h * 2 - at([0, top.y, top.z + SIGN])[1] * sy;
    const oy = Math.max(mid - (hi + lo) / 2 * sy, room);
    const near = 25, far = 125, A = (far + near) / (far - near), B = -2 * far * near / (far - near);
    // clip = [sx * X, sy * Y + oy * Z, A * Z + B, Z] with X, Y, Z measured from the eye
    const put = (row, v, d) => { view[row] = v[0]; view[4 + row] = v[1]; view[8 + row] = v[2]; view[12 + row] = d - dot(v, eye); };
    put(0, r.map(x => x * sx), 0);
    put(1, u.map((x, i) => x * sy + f[i] * oy), 0);
    put(2, f.map(x => x * A), B);
    put(3, f, 0);
    cam = { r, u, f, sx, sy, oy };
  }

  /** Which way across the slot is under this point of the screen? */
  function aim(clientX, p = onBoard(M.boardLen - 1)) {
    const nx = (clientX - rect.left) / rect.width * 2 - 1;
    const z = dot([0 - eye[0], p.y - eye[1], p.z - eye[2]], cam.f);
    return nx * z / cam.sx;
  }

  function draw(w, held, lit) {
    let n = 0;
    const put = (x, y, z, a, b, c, d, id) => {
      const o = n++ * 8;
      inst[o] = x; inst[o + 1] = y; inst[o + 2] = z; inst[o + 3] = a; inst[o + 4] = b; inst[o + 5] = c; inst[o + 6] = d;
      inst[o + 7] = (id * 0.61803) % 1 * .95;
    };
    for (let k = 0; k < w.count; k++) { const i = w.order[k]; const p = i * 4; put(w.pos[p], w.pos[p + 1], w.pos[p + 2], w.rot[p], w.rot[p + 1], w.rot[p + 2], w.rot[p + 3], i); }
    if (held) put(held.x, held.y, held.z, ...held.q, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, n * 8);

    const scene = (c, b, m) => {
      gl.useProgram(b.p); gl.uniformMatrix4fv(b.u.uView, false, m);
      gl.uniform1f(b.u.uSlide, 0); gl.bindVertexArray(machine.a); gl.drawArrays(gl.TRIANGLES, 0, machine.n);
      gl.uniform1f(b.u.uSlide, w.shelfY); gl.bindVertexArray(shelf.a); gl.drawArrays(gl.TRIANGLES, 0, shelf.n);
      gl.useProgram(c.p); gl.uniformMatrix4fv(c.u.uView, false, m);
      gl.bindVertexArray(coins); gl.drawElementsInstanced(gl.TRIANGLES, cm.ix.length, gl.UNSIGNED_SHORT, 0, n);
    };
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    scene(coinS, boxS, toLight);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(.05, .035, .05, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const q of [box, coin]) { gl.useProgram(q.p); gl.uniform3fv(q.u.uEye, eye); }
    scene(coin, box, view);
    if (!clear) return;
    gl.useProgram(box.p); gl.uniform1f(box.u.uSlide, 0);
    gl.bindVertexArray(letters.a);
    for (let i = 0; i < 7; i++) gl.drawArrays(gl.TRIANGLES, (i * 2 + (lit?.[i] ? 1 : 0)) * 6, 6);
    gl.uniform1i(box.u.uArt, 3); gl.bindVertexArray(sign.a); gl.drawArrays(gl.TRIANGLES, 0, sign.n); gl.uniform1i(box.u.uArt, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindVertexArray(clear.a); gl.drawArrays(gl.TRIANGLES, 0, clear.n);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** Which of the machine's slots is under this point of the screen? -1 for none. A little to each side counts, for fingers. */
  function slotAt(clientX, clientY) {
    const on = (x, t) => {
      const d = [x, CONSOLE.y + CONSOLE.dy * t, CONSOLE.z + CONSOLE.dz * t].map((v, i) => v - eye[i]), z = dot(d, cam.f);
      return [rect.left + (dot(d, cam.r) * cam.sx / z + 1) / 2 * rect.width, rect.top + (1 - dot(d, cam.u) * cam.sy / z - cam.oy) / 2 * rect.height];
    };
    return M.slots.findIndex(s => {
      const [l, top] = on(s - PLATE, .1), [r, low] = on(s + PLATE, .9);
      return clientX > l - 8 && clientX < r + 8 && clientY > top - 8 && clientY < low + 8;
    });
  }
  /** Show what the jackpot stands at. */
  function jackpot(n) {
    gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, pigSign(n)); gl.generateMipmap(gl.TEXTURE_2D);
  }
  return { resize, aim, slotAt, jackpot, draw, gl };
}
