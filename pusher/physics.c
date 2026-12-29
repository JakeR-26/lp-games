// Rigid-body physics for thin round things in a coin pusher: coins, and a few larger prizes.
// Compiled to js/physics.wasm by `node tools/pusher-build.js`; js/physics.js is the only file that talks to it.
//
// Units: one coin radius (12.95 mm). x is right, y is away from the player, z is up. y = 0 is the edge coins are won over.
// A coin is a flat disc grown by half its thickness, so its rim is slightly rounded, as on a real 2p.
// Each step finds every touching pair, then solves velocities with friction (sequential impulses, soft contacts,
// last step's impulses as the first guess) so piles stay still and pushes travel through a whole row of coins.
#include <wasm_simd128.h>
#define OUT(name) __attribute__((export_name(#name)))
typedef v128_t V;
typedef struct { float x, y, z; } P;

#define MAX 700
#define MAXC 9000
#ifndef HZ
#define HZ 240
#endif
#define STEP (1.f / HZ)
#define HALF .0784f              // half a 2p's thickness: 1.015 mm
#define G 290.f                  // under half of real gravity: at true speed, coins this small on a screen look yanked down
#define BOUNCE .36f
#define BOUNCE_FROM 5.f
#define LENS .035f               // how far in from the rim two flat faces stop holding each other up
#define BIG 1.05f                // anything with a larger radius is a prize, and is not kept in the floor squares
#define TURNS 5
#define SLOP .003f
#define PUSH 9.f
// Soft contact numbers (a stiff, heavily damped spring that cannot overshoot).
#define OM (6.2831853f * 130)
#define A1 (12 + STEP * OM)
#define A2 (STEP * OM * A1)
#define SOFT (1 / (1 + A2))
#define MASS (A2 * SOFT)
#define BIAS (OM / A1)
#define R2 .70710678f

// Set by physics.js before anything moves.
static struct { float halfW, gutterY, gutterW, frontY, back, shelfZ, lipZ, sL, cL, glass, glassFrom, pegR, mu, muBed, muBoard, pegs, rampY, rampZ, rampS, rampC, boardLen, slabs, ghosts,
  screenY, screenLo, screenHi, holeX, holeW, holeLo, holeHi, screenS, screenC, trayZ, slideY, slideZ, slideS, slideC, trayW, sideS, sideC; } M;   // a clear screen across the machine, leaning back, with a window each side: its middle, half its width, its bottom and top
static struct { float x, from, to, r; } pegs[64];     // across, up the board, and radius. A peg, or a thin wall when from < to
// Flat parts that run the full width of the machine: a point, the way they run (y, z), how far, and the way they face.
static struct { float y, z, uy, uz, len, ny, nz, mu; } slabs[8];
static float pos[MAX][4], rot[MAX][4], nor[MAX][4];
static V lin[MAX], ang[MAX];
// Radius, half thickness, and inverse inertia across the axis and along it. Everything has mass 1: a plastic prize weighs about what a coin does.
static struct Size { float r, h, it, ia; } size[MAX];
static short order[MAX]; static int count;
static unsigned char live[MAX];
static float hits[64][2]; static int nhits;          // speed and place of each knock
static short gone[64]; static int ngone;
static unsigned seed = 1;

typedef struct { V d, a, b, ia, ib; } Row;           // direction, its turning arm for each coin, and the spin a unit push gives
static struct Contact { Row r[3]; float k[3], j[3], sep, belt, mu, top, vn; short a, b; } con[MAXC] __attribute__((aligned(16)));
static struct Seed { int key; float x, y, z, jn, fx, fy, fz; } seeds[2][MAXC], *cur = seeds[0], *old = seeds[1];
static int n, nold;
static int first[MAX * 1024];

OUT(config) void *p_config(void) { return &M; }
OUT(pegs) void *p_pegs(void) { return pegs; }
OUT(slabs) void *p_slabs(void) { return slabs; }
OUT(pos) void *p_pos(void) { return pos; }
OUT(rot) void *p_rot(void) { return rot; }
OUT(nor) void *p_nor(void) { return nor; }
OUT(size) void *p_size(void) { return size; }
OUT(lin) void *p_lin(void) { return lin; }
OUT(ang) void *p_ang(void) { return ang; }
OUT(order) void *p_order(void) { return order; }
OUT(live) void *p_live(void) { return live; }
OUT(hits) void *p_hits(void) { return hits; }
OUT(gone) void *p_gone(void) { return gone; }
OUT(count) int p_count(void) { return count; }
OUT(hitCount) int p_nhits(void) { return nhits; }
OUT(goneCount) int p_ngone(void) { return ngone; }
OUT(contactCount) int p_n(void) { return n; }
OUT(gap) float p_gap(int c) { return con[c].sep; }
OUT(key) int p_key(int c) { return cur[c].key; }      // coin * 1024 + what it touches
OUT(reseed) void reseed(unsigned s) { seed = s | 1; }

