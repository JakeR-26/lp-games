// Draws the machine with WebGL 2: one draw call for every coin, one for the machine, one for the moving shelf,
// and the same again from the light's point of view for shadows.
import { M as CLASSIC, HALF, MAX, onBoard } from './physics.js';
import { coinTexture, machineArt, PART } from './art.js';

const LIGHT = norm([-.34, -.42, 1]);
const SHADOW = 2048, SHADOW_LIGHT = 1024, SPARE = 40;       // room for coins that are drawn but are not in the physics
export function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const LOOK = `
uniform highp sampler2DShadow uShade; uniform vec3 uEye; uniform vec3 uSun; uniform vec4 uSpot;
// A round spotlight shining straight down on the coins: across, away, radius and strength. No strength is no light.
vec3 spot(vec3 p) { float d = distance(p.xy, uSpot.xy) / max(uSpot.z, .01); return uSpot.w * vec3(.10, 1., .30) * (smoothstep(1., .86, d) * .7 + 1.8 * smoothstep(.14, .05, abs(d - .9)) + .25 * smoothstep(1.7, 1., d)) * step(p.z, 5.); }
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
uniform sampler2D uFace; uniform float uRich; out vec4 o; ${LOOK}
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
  if (uSpot.w > 0.) c += spot(vPos) * (.8 + .5 * max(n.z, 0.));
  c = max(mix(vec3(dot(c, vec3(.3, .6, .1))), c, 1. + uRich), 0.) * mix(vec3(1.), vec3(1.55, 1.08, 1.12), uRich);
  o = vec4(finish(c), 1.);
}`;
const BOX_V = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aUv;
uniform mat4 uView, uShadow; uniform vec3 uAt; uniform vec4 uTurn;   // where a moving part is, and how it is turned: all noughts is not at all
out vec3 vPos, vNor; out vec4 vCol, vSh; out vec2 vUv;
vec3 turn(vec3 v) { return v + 2. * cross(uTurn.xyz, cross(uTurn.xyz, v) + uTurn.w * v); }
void main() {
  vPos = turn(aPos) + uAt; vNor = turn(aNor); vCol = aCol; vUv = aUv;
  vSh = uShadow * vec4(vPos + vNor * .05, 1.);
  gl_Position = uView * vec4(vPos, 1.);
}`;
const BOX_F = `#version 300 es
precision highp float;
in vec3 vPos, vNor; in vec4 vCol, vSh; in vec2 vUv;
uniform sampler2D uArt; uniform float uFront, uTime, uPace; uniform vec4 uTint, uTile; out vec4 o; ${LOOK}
/** How bright bulb number i is: every third one, moving along. */
float chase(float i) { return i < 0. ? 1. : smoothstep(.0, .25, 1. - abs(fract(i / 3. - uTime * uPace) * 3. - 1.)); }
/** The kinds only the cabinets with lights use. */
vec4 bright(float kind, vec3 n, vec3 v) {
  float edge = 1. - abs(dot(n, v));
  if (kind < 4.5) {                                      // clear plastic
    if (vCol.r > 1.) return vec4(.93, .98, 1., vCol.g);     // a cut edge of it, which catches the light
    if (vCol.r > 0.) {                                    // a big sheet, with soft slanting reflections across it
      float x = vPos.x + vPos.z * 1.1, soft = smoothstep(-8.5, -7., x) * smoothstep(-3., -5.5, x) + .7 * smoothstep(-2.4, -1.9, x) * smoothstep(-.9, -1.6, x) + .8 * smoothstep(6., 8., x) * smoothstep(12., 10., x);
      return vec4(.84, .94, 1., .10 + .17 * soft + .05 * smoothstep(2., 5.5, vPos.z));
    }
    float streak = smoothstep(.35, .5, fract((vPos.x + vPos.z * .7) * .09)) * smoothstep(.75, .6, fract((vPos.x + vPos.z * .7) * .09));
    return vec4(.80, .93, 1., .07 + .10 * streak + .4 * edge * edge * edge);
  }
  if (kind < 5.5) {                                      // bulb
    float b = chase(vUv.x), face = max(dot(n, v), 0.);
    vec3 c = mix(vec3(.62, .22, .10), mix(vec3(1., .72, .20), vec3(1., .98, .82), face * face), b);
    return vec4(c + pow(max(dot(reflect(-v, n), uSun), 0.), 20.) * .6, 1.);
  }
  if (kind < 6.5) {                                      // the light round a bulb, a letter or a slot
    float d = max(0., 1. - length(vUv)), a = d * d;
    if (vCol.g > .5) return vec4(1., .85, .45, a * (.10 + .34 * pow(.5 + .5 * sin(uTime * 3. - vCol.r * 1.1), 3.)));
    return vec4(1., .66, .25, a * (vCol.r < 0. ? .30 : .62) * chase(vCol.r));
  }
  if (kind < 7.5) {                                      // glossy paint
    float lit = sun(vSh) * max(dot(n, uSun), 0.);
    vec3 c = vCol.rgb * (.62 + .75 * lit) + room(reflect(-v, n), .12) * (.05 + .55 * edge * edge * edge);
    return vec4(finish(c * 1.35), 1.);
  }
  if (kind < 8.5) {                                      // a strip of light
    float t = .5 + .5 * sin((vPos.x + vPos.y + vPos.z) * .28 - uTime * 2.2);
    return vec4(mix(vec3(.25, .95, 1.), vec3(1., .92, .35), t) * (.86 + .14 * max(dot(n, v), 0.)), 1.);
  }
  if (kind < 9.5) {                                      // a bright print behind gloss
    vec4 t = texture(uArt, vUv);
    float lit = vPos.y < uFront ? 1. : sun(vSh) * smoothstep(-.1, .6, dot(n, uSun));   // the front has its own light
    return vec4(t.rgb * (.70 + .34 * lit) + room(reflect(-v, n), .2) * .035, t.a);
  }
  if (kind > 10.5) {                                     // a square of the board lit up from behind: its own picture, brighter, and a glow spilling round it
    vec2 q = abs(vUv) - .56; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .07, in_ = smoothstep(.015, -.015, d) * step(.0001, uTile.z);
    if (uTile.z < 0.) return uTint;
    vec3 own = texture(uArt, uTile.xy + vec2(vUv.x, vUv.y) / .645 * uTile.zw).rgb;
    vec3 glow = uTint.rgb * exp(-max(d, 0.) * 8.) * smoothstep(1., .7, max(abs(vUv.x), abs(vUv.y))) * .8;
    return vec4(mix(glow, own * 1.3 + uTint.rgb * .22, in_) * uTint.a, in_ * uTint.a);          // colours here are already multiplied by how solid they are
  }
  vec2 g = vPos.xz * .11, cell = floor(g); float h = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5), q = fract(h * 57.3);   // lights far off across the arcade
  vec3 far = mix(vec3(.05, .015, .12), vec3(.17, .03, .24), smoothstep(-30., 50., vPos.z));
  float dot_ = smoothstep(.10 + .22 * q, .05 + .20 * q, length(fract(g) - .5 - .2 * (vec2(h, q) - .5)));
  return vec4(far + dot_ * step(.35, h) * .22 * (h < .6 ? vec3(1., .3, .6) : h < .8 ? vec3(.3, .8, 1.) : vec3(1., .7, .3)), 1.);
}
void main() {
  vec3 n = normalize(vNor), v = normalize(uEye - vPos);
  vec3 base = vCol.rgb; float kind = vCol.a;             // 0 paint, 1 metal, 2 picture, 3 lit picture, and see bright()
  if (kind > 3.5) { o = bright(kind, n, v); return; }
  if (uPace > 0. && kind > 2.5) { o = vec4(texture(uArt, vUv).rgb, 1.); return; }
  float lit = sun(vSh) * max(dot(n, uSun), 0.);
  if (kind > 1.5) { base = texture(uArt, vUv).rgb; base *= base; }
  vec3 c;
  if (kind > .5 && kind < 1.5) {
    float grain = fract(sin(floor(vPos.x * 38.) * 12.99) * 43758.5) - .5;
    vec3 m = normalize(n + vec3(grain * .05, 0., 0.));
    c = base * (room(reflect(-v, m), .55) * (.40 + .60 * sun(vSh)) + lit * .55);
  } else {
    c = base * (.40 + .85 * lit + (kind > 2.5 ? .7 : 0.));
    c += room(reflect(-v, n), .35) * .05;
  }
  if (uSpot.w > 0. && n.z > .5) c += spot(vPos);
  if (vPos.y > uFront) c *= smoothstep(-5.5, .3, vPos.z) * .92 + .08;   // the drop below the edge is dark
  o = vec4(finish(c), 1.);
}`;
const NONE_F = `#version 300 es
precision mediump float; void main() {}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const x = gl.createShader(t); if (!x) throw new Error('webgl2 lost'); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x);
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
export function mesher() {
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
  const tri = (a, b, c, kind, uv) => {
    const n = norm(cross(b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])));
    [a, b, c].forEach((p, i) => v.push(...p, ...n, 0, 0, 0, kind, ...uv[i]));
  };
  return { v, quad, box, tri };
}
function machineMesh(M) {
  const { v, quad, box } = mesher(), W = M.halfW, G = W + M.gutterW, F = -M.frontY, B = M.back, end = onBoard(M.boardLen);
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
  quad([-W, B, M.lipZ], [W, B, M.lipZ], [W, end.y, end.z], [-W, end.y, end.z], DARK, 2, PART.board);
  // where coins go in
  const a = onBoard(M.boardLen - .05, .9), b = onBoard(M.boardLen + .5, .9), c = onBoard(M.boardLen - .05);
  quad([-W, a.y, a.z], [W, a.y, a.z], [W, b.y, b.z], [-W, b.y, b.z], CHROME, 1);
  quad([-W, c.y, c.z], [W, c.y, c.z], [W, a.y, a.z], [-W, a.y, a.z], DARK);
  quad([-W, b.y, b.z], [W, b.y, b.z], [W, b.y, b.z + SIGN], [-W, b.y, b.z + SIGN], RED, 3, PART.sign);
  quad([-G - 2.6, b.y, b.z + SIGN], [G + 2.6, b.y, b.z + SIGN], [G + 2.6, b.y + 1, b.z + 22], [-G - 2.6, b.y + 1, b.z + 22], DARK);
  // The panel in front, that won coins drop behind.
  box(-G, G, F - .6, F, -22, -2.4, RED, 0, CREAM);
  for (const p of M.pegs) {
    const P = onBoard(p.s), Q = onBoard(p.s, M.glass + .1), r = M.pegR, up = [0, Math.sin(M.lean), Math.cos(M.lean)], cap = [];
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
function shelfMesh(M) {
  const { v, quad } = mesher(), W = M.halfW - .02, Z = M.shelfZ;
  quad([-W, 0, Z], [W, 0, Z], [W, 11, Z], [-W, 11, Z], STEEL, 1);
  quad([-W, 0, .03], [W, 0, .03], [W, 0, Z - .07], [-W, 0, Z - .07], RED, 2, PART.shelf);
  quad([-W, -.01, Z - .09], [W, -.01, Z - .09], [W, -.01, Z], [-W, -.01, Z], CHROME, 1);
  return new Float32Array(v);
}

function lightMatrix(M) {
  const f = LIGHT.map(x => -x), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const x1 = Math.max(M.halfW, M.boardW ?? 0) + 2.4, b = M.back, end = topOf(M);
  for (const x of [-x1, x1]) for (const [y, z] of [[-M.frontY - .4, M.trayZ ?? -5], [-M.frontY - .4, 2], [b, -1], [b, 3], [end.y, end.z + 1]]) {
    [r, u, f].forEach((a, i) => { const d = dot(a, [x, y, z]); lo[i] = Math.min(lo[i], d); hi[i] = Math.max(hi[i], d); });
  }
  const m = new Float32Array(16), rows = [r, u, f];
  rows.forEach((a, i) => { const k = 2 / (hi[i] - lo[i]); m[i] = a[0] * k; m[4 + i] = a[1] * k; m[8 + i] = a[2] * k; m[12 + i] = -(hi[i] + lo[i]) / (hi[i] - lo[i]); });
  m[15] = 1;
  return m;
}

/** Give back a picture's memory once the graphics chip has it. Safari only allows so much for all of them, and is slow to notice that one is finished with. */
const drop = c => { c.width = c.height = 0; };
/** Throws an error that says what went wrong if the machine cannot be drawn. light uses less memory: no smoothed edges, a smaller picture and softer shadows. tidy gives memory back as soon as it can. look is a cabinet with its own shapes, pictures and lights (see piggies-cabinet.js); without one it is the plain machine. */
export function createView(canvas, M = CLASSIC, look = null, { light = false, tidy = false } = {}) {
  let why = '';                           // what the browser says when it will not give us a drawing surface
  canvas.addEventListener('webglcontextcreationerror', e => { why = e.statusMessage; }, { once: true });
  const gl = canvas.getContext('webgl2', light ? { antialias: false, alpha: false } : { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error(`no webgl2 ${why}`);
  if (gl.isContextLost()) throw new Error('webgl2 lost at start');
  const shadow = light ? SHADOW_LIGHT : SHADOW;
  const coin = program(gl, COIN_V, COIN_F), box = program(gl, BOX_V, BOX_F);
  const coinS = program(gl, COIN_V, NONE_F), boxS = program(gl, BOX_V, NONE_F);
  const F = 4, buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const attr = (i, n, stride, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * F, off * F); if (div) gl.vertexAttribDivisor(i, div); };

  const cm = coinMesh(), coins = gl.createVertexArray();
  gl.bindVertexArray(coins);
  buffer(cm.v); attr(0, 3, 6, 0); attr(1, 3, 6, 3);
  buffer(cm.ix, gl.ELEMENT_ARRAY_BUFFER);
  const inst = new Float32Array((MAX + SPARE) * 8), instB = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instB); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  attr(2, 3, 8, 0, 1); attr(3, 4, 8, 3, 1); attr(4, 1, 8, 7, 1);
  const solid = data => {
    const a = gl.createVertexArray(); gl.bindVertexArray(a); buffer(data);
    attr(0, 3, 12, 0); attr(1, 3, 12, 3); attr(2, 4, 12, 6); attr(3, 2, 12, 10);
    return { a, n: data.length / 12 };
  };
  const make = part => solid(new Float32Array(part));
  const machine = look ? make(look.machine(M)) : solid(machineMesh(M)), shelf = look ? make(look.shelf(M)) : solid(shelfMesh(M));
  let sign, letters, clear, pig, halo, lights, toys;
  const own = look?.setup;                // a cabinet that draws its own moving parts
  if (own) { sign = make(look.sign(M)); const t = look.toys(); toys = { ...make(t.v), parts: t.parts }; }
  else if (look) {
    const h = look.halos(M), t = look.toys();
    sign = make(look.sign(M)); letters = make(look.letters(M)); clear = make(look.clear(M)); pig = make(look.pig(M));
    halo = make(h.v); lights = h.bulbs; toys = { ...make(t.v), parts: t.parts };
  }
  gl.bindVertexArray(null);

  const texture = (unit, put) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); put();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const af = gl.getExtension('EXT_texture_filter_anisotropic');
    if (af) gl.texParameteri(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  };
  const parts = own ? look.setup({ gl, M, make, texture }) : null;
  const face = coinTexture();
  texture(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, face.width, face.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, face.data));
  for (const [unit, art] of look ? [[1, look.art], [3, () => look.signArt(0)], [4, look.toyArt]] : [[1, machineArt]]) {
    const c = art(); texture(unit, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c)); if (tidy) drop(c);
  }
  gl.activeTexture(gl.TEXTURE2);
  const depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadow, shadow);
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
  gl.useProgram(coin.p); gl.uniform1f(coin.u.uRich, look ? .45 : 0);      // brighter copper under all those lights
  gl.useProgram(box.p); gl.uniform1f(box.u.uFront, look ? -M.frontY - .1 : -1e3); gl.uniform1f(box.u.uPace, 0);
  gl.enable(gl.DEPTH_TEST);
  if (gl.isContextLost()) throw new Error('webgl2 lost while loading');
  // Give the memory back at once when the page goes: iPhones are slow to, and refuse new pages when it runs out.
  if (tidy) addEventListener('pagehide', e => { if (!e.persisted) gl.getExtension('WEBGL_lose_context')?.loseContext(); });

  /** Fit the machine between the bars at the top and bottom of the screen. */
  function resize(padTop = 0, padBottom = 0) {
    rect = canvas.getBoundingClientRect();
    const w = rect.width, h = rect.height, dpr = Math.min(devicePixelRatio || 1, light ? 1.5 : 2);
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const k = Math.max(0, Math.min(1, (w / (h - padTop - padBottom) - .55) / .5));
    const tall = Math.max(0, Math.min(1, (.62 - w / (h - padTop - padBottom)) / .12));   // look down more steeply to fill a tall screen
    const tilt = (57 + 9 * tall - 10 * k + (M.frame?.tilt ?? 0)) * Math.PI / 180, dist = 66;
    const target = [0, 10, 1], back = [0, -Math.cos(tilt), Math.sin(tilt)];
    eye = target.map((t, i) => t + back[i] * dist);
    const f = back.map(x => -x), r = [1, 0, 0], u = cross(r, f);
    const at = p => { const d = p.map((x, i) => x - eye[i]), z = dot(d, f); return [dot(d, r) / z, dot(d, u) / z]; };
    const end = topOf(M), top = M.top ? end : onBoard(M.boardLen + .5);
    // On wide screens the bars sit either side of the sign, so show all of it. Tall ones have the room already.
    const sign = k > .6, high = look?.signHeight ?? SIGN; if (sign) padTop = 6;
    let maxX = 0, lo = 1e9, hi = -1e9;
    const C = M.console, low = C ? [0, C.y + C.dy, C.z + C.dz] : [0, -M.frontY, -3.2];
    for (const p of M.frame?.points ?? [[M.halfW + 1.15, 0, 0], [M.halfW + .3, top.y, top.z], [0, top.y, top.z + (sign || M.top ? high : 1.2)], low]) {
      const [x, y] = at(p); maxX = Math.max(maxX, x); lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    const s = Math.min(w / 2 / maxX, (h - padTop - padBottom) / (hi - lo));   // pixels for one unit at distance 1
    const sx = 2 * s / w, sy = 2 * s / h;
    // On a screen with room to spare the sign goes just under the bar and the rest is left at the bottom.
    const mid = (padBottom + (h - padTop)) / 2 / h * 2 - 1, room = 1 - (padTop + 8) / h * 2 - at([0, top.y, top.z + high])[1] * sy;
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

  /** held is a coin, or a list of them, that the physics does not know about. show is for a cabinet: { time, pace, lit, mood, toys: [[place, part], ...], glow, spot }. */
  function draw(w, held, show) {
    let n = 0;
    const put = (x, y, z, a, b, c, d, id) => {
      const o = n++ * 8;
      inst[o] = x; inst[o + 1] = y; inst[o + 2] = z; inst[o + 3] = a; inst[o + 4] = b; inst[o + 5] = c; inst[o + 6] = d;
      inst[o + 7] = (id * 0.61803) % 1 * (look ? .6 : .95);
    };
    for (let k = 0; k < w.count; k++) {
      const i = w.order[k], p = i * 4;
      // Coins that pass through each other on the way down are drawn a hair apart, or their faces would flicker where they cross.
      const lift = M.ghosts && w.pos[p + 2] > 3.4 ? i % 8 * .01 : 0;
      if (w.size[p] === 1) put(w.pos[p], w.pos[p + 1] - lift, w.pos[p + 2] + lift, w.rot[p], w.rot[p + 1], w.rot[p + 2], w.rot[p + 3], i);
    }
    if (held) for (const c of Array.isArray(held) ? held : [held]) if (n <= MAX + SPARE - 1) put(c.x, c.y, c.z, ...c.q, c.id ?? 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, n * 8);

    const place = (b, y) => { gl.uniform3f(b.u.uAt, 0, y, 0); gl.uniform4f(b.u.uTurn, 0, 0, 0, 0); };
    const scene = (c, b, m) => {
      gl.useProgram(b.p); gl.uniformMatrix4fv(b.u.uView, false, m);
      place(b, 0); gl.bindVertexArray(machine.a); gl.drawArrays(gl.TRIANGLES, 0, machine.n);
      place(b, w.shelfY); gl.bindVertexArray(shelf.a); gl.drawArrays(gl.TRIANGLES, 0, shelf.n);
      if (show?.toys.length) {
        if (b === box) gl.uniform1i(b.u.uArt, 4);
        gl.bindVertexArray(toys.a);
        for (const [i, part] of show.toys) {
          const p = i * 4;
          gl.uniform3f(b.u.uAt, w.pos[p], w.pos[p + 1], w.pos[p + 2]); gl.uniform4f(b.u.uTurn, w.rot[p], w.rot[p + 1], w.rot[p + 2], w.rot[p + 3]);
          gl.drawArrays(gl.TRIANGLES, ...toys.parts[part]);
        }
        if (b === box) gl.uniform1i(b.u.uArt, 1);
      }
      if (own) { place(b, 0); parts.solid(b, b === box, show, eye); }
      gl.useProgram(c.p); gl.uniformMatrix4fv(c.u.uView, false, m);
      gl.bindVertexArray(coins); gl.drawElementsInstanced(gl.TRIANGLES, cm.ix.length, gl.UNSIGNED_SHORT, 0, n);
    };
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, shadow, shadow); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    scene(coinS, boxS, toLight);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(.05, .035, .05, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const q of [box, coin]) { gl.useProgram(q.p); gl.uniform3fv(q.u.uEye, eye); }
    if (look) { gl.useProgram(box.p); gl.uniform1f(box.u.uTime, show.time); gl.uniform1f(box.u.uPace, show.pace); }
    if (show?.spot) for (const q of [box, coin]) { gl.useProgram(q.p); gl.uniform4f(q.u.uSpot, ...show.spot); }
    scene(coin, box, view);
    if (!look) return;
    gl.useProgram(box.p); place(box, 0);
    if (own) {
      gl.uniform1i(box.u.uArt, 3); gl.bindVertexArray(sign.a); gl.drawArrays(gl.TRIANGLES, 0, sign.n);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      parts.over(box, show, w);
      gl.depthMask(true); gl.disable(gl.BLEND);
      return;
    }
    gl.bindVertexArray(letters.a);
    for (let i = 0; i < 7; i++) gl.drawArrays(gl.TRIANGLES, (i * 2 + (show.lit[i] ? 1 : 0)) * 6, 6);
    gl.uniform1i(box.u.uArt, 3); gl.bindVertexArray(sign.a); gl.drawArrays(gl.TRIANGLES, 0, sign.n);
    // See-through things last: the pig, the clear tray, then the light round the lamps.
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const s = Math.sin(show.time * 1.7) * .035;
    gl.uniform1i(box.u.uArt, 4); gl.uniform3f(box.u.uAt, Math.sin(show.time * .9) * .15, 0, Math.abs(Math.sin(show.time * (show.mood > 1 ? 7 : 1.8))) * (show.mood > 1 ? .5 : .12) + s);
    gl.bindVertexArray(pig.a); gl.drawArrays(gl.TRIANGLES, show.mood * 6, 6);
    gl.uniform1i(box.u.uArt, 1); place(box, 0);
    gl.bindVertexArray(clear.a); gl.drawArrays(gl.TRIANGLES, 0, clear.n);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.bindVertexArray(halo.a);
    gl.drawArrays(gl.TRIANGLES, 0, lights * 6);
    for (let i = 0; i < 7; i++) if (show.lit[i]) gl.drawArrays(gl.TRIANGLES, (lights + i) * 6, 6);
    gl.drawArrays(gl.TRIANGLES, (lights + 7) * 6, M.slots.length * 6);
    if (show.glow >= 0) for (let k = 0; k < 3; k++) gl.drawArrays(gl.TRIANGLES, (lights + 7 + show.glow) * 6, 6);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** Where a point of the machine is on the screen. */
  function toScreen(p) {
    const d = p.map((v, i) => v - eye[i]), z = dot(d, cam.f);
    return [rect.left + (dot(d, cam.r) * cam.sx / z + 1) / 2 * rect.width, rect.top + (1 - dot(d, cam.u) * cam.sy / z - cam.oy) / 2 * rect.height];
  }
  /** Which of the machine's slots is under this point of the screen? -1 for none. A little to each side counts, for fingers. */
  function slotAt(clientX, clientY) {
    const pad = M.tapPad ?? 8;
    if (M.plates) return M.plates.findIndex(p => {
      const at = p.map(toScreen), xs = at.map(q => q[0]), ys = at.map(q => q[1]);
      return clientX > Math.min(...xs) - pad && clientX < Math.max(...xs) + pad && clientY > Math.min(...ys) - pad && clientY < Math.max(...ys) + pad;
    });
    const C = M.console, on = (x, t) => toScreen([x, C.y + C.dy * t, C.z + C.dz * t]);
    return M.slots.findIndex(s => {
      const [l, top] = on(s - C.plate, .1), [r, low] = on(s + C.plate, .9);
      return clientX > l - 8 && clientX < r + 8 && clientY > top - 8 && clientY < low + 8;
    });
  }
  /** Show what the jackpot stands at. */
  function jackpot(n) {
    const c = look.signArt(n);
    gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); if (tidy) drop(c);
  }
  return { resize, aim, toScreen, slotAt, jackpot, draw, gl, parts };
}