static inline float root(float x) { return __builtin_sqrtf(x); }
static inline float mag(float x) { return __builtin_fabsf(x); }
static inline float low(float a, float b) { return a < b ? a : b; }
static inline float high(float a, float b) { return a > b ? a : b; }
static inline float chance(void) { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return (seed >> 8) / 16777216.f; }
static inline P p3(const float *f) { return (P){ f[0], f[1], f[2] }; }
static inline P add(P a, P b) { return (P){ a.x + b.x, a.y + b.y, a.z + b.z }; }
static inline P sub(P a, P b) { return (P){ a.x - b.x, a.y - b.y, a.z - b.z }; }
static inline P by(P a, float k) { return (P){ a.x * k, a.y * k, a.z * k }; }
static inline P on(P a, P d, float k) { return (P){ a.x + d.x * k, a.y + d.y * k, a.z + d.z * k }; }
static inline float dot(P a, P b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline P cross(P a, P b) { return (P){ a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; }
static inline float len(P a) { return root(dot(a, a)); }
static inline V vec(P a) { return wasm_f32x4_make(a.x, a.y, a.z, 0); }
static inline P unvec(V v) { return (P){ wasm_f32x4_extract_lane(v, 0), wasm_f32x4_extract_lane(v, 1), wasm_f32x4_extract_lane(v, 2) }; }
static inline float sum(V v) {
  v = wasm_f32x4_add(v, wasm_i32x4_shuffle(v, v, 2, 3, 0, 1));
  return wasm_f32x4_extract_lane(v, 0) + wasm_f32x4_extract_lane(v, 1);
}
#define VMUL wasm_f32x4_mul
#define VADD wasm_f32x4_add
#define VSUB wasm_f32x4_sub

static void face(int i) {
  float x = rot[i][0], y = rot[i][1], z = rot[i][2], w = rot[i][3];
  nor[i][0] = 2 * (x * z + w * y); nor[i][1] = 2 * (y * z - w * x); nor[i][2] = 1 - 2 * (x * x + y * y);
}
/** Its place, rotation, radius and half thickness must already be written at the slot that free() gave. */
OUT(free) int freeSlot(void) { if (count >= MAX) return -1; int i = 0; while (live[i]) i++; return i; }
OUT(add) void addCoin(int i) { live[i] = 1; order[count++] = i; lin[i] = ang[i] = wasm_f32x4_splat(0); face(i);
  float r = size[i].r, h = size[i].h; size[i].it = 1 / (r * r / 4 + h * h / 3); size[i].ia = 2 / (r * r); }
OUT(clear) void clear(void) { count = n = nold = 0; for (int i = 0; i < MAX; i++) live[i] = 0; }
static void removeAt(int k) { live[order[k]] = 0; for (count--; k < count; k++) order[k] = order[k + 1]; }

// ---- finding contacts ----
static float margin, shelfY, shelfV;

static inline float arm(V *out, V *spin, int i, P r, P d) {
  P c = cross(r, d), nn = p3(nor[i]);
  float IT = size[i].it, IA = size[i].ia, k = dot(c, nn), g = (IA - IT) * k;
  *out = vec(c); *spin = vec((P){ IT * c.x + g * nn.x, IT * c.y + g * nn.y, IT * c.z + g * nn.z });
  return IT * dot(c, c) + g * k;
}
static inline float relative(const struct Contact *c, int r) {
  const Row *R = &c->r[r];
  V v = VADD(VMUL(R->d, lin[c->a]), VMUL(R->a, ang[c->a]));
  if (c->b >= 0) return sum(VSUB(v, VADD(VMUL(R->d, lin[c->b]), VMUL(R->b, ang[c->b]))));
  return sum(v) - wasm_f32x4_extract_lane(R->d, 1) * c->belt;
}
static inline void push(const struct Contact *c, int r, float j) {
  const Row *R = &c->r[r]; V J = wasm_f32x4_splat(j);
  lin[c->a] = VADD(lin[c->a], VMUL(R->d, J)); ang[c->a] = VADD(ang[c->a], VMUL(R->ia, J));
  if (c->b >= 0) { lin[c->b] = VSUB(lin[c->b], VMUL(R->d, J)); ang[c->b] = VSUB(ang[c->b], VMUL(R->ib, J)); }
}

/** d pushes coin a. b is another coin, or -1 with id naming a part of the machine. */
static void hit(int a, int b, int id, P p, P d, float s, float belt, float mu) {
  if (s > margin || n >= MAXC) return;
  struct Contact *c = &con[n]; struct Seed *q = &cur[n]; n++;
  int key = a * 1024 + id;
  c->a = a; c->b = b; c->sep = s; c->belt = belt; c->mu = mu; c->top = 0;
  q->key = key; q->x = p.x; q->y = p.y; q->z = p.z;
  // Seed from the nearest contact this pair had last step.
  float best = .09f; struct Seed *from = 0; P f = { 0, 0, 0 }; float jn = 0;
  for (int o = first[key]; o < nold && old[o].key == key; o++) {
    float x = old[o].x - p.x, y = old[o].y - p.y, z = old[o].z - p.z, e = x * x + y * y + z * z;
    if (e < best) { best = e; from = &old[o]; }
  }
  if (from && from->jn > 0) { jn = from->jn; f = (P){ from->fx, from->fy, from->fz }; from->x = 1e9f; }   // nothing pressing means no friction either
  P u;                                               // two directions across the contact
  if (mag(d.z) < .7f) { float l = 1 / root(d.x * d.x + d.y * d.y); u = (P){ d.y * l, -d.x * l, 0 }; }
  else { float l = 1 / root(d.y * d.y + d.z * d.z); u = (P){ 0, d.z * l, -d.y * l }; }
  P dir[3] = { d, u, cross(d, u) }, ra = sub(p, p3(pos[a])), rb = b >= 0 ? sub(p, p3(pos[b])) : ra;
  for (int i = 0; i < 3; i++) {
    Row *R = &c->r[i]; R->d = vec(dir[i]);
    float k = 1 + arm(&R->a, &R->ia, a, ra, dir[i]);
    if (b >= 0) k += 1 + arm(&R->b, &R->ib, b, rb, dir[i]);
    c->k[i] = 1 / k;
  }
  c->j[0] = jn; c->j[1] = dot(f, dir[1]); c->j[2] = dot(f, dir[2]);
  c->vn = relative(c, 0);
}

/** On its way down from the tray: high up, or between the board and the glass. */
static inline int aloft(int i) {
  float y = pos[i][1] - M.back, z = pos[i][2] - M.lipZ;
  return pos[i][2] > 3.4f || (y * M.sL + z * M.cL > .2f && z * M.sL - y * M.cL < .45f);
}
static void coins(int a, int b) {
  // Two coins going into the gap behind the glass together would wedge there for good. With ghosts on, coins pass
  // through each other until they are out at the bottom, so however fast they are put in nothing can block the way.
  if (M.ghosts && aloft(a) && aloft(b)) return;
  P pa = p3(pos[a]), pb = p3(pos[b]), d = sub(pa, pb), na = p3(nor[a]), nb = p3(nor[b]);
  float dd = dot(d, d);
  const float Ra = size[a].r, Rb = size[b].r, Ha = size[a].h, Hb = size[b].h, H = Ha + Hb, Ca = Ra - Ha, Cb = Rb - Hb;   // C: radius of the flat part
  P dv = unvec(VSUB(lin[a], lin[b])), dw = unvec(VSUB(ang[a], ang[b]));
  margin = .012f + STEP * len(dv) + STEP * .5f * (mag(dw.x) + mag(dw.y));
  if (dd > (Ra + Rb + margin) * (Ra + Rb + margin)) return;
  float dt = dot(na, nb), sB = dt < 0 ? -1 : 1;
  if (dt * sB > .9965f) {
    // Nearly parallel: lying on each other, or side by side.
    P x = on(na, nb, sB); x = by(x, 1 / len(x));
    float h = dot(d, x);
    if (h < 0) { x = by(x, -1); h = -h; }
    if (h > H + .09f + margin) return;
    P e = on(d, x, -h); float L = len(e);
    if (L > 1e-4f) e = by(e, 1 / L); else { e = (P){ x.z, 0, -x.x }; float l = len(e); e = l > 0 ? by(e, 1 / l) : (P){ 1, 0, 0 }; }
    if (L - Ra - Rb > h - H) { hit(a, b, b, on(on(pb, e, (L + Rb - Ra) / 2), x, h / 2), e, L - Ra - Rb, 0, M.mu); return; }
    float la = Ra - LENS, lb = Rb - LENS;
    if (L >= la + lb) return;
    P f = cross(x, e);
    // Where the two rims cross, or the widest part of the smaller one when its middle is covered.
    float mid = L > .001f ? (L * L + lb * lb - la * la) / (2 * L) : 0, wide = lb;
    if (la > lb && mid < 0) mid = 0; else if (la < lb && (mid > L || L <= .001f)) { mid = L; wide = la; }
    float cut = wide == lb ? mid : 0, side = root(high(0, wide * wide - cut * cut)), sa = dot(na, x), sb = dot(nb, x);
    for (int k = 0; k < 4; k++) {
      P p = on(on(pb, e, k == 0 ? high(L - la, -lb) : k == 1 ? low(lb, L + la) : mid), f, k < 2 ? 0 : k == 2 ? side : -side);
      // Height of a's lower face and b's upper face here.
      float ta = dot(na, sub(pa, p)) / sa - Ha, tb = dot(nb, sub(pb, p)) / sb + Hb;
      hit(a, b, b, on(p, x, (ta + tb) / 2), x, ta - tb, 0, M.mu);
    }
    return;
  }
  // At an angle. A rim of one on the face of the other, if either fits; otherwise rim against rim.
  float sin = root(1 - dt * dt), hb = dot(d, nb), ha = -dot(d, na), kb = hb < 0 ? -1 : 1, ka = ha < 0 ? -1 : 1;
  if (hb * kb - Ca * sin - H > margin || ha * ka - Cb * sin - H > margin) return;
  P p1 = on(pa, by(on(nb, na, -dt), -kb / sin), Ca);        // lowest rim point of a towards b's face
  hb = hb * kb - Ca * sin;
  P o = on(sub(p1, pb), nb, -hb * kb); int in1 = dot(o, o) <= Cb * Cb;
  P p2 = on(pb, by(on(na, nb, -dt), -ka / sin), Cb);
  ha = ha * ka - Cb * sin;
  o = on(sub(p2, pa), na, -ha * ka); int in2 = dot(o, o) <= Ca * Ca;
  int use = in1 && (!in2 || hb >= ha) ? 1 : in2 ? 2 : 0;
  if (!use) {
    P x = pa, X = pb;
    for (int k = 0; k < 9; k++) {
      P q = sub(x, pb); q = on(q, nb, -dot(q, nb)); float l = len(q); X = on(pb, q, l > Cb ? Cb / l : 1);
      q = sub(X, pa); q = on(q, na, -dot(q, na)); l = len(q); x = on(pa, q, l > Ca ? Ca / l : 1);
    }
    P e = sub(x, X); float l = len(e);
    if (l > H + margin) return;
    if (l > .01f) { hit(a, b, b, by(add(x, X), .5f), by(e, 1 / l), l - H, 0, M.mu); return; }
    use = hb >= ha ? 1 : 2;                                  // the rims have crossed: back out the shorter way
  }
  if (use == 1) hit(a, b, b, on(p1, nb, -kb * Ha), by(nb, kb), hb - H, 0, M.mu);
  else hit(a, b, b, on(p2, na, -ka * Hb), by(na, -ka), ha - H, 0, M.mu);
}

// Parts of the machine. The number is also what last step's pushes are remembered under.
enum { BED = 940, RAMP, BED_EDGE, BED_FRONT, BED_SIDE, BED_FLANK, GUTTER, SHELF, SHELF_EDGE, SHELF_FRONT, WALL, WALL_END, BACK, LIP, BOARD, GLASS, PANEL, SCREEN, SCREEN_EDGE, TRAY, TRAY_SIDE, SLIDE, SLIDE_END, FUNNEL, FENCE, SLAB, PEG = SLAB + 8 };
static inline float slope(P p) { return (p.y - M.back) * M.sL + (p.z - M.lipZ) * M.cL; }
/** Is a point touching this surface really on it? */
static inline int inside(int part, P p) {
  float W = M.halfW; int across = p.x < W && p.x > -W;
  switch (part) {
    case RAMP: return p.y > 0 && p.y < M.rampY && across;
    case BED: return p.y > M.rampY && (p.y > M.gutterY || across);
    case BED_FRONT: return p.z < 0 && across;
    case BED_FLANK: return p.z < 0 && p.y > 0 && p.y < M.gutterY;
    case SHELF: return p.y > shelfY;
    case SHELF_FRONT: return p.z < M.shelfZ && p.z > -.2f;
    case WALL: return p.y > M.gutterY;
    case BACK: return p.z < M.lipZ;
    case BOARD: { float s = slope(p); return s > 0 && s < M.boardLen; }
    case GLASS: { float s = slope(p); return s > M.glassFrom && s < M.boardLen + .5f; }
    case PANEL: return p.z < -2.2f;
    case SLIDE: return p.y < 0 && p.y > -M.slideY;
    case FUNNEL: return p.y < 0 && mag(p.x) > M.trayW;
    case SLIDE_END: case TRAY_SIDE: return p.z < M.slideZ - M.slideY * M.slideS / M.slideC;
    case FENCE: return !across;
    case SCREEN: return p.z > M.screenLo && p.z < M.screenHi && !(mag(mag(p.x) - M.holeX) < M.holeW && p.z > M.holeLo && p.z < M.holeHi);
  }
  if (part >= SLAB && part < PEG) { int k = part - SLAB; float t = (p.y - slabs[k].y) * slabs[k].uy + (p.z - slabs[k].z) * slabs[k].uz; return t > 0 && t < slabs[k].len; }
  return 1;
}
/** Coin against a flat surface. */
static void plane(int a, int part, P d, float off, float belt, float mu) {
  P c = p3(pos[a]), na = p3(nor[a]); const float R = size[a].r, H = size[a].h, RC = R - H; float h = dot(c, d) - off;
  if (h > R + margin || h < (part >= SLAB ? -.3f : -1.2f)) return;
  P u = sub(by(na, dot(na, d)), d); float sin = len(u);
  if (h - RC * sin - H > margin) return;
  if (sin < .015f) {                                         // flat: use fixed directions so the touching points do not wander
    u = mag(d.z) > .5f ? (P){ 0, 1, 0 } : (P){ 0, 0, 1 };
    u = on(u, na, -dot(u, na)); sin = len(u);
  }
  u = by(u, RC / sin); P t = cross(na, u);
  for (int k = 0; k < 4; k++) {
    P p = k == 0 ? add(c, u) : k == 1 ? sub(c, u) : k == 2 ? add(c, t) : sub(c, t);
    float e = dot(p, d) - off;
    if (e - H < margin && inside(part, p)) hit(a, -1, part, on(p, d, -e), d, e - H, belt, mu);
  }
}
/** Coin against a straight edge through q along l; o points out of the solid behind it. */
static void edge(int a, int part, P q, P l, P o, float from, float to, float belt, float mu) {
  const float R = size[a].r, H = size[a].h, RC = R - H;
  P c = p3(pos[a]), na = p3(nor[a]), d = sub(c, q); float along = dot(d, l);
  if (along < from - R - .1f || along > to + R + .1f) return;
  P e = on(d, l, -along);                                    // edge -> coin centre
  if (dot(e, e) > (R + margin) * (R + margin)) return;
  float no = dot(na, o), nl = dot(na, l);
  if (mag(no) > .3f && mag(nl) < .5f) {
    // The edge runs across the coin's face: touch at both ends of the line it makes.
    float s = no < 0 ? -1 : 1, ml = nl * s, gl = root(1 - ml * ml); P m = by(na, s), g = by(on(l, m, -ml), 1 / gl);
    float off = dot(e, cross(m, g));
    if (mag(off) < RC) {
      float half = root(RC * RC - off * off);
      for (int k = -1; k <= 1; k += 2) {
        P x = on(q, l, high(from, low(to, k * half / gl + along))); float h = dot(sub(c, x), m);
        // Further through than the coin is thick means the coin is under the edge, not on it.
        if (h > -H) hit(a, -1, part, x, m, h - H, belt, mu);
      }
      return;
    }
  }
  P u = mag(nl) > .5f ? sub(by(na, dot(na, e)), e) : sub(by(na, no), o);   // rim against the edge
  float r = len(u);
  if (r < 1e-4f) return;
  P x = on(c, u, RC / r); float t = dot(sub(x, q), l);
  if (t < from || t > to) return;
  P y = on(q, l, t), v = sub(x, y); r = len(v);
  if (r < 1e-4f || dot(v, o) < 0) return;
  hit(a, -1, part, y, by(v, 1 / r), r - H, belt, mu);
}

static void machine(int a, int jolt) {
  P v = unvec(lin[a]), w = unvec(ang[a]), c = p3(pos[a]);
  margin = .03f + STEP * (len(v) + 2 + .7f * (mag(w.x) + mag(w.y)));
  const int big = size[a].r > BIG;
  float reach = size[a].r + margin, W = M.halfW, s = c.x < 0 ? -1 : 1, X = mag(c.x);
  const P RIGHT = { 1, 0, 0 }, FRONT = { 0, -1, 0 };
  if (c.z < reach) {
    if (c.z > -.5f) plane(a, BED, (P){ 0, 0, 1 }, 0, 0, M.muBed);
    if (c.z > -.5f && c.y < M.rampY + reach) plane(a, RAMP, (P){ 0, M.rampS, M.rampC }, M.rampZ * M.rampC, 0, M.muBed);
    if (c.y < reach) {
      edge(a, BED_EDGE, (P){ 0, 0, M.rampZ }, RIGHT, (P){ 0, -R2, R2 }, -W, W, 0, M.muBed);
      if (c.z < 0 && !big) plane(a, PANEL, (P){ 0, 1, 0 }, -M.frontY, 0, M.mu);
      if (c.z < .2f) plane(a, BED_FRONT, FRONT, 0, 0, M.mu);
    }
    if (c.y < M.gutterY + reach && X > W - reach) {
      edge(a, BED_SIDE, (P){ s * W, 0, 0 }, (P){ 0, 1, 0 }, (P){ s * R2, 0, R2 }, 0, M.gutterY, 0, M.muBed);
      if (c.z < .2f && c.y > -.5f) plane(a, BED_FLANK, (P){ s, 0, 0 }, W, 0, M.mu);
      if (!big) plane(a, GUTTER, (P){ -s, 0, 0 }, -(W + M.gutterW), 0, M.mu);
      // With a tray in front, what falls down the sides is kept out of it.
      if (M.trayZ < 0 && c.z < 0 && mag(c.y) < reach) { const float t = c.y < 0 ? -1 : 1; plane(a, FENCE, (P){ 0, t, 0 }, .05f, 0, M.mu); }
    }
    if (M.trayZ < 0 && c.y < reach && c.z < M.trayZ + reach) plane(a, TRAY, (P){ 0, 0, 1 }, M.trayZ, 0, M.muBed);
    // Sloping metal under the edge and from both sides: coins slide down it into the tray in the middle
    if (M.trayZ < 0 && c.y < reach && c.z < M.slideZ + reach) {
      plane(a, SLIDE, (P){ 0, -M.slideS, M.slideC }, M.slideZ * M.slideC, 0, M.muBoard);
      if (c.y < -M.slideY + .3f) plane(a, SLIDE_END, FRONT, M.slideY, 0, M.mu);
    }
    if (M.trayZ < 0 && c.y < reach && c.z < reach && X > M.trayW - reach) {
      plane(a, FUNNEL, (P){ -s * M.sideS, 0, M.sideC }, (M.slideZ - M.slideY * M.slideS / M.slideC) * M.sideC - M.trayW * M.sideS, 0, M.muBoard);
      if (X < M.trayW + .3f) plane(a, TRAY_SIDE, (P){ -s, 0, 0 }, -M.trayW, 0, M.mu);
    }
  }
  if (c.y > shelfY - reach && c.z < M.shelfZ + reach) {
    if (c.z > M.shelfZ - .5f) {
      plane(a, SHELF, (P){ 0, 0, 1 }, M.shelfZ, shelfV, M.mu);
      if (c.y < shelfY + reach) edge(a, SHELF_EDGE, (P){ 0, shelfY, M.shelfZ }, RIGHT, (P){ 0, -R2, R2 }, -W, W, shelfV, M.mu);
    }
    if (c.y < shelfY + .3f) plane(a, SHELF_FRONT, FRONT, -shelfY, shelfV, M.mu);
  }
  if (X > W - reach && c.y > M.gutterY - reach) {
    if (X < W + .3f) plane(a, WALL, (P){ -s, 0, 0 }, -W, 0, M.mu);
    if (c.y < M.gutterY + reach) edge(a, WALL_END, (P){ s * W, M.gutterY, 0 }, (P){ 0, 0, 1 }, (P){ -s * R2, -R2, 0 }, 0, 9, 0, M.mu);
  }
  if (M.screenHi > 0 && mag((c.y - M.screenY) * M.screenC - (c.z - M.screenLo) * M.screenS) < reach + .05f && c.z < M.screenHi + reach) {
    const float off = M.screenY * M.screenC - M.screenLo * M.screenS, t = c.y * M.screenC - c.z * M.screenS < off ? -1 : 1;                 // it can be touched from either side
    plane(a, SCREEN, (P){ 0, t * M.screenC, -t * M.screenS }, t * off + .05f, 0, .02f);
    if (c.z < M.screenLo + reach) edge(a, SCREEN_EDGE, (P){ 0, M.screenY, M.screenLo }, RIGHT, (P){ 0, 0, -1 }, -W, W, 0, .02f);
  }
  if (c.y > M.back - reach) {
    if (c.z < M.lipZ + reach) {
      plane(a, BACK, FRONT, -M.back, 0, M.mu);
      edge(a, LIP, (P){ 0, M.back, M.lipZ }, RIGHT, (P){ 0, -R2, -R2 * .2f }, -W, W, 0, M.mu);
    }
    if (c.z > M.lipZ - .9f) {
      float off = M.sL * M.lipZ - M.cL * M.back, up = slope(c);
      plane(a, BOARD, (P){ 0, -M.cL, M.sL }, off, 0, M.muBoard);
      // The glass has two sides: coins bouncing on the shelf can knock against the outside of it.
      if (c.z * M.sL - c.y * M.cL < off + M.glass) plane(a, GLASS, (P){ 0, M.cL, -M.sL }, -(off + M.glass), 0, M.muBoard);
      else plane(a, GLASS, (P){ 0, -M.cL, M.sL }, off + M.glass, 0, M.muBoard);
      // A coin can balance on a peg. A small nudge tips it off.
      if (jolt && up > 1.5f && len((P){ v.x, v.y, v.z + G * STEP }) < .4f)
        lin[a] = VADD(lin[a], vec((P){ chance() < .5f ? -6 : 6, 3 * M.sL, 3 * M.cL }));
      float out = c.z * M.sL - c.y * M.cL - off;               // how far off the board it is: pegs are behind the glass
      P na = p3(nor[a]);
      for (int k = 0; k < (int)M.slabs; k++)
        plane(a, SLAB + k, (P){ 0, slabs[k].ny, slabs[k].nz }, slabs[k].y * slabs[k].ny + slabs[k].z * slabs[k].nz, 0, slabs[k].mu);
      if (out < M.glass + .3f) for (int k = 0; k < (int)M.pegs; k++) {
        float dx = c.x - pegs[k].x, ds = up - low(pegs[k].to, high(pegs[k].from, up)), r = pegs[k].r;
        if (dx * dx + ds * ds > (reach + r) * (reach + r)) continue;
        // Pegs stand straight out from the board, so a coin meets them rim on.
        P e = { dx, ds * M.sL, ds * M.cL }; e = on(e, na, -dot(e, na)); float l = len(e);
        if (l > .05f) { e = by(e, 1 / l); hit(a, -1, PEG + k, sub(c, e), e, l - 1 - r, 0, M.mu); }
      }
    }
  }
}

// ---- one step ----
static void solve(int soft) {
  for (int i = 0; i < n; i++) {
    struct Contact *c = &con[i];
    float was = c->j[0], s = c->sep;
    if (was == 0 && c->j[1] == 0 && c->j[2] == 0 && s > 0 && relative(c, 0) + s / STEP > 0) continue;   // not touching
    // Friction first, so the final word goes to not overlapping.
    float lim = c->mu * was;
    if (lim > 0 || c->j[1] != 0 || c->j[2] != 0) {
      float o1 = c->j[1], o2 = c->j[2], n1 = o1 - c->k[1] * relative(c, 1), n2 = o2 - c->k[2] * relative(c, 2), l = n1 * n1 + n2 * n2;
      if (l > lim * lim) { float k = lim / root(l); n1 *= k; n2 *= k; }
      c->j[1] = n1; c->j[2] = n2;
      push(c, 1, n1 - o1); push(c, 2, n2 - o2);
    }
    float v = relative(c, 0), now;
    if (s > 0) now = was - c->k[0] * (v + s / STEP);
    else if (soft) now = was - c->k[0] * MASS * (v + high(BIAS * low(0, s + SLOP), -PUSH)) - SOFT * was;
    else now = was - c->k[0] * v;
    now = high(now, 0);
    c->j[0] = now; c->top = high(c->top, now);
    push(c, 0, now - was);
  }
}

#define GX 32
#define GY 24
static short cell[GX * GY], next[MAX];               // floor squares two across, and the coins in each

OUT(step) void step(float shelfFrom, float shelfTo, int jolt) {
  shelfY = shelfFrom; shelfV = (shelfTo - shelfFrom) / STEP;
  nhits = ngone = 0;
  struct Seed *t = old; old = cur; cur = t; nold = n; n = 0;
  for (int i = 0; i < GX * GY; i++) cell[i] = -1;
  V fall = wasm_f32x4_make(0, 0, -G * STEP, 0);
  for (int k = 0; k < count; k++) lin[order[k]] = VADD(lin[order[k]], fall);
  for (int k = 0; k < count; k++) {
    int a = order[k]; float *p = pos[a];
    machine(a, jolt);
    if (size[a].r > BIG) continue;
    // Only coins in the same square of the floor or the ones next to it can touch. Each joins its square after
    // looking round, so every pair comes up once.
    int cx = (int)(p[0] + GX) >> 1, cy = (int)(p[1] + 8) >> 1;
    cx = cx < 1 ? 1 : cx > GX - 2 ? GX - 2 : cx; cy = cy < 1 ? 1 : cy > GY - 2 ? GY - 2 : cy;
    int at = cy * GX + cx;
    for (int y = at - GX; y <= at + GX; y += GX) for (int g = y - 1; g <= y + 1; g++) for (int b = cell[g]; b >= 0; b = next[b]) {
      float dx = p[0] - pos[b][0], dy = p[1] - pos[b][1], dz = p[2] - pos[b][2];
      if (dx * dx + dy * dy + dz * dz < 5.3f) { if (a < b) coins(a, b); else coins(b, a); }
    }
    next[a] = cell[at]; cell[at] = a;
  }
  // Prizes are too wide for the squares, and few enough to try against everything.
  for (int k = 0; k < count; k++) {
    int a = order[k]; if (size[a].r <= BIG) continue;
    for (int o = 0; o < count; o++) {
      int b = order[o]; if (b == a || (size[b].r > BIG && o < k)) continue;
      float dx = pos[a][0] - pos[b][0], dy = pos[a][1] - pos[b][1], dz = pos[a][2] - pos[b][2], far = size[a].r + size[b].r + .3f;
      if (dx * dx + dy * dy + dz * dz < far * far) { if (a < b) coins(a, b); else coins(b, a); }
    }
  }
  for (int i = n - 1; i >= 0; i--) first[cur[i].key] = i;
  for (int i = 0; i < n; i++) for (int r = 0; r < 3; r++) if (con[i].j[r] != 0) push(&con[i], r, con[i].j[r]);
  for (int k = 0; k < TURNS; k++) solve(1);

  for (int k = 0; k < count; k++) {
    int i = order[k];
    P v = unvec(lin[i]), w = unvec(ang[i]), nn = p3(nor[i]); const float IT = size[i].it, IA = size[i].ia;
    pos[i][0] += v.x * STEP; pos[i][1] += v.y * STEP; pos[i][2] += v.z * STEP;
    float spin = len(w); if (spin > 90) w = by(w, 90 / spin);
    // Turn it, keeping its angular momentum: this is what makes a coin on its edge wobble round as it settles.
    P L = on(by(w, 1 / IT), nn, (1 / IA - 1 / IT) * dot(w, nn));
    float h = STEP / 2, *q = rot[i], X = q[0], Y = q[1], Z = q[2], Q = q[3];
    float a = X + h * (w.x * Q + w.y * Z - w.z * Y), b = Y + h * (w.y * Q + w.z * X - w.x * Z), d = Z + h * (w.z * Q + w.x * Y - w.y * X), e = Q - h * (w.x * X + w.y * Y + w.z * Z);
    float l = 1 / root(a * a + b * b + d * d + e * e);
    q[0] = a * l; q[1] = b * l; q[2] = d * l; q[3] = e * l;
    face(i); nn = p3(nor[i]);
    ang[i] = vec(by(on(by(L, IT), nn, (IA - IT) * dot(L, nn)), 1 - .5f * STEP));
  }
  shelfY = shelfTo;
  solve(0);

  for (int i = 0; i < n; i++) {
    struct Contact *c = &con[i];
    // A knock is over in one step. Remembering its push would shove the coin again on the next.
    int knock = c->vn < -BOUNCE_FROM && c->top > 0;
    if (knock) {
      float was = c->j[0], now = high(0, was - c->k[0] * (relative(c, 0) + BOUNCE * c->vn));
      c->j[0] = now; push(c, 0, now - was);
      if (nhits < 64) { hits[nhits][0] = -c->vn; hits[nhits++][1] = cur[i].x; }
    }
    P f = unvec(VADD(VMUL(c->r[1].d, wasm_f32x4_splat(c->j[1])), VMUL(c->r[2].d, wasm_f32x4_splat(c->j[2]))));
    cur[i].jn = knock ? 0 : c->j[0]; cur[i].fx = f.x; cur[i].fy = f.y; cur[i].fz = f.z;
  }
  for (int k = count - 1; k >= 0; k--) if (pos[order[k]][2] < M.trayZ - 5 && ngone < 64) { gone[ngone++] = order[k]; removeAt(k); }
}
