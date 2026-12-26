// Generator and checker for square line-joining boards with exactly one solution. See README.md.
//
//   gen make  <size> <kmin> <kmax> <count> <seed>   print boards, one per line, as level JSON
//   gen check < boards   read "size k a b a b ..." lines, print "solutions looks guesses" (negative: gave up)
//
// Boards are full path covers changed by small random moves. An annealing walk lowers the number of
// solutions, which count() finds exactly, until it is one. check scores how hard a board is.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXN 14
#define MAXC (MAXN * MAXN)
#define MAXK 20
typedef unsigned __int128 key;

static int N, C;
static int nb[MAXC][4], nbn[MAXC];

static uint64_t rs;
static uint64_t rnd(void) { rs ^= rs << 13; rs ^= rs >> 7; rs ^= rs << 17; return rs * 2685821657736338717ull >> 11; }
static int ri(int n) { return rnd() % n; }
static double rf(void) { return (rnd() & 0xffffffff) / 4294967296.0; }

static void setup(int n) {
  N = n; C = n * n;
  for (int c = 0; c < C; c++) {
    int x = c % N, y = c / N, m = 0;
    if (y) nb[c][m++] = c - N;
    if (x) nb[c][m++] = c - 1;
    if (x < N - 1) nb[c][m++] = c + 1;
    if (y < N - 1) nb[c][m++] = c + N;
    nbn[c] = m;
  }
}

// ---------- exact solution count: cell-by-cell sweep over the line ends crossing the frontier ----------
// Each of N+1 frontier slots holds 0 (nothing), 1/2 (left/right end of a line joined above) or 3+colour
// (a line that already has its dot). Loops are never closed, so every counted board is a real solution.
#define SLOT(k, i) ((int)((k) >> (5 * (i))) & 31)
#define PUT(i, v) ((key)(v) << (5 * (i)))
typedef struct { key k; double v; } entry;
typedef struct { entry *hash; key *keys; double *vals; int n, mask; } table;
enum { LIMIT = 1 << 19 };
static entry *space; // one hash area; finished layers are packed into keys/vals

static void tinit(table *t) { t->keys = malloc(sizeof(key) * LIMIT); t->vals = malloc(sizeof(double) * LIMIT); t->n = 0; }
// The hash is kept as small as the layer allows, so that it stays in the processor's cache.
static void topen(table *t, int expect) {
  int cap = 64; while (cap < expect * 4 && cap < 4 * LIMIT) cap *= 2;
  t->hash = space; t->mask = cap - 1; t->n = 0;
  memset(space, 0, sizeof(entry) * cap);
}
static inline void add(table *t, key k, double v) {
  uint64_t h = ((uint64_t)k * 0x9E3779B97F4A7C15ull) ^ ((uint64_t)(k >> 40) * 0xC2B2AE3D27D4EB4Full);
  int i = (h ^ h >> 31) & t->mask;
  while (t->hash[i].v != 0 && t->hash[i].k != k) i = (i + 1) & t->mask;
  if (t->hash[i].v == 0) { if (t->n >= LIMIT) return; t->hash[i].k = k; t->n++; }
  t->hash[i].v += v;
}
static void tclose(table *t) {
  if (t->n >= LIMIT) return;
  int n = 0;
  for (int i = 0; i <= t->mask; i++) if (t->hash[i].v != 0) t->keys[n] = t->hash[i].k, t->vals[n++] = t->hash[i].v;
}
static int mate(key s, int i) {
  int d = SLOT(s, i) == 1 ? 1 : -1, depth = 0;
  for (;; i += d) {
    int v = SLOT(s, i);
    if (v == 1) depth++; else if (v == 2) depth--;
    if (!depth) return i;
  }
}
static key set(key s, int i, int v) { return (s & ~PUT(i, 31)) | PUT(i, v); }

// Layers at the start of each row, for the board the walk is on (saved) and the one being tried (fresh).
// A trial starts at the first row whose dots differ, which skips a good part of the work.
static table T[2], rows[2][MAXN];
static signed char savedDots[MAXC];
static int savedFrom, haveSaved; // rows >= savedFrom of the last trial are in rows[1]
static void copy(table *to, const table *from) { to->n = from->n; memcpy(to->keys, from->keys, sizeof(key) * from->n); memcpy(to->vals, from->vals, sizeof(double) * from->n); }
/** The last board counted becomes the one later trials are compared with. */
static void keep(const signed char *dot) {
  for (int y = savedFrom; y < N; y++) { table t = rows[0][y]; rows[0][y] = rows[1][y]; rows[1][y] = t; }
  memcpy(savedDots, dot, C); haveSaved = 1;
}

/** Number of solutions, or -1 when the board is too open to count. dot[c] is a colour or -1. */
static double count(const signed char *dot) {
  table *a = &T[0], *b = &T[1];
  int from = 0;
  if (haveSaved) while (from < N - 1 && !memcmp(dot + from * N, savedDots + from * N, N)) from++;
  if (from) from--; // a layer also depends on the dots of the row it leads into
  savedFrom = from;
  if (from) copy(a, &rows[0][from]); else a->n = 1, a->keys[0] = 0, a->vals[0] = 1;
  for (int c = from * N; c < C; c++) {
    if (c % N == 0) copy(&rows[1][c / N], a);
    int x = c % N, last = c >= C - N, right = x < N - 1;
    topen(b, a->n);
    // A line that has its dot must not head into a dot of another colour: ahead[i] is the label that slot i needs.
    int ahead[MAXN + 1];
    for (int i = 0; i <= N; i++) {
      int to = i <= x ? c - x + i + N : i == x + 1 ? c + 1 : c - x + i - 1;
      ahead[i] = to < C && dot[to] >= 0 ? 3 + dot[to] : 0;
    }
#define FREE(i, l) ((l) < 3 || !ahead[i] || ahead[i] == (l))
    for (int u = 0; u < a->n; u++) {
      key s = a->keys[u]; double v = a->vals[u];
      if (x == 0) s <<= 5;
      int p = SLOT(s, x), q = SLOT(s, x + 1), l = p | q;
      key r = s & ~(PUT(x, 31) | PUT(x + 1, 31));
      if (p && q) {
        if (dot[c] >= 0) continue;
        if (p > 2 && q > 2) { if (p == q) add(b, r, v); }
        else if (p > 2 || q > 2) { // a dotted line takes over the far end of the other
          int far = mate(s, p > 2 ? x + 1 : x), to = p > 2 ? p : q;
          if (FREE(far, to)) add(b, set(r, far, to), v);
        }
        else if (p == 2 && q == 1) add(b, r, v);
        else if (p == q) add(b, set(r, mate(s, p == 1 ? x + 1 : x), p), v);
        // p == 1 and q == 2 would close a loop
        continue;
      }
      if (dot[c] >= 0) {
        int col = 3 + dot[c];
        if (l == col) { add(b, r, v); continue; }
        if (l) {
          int far = l < 3 ? mate(s, p ? x : x + 1) : -1;
          if (far >= 0 && FREE(far, col)) add(b, set(r, far, col), v);
          continue;
        }
        l = col;
      }
      if (l) {
        if (!last && FREE(x, l)) add(b, r | PUT(x, l), v);
        if (right && FREE(x + 1, l)) add(b, r | PUT(x + 1, l), v);
      } else if (!last && right) add(b, r | PUT(x, 1) | PUT(x + 1, 2), v);
    }
    if (b->n >= LIMIT) return -1;
    tclose(b);
    table *t = a; a = b; b = t;
  }
  return a->n ? a->vals[0] : 0;
}

// ---------- a solver that works more like a player: deduction plus search on "is this side joined?" ----------
// Also gives the effort score: how often a player must look ahead, and how far.
typedef struct { signed char e[MAXC][2]; } marks; // 0 unknown, 1 joined, -1 apart; [0] = right, [1] = down
static signed char *E(marks *m, int a, int b) { int t; if (a > b) t = a, a = b, b = t; return &m->e[a][b - a == 1 ? 0 : 1]; }

static int deduce(marks *m, const signed char *dot) {
  for (int again = 1; again;) {
    again = 0;
    int far[MAXC], col[MAXC];
    memset(far, -1, sizeof far);
    for (int c = 0; c < C; c++) {
      int need = dot[c] >= 0 ? 1 : 2, on = 0, un = 0;
      for (int i = 0; i < nbn[c]; i++) { int v = *E(m, c, nb[c][i]); on += v == 1; un += v == 0; }
      if (on > need || on + un < need) return 0;
      if (un && (on == need || on + un == need)) {
        int v = on == need ? -1 : 1;
        for (int i = 0; i < nbn[c]; i++) { signed char *e = E(m, c, nb[c][i]); if (!*e) *e = v; }
        again = 1;
      }
    }
    // Follow each chain from one end to the other.
    for (int c = 0; c < C; c++) {
      int on = 0; for (int i = 0; i < nbn[c]; i++) on += *E(m, c, nb[c][i]) == 1;
      if (on > 2) return 0;
      if (on == 2) continue;
      int prev = -1, at = c, k = dot[c];
      for (;;) {
        int nx = -1;
        for (int i = 0; i < nbn[at]; i++) if (nb[at][i] != prev && *E(m, at, nb[at][i]) == 1) { nx = nb[at][i]; break; }
        if (nx < 0) break;
        prev = at; at = nx;
      }
      if (at != c && dot[at] >= 0) { if (k >= 0 && k != dot[at]) return 0; k = dot[at]; }
      far[c] = at; col[c] = k;
    }
    for (int c = 0; c < C; c++) for (int d = 0; d < 2; d++) {
      if (d == 0 ? c % N == N - 1 : c >= C - N) continue;
      int o = d ? c + N : c + 1;
      if (m->e[c][d] || far[c] < 0 || far[o] < 0) continue;
      if (far[c] == o || (col[c] >= 0 && col[o] >= 0 && col[c] != col[o])) { m->e[c][d] = -1; again = 1; }
    }
  }
  return 1;
}
// A closed loop has no ends, so it is looked for once the board is complete.
static int whole(marks *m, const signed char *dot) {
  int got = 0;
  for (int c = 0; c < C; c++) if (dot[c] >= 0) {
    int prev = -1, at = c;
    for (;;) {
      int nx = -1; got++;
      for (int i = 0; i < nbn[at]; i++) if (nb[at][i] != prev && *E(m, at, nb[at][i]) == 1) { nx = nb[at][i]; break; }
      if (nx < 0) break;
      prev = at; at = nx;
    }
    if (dot[at] != dot[c] || at == c) return 0;
  }
  return got == 2 * C;
}
static long looks;
static int guesses;
static int search(marks *m, const signed char *dot, int want) {
  if (guesses > 1500) return -9; // give up: verify.py still proves these
  if (!deduce(m, dot)) return 0;
  int pc = -1, pd = 0;
  for (int progress = 1; progress;) {
    progress = 0; pc = -1;
    for (int c = 0; c < C; c++) for (int d = 0; d < 2; d++) {
      if (m->e[c][d] || (d == 0 ? c % N == N - 1 : c >= C - N)) continue;
      for (int v = -1; v <= 1; v += 2) {
        marks t = *m; t.e[c][d] = v;
        if (!deduce(&t, dot)) {
          m->e[c][d] = -v; looks++; progress = 1;
          if (!deduce(m, dot)) return 0;
          break;
        }
      }
      if (!m->e[c][d] && pc < 0) pc = c, pd = d;
    }
  }
  if (pc < 0) return whole(m, dot);
  if (m->e[pc][pd]) return search(m, dot, want);
  int found = 0;
  guesses++;
  for (int v = -1; v <= 1 && found < want; v += 2) { marks t = *m; t.e[pc][pd] = v; int f = search(&t, dot, want - found); if (f < 0) return f; found += f; }
  return found;
}

// ---------- path covers ----------
typedef struct { int k, len[MAXK]; short p[MAXK][MAXC]; signed char own[MAXC]; } board;

static void own(board *b, int i) { for (int j = 0; j < b->len[i]; j++) b->own[b->p[i][j]] = i; }
static void flip(board *b, int i) { for (int l = 0, r = b->len[i] - 1; l < r; l++, r--) { short t = b->p[i][l]; b->p[i][l] = b->p[i][r]; b->p[i][r] = t; } }
/** No line touches itself, and every line is at least 3 cells. */
static int tidy(const board *b, int i) {
  int L = b->len[i], touching = 0;
  if (L < 3) return 0;
  for (int j = 0; j < L; j++) { int c = b->p[i][j]; for (int d = 0; d < nbn[c]; d++) touching += b->own[nb[c][d]] == i; }
  return touching == 2 * (L - 1);
}
/** One small random change. False (board untouched or spoilt, caller keeps a copy) if it is not allowed. */
static int change(board *b, int kmin, int kmax) {
  int a = ri(b->k);
  if (ri(2)) flip(b, a);
  if (ri(12) == 0 && b->k < kmax && b->len[a] >= 6) { // split a line
    int cut = 3 + ri(b->len[a] - 5), n = b->k++;
    b->len[n] = b->len[a] - cut; memcpy(b->p[n], b->p[a] + cut, sizeof(short) * b->len[n]); b->len[a] = cut;
    own(b, n);
    return 1;
  }
  int L = b->len[a], e = b->p[a][L - 1], u = nb[e][ri(nbn[e])], o = b->own[u], at = 0;
  if (o == a) return 0;
  while (b->p[o][at] != u) at++;
  if ((at == 0 || at == b->len[o] - 1)) {
    if (at) flip(b, o);
    if (b->k > kmin && ri(3) == 0) { // join two lines end to end
      memcpy(b->p[a] + L, b->p[o], sizeof(short) * b->len[o]); b->len[a] += b->len[o]; own(b, a);
      int z = --b->k;
      if (o != z) { b->len[o] = b->len[z]; memcpy(b->p[o], b->p[z], sizeof(short) * b->len[z]); own(b, o); if (a == z) a = o; }
      return tidy(b, a);
    }
    memmove(b->p[o] + 1, b->p[o], sizeof(short) * b->len[o]); b->p[o][0] = e; // pass the end cell over
    b->len[o]++; b->len[a]--; own(b, o);
    return tidy(b, a) && tidy(b, o);
  }
  if (ri(2)) flip(b, o), at = b->len[o] - 1 - at; // take over the tail of the other line
  int tail = b->len[o] - at;
  memcpy(b->p[a] + L, b->p[o] + at, sizeof(short) * tail);
  b->len[a] += tail; b->len[o] = at; own(b, a);
  return tidy(b, a) && tidy(b, o);
}
static void dotsOf(const board *b, signed char *dot) {
  memset(dot, -1, C);
  for (int i = 0; i < b->k; i++) dot[b->p[i][0]] = dot[b->p[i][b->len[i] - 1]] = i;
}
static int edgy(const board *b) { // joined sides that run along the rim
  int n = 0;
  for (int i = 0; i < b->k; i++) for (int j = 1; j < b->len[i]; j++) {
    int p = b->p[i][j - 1], q = b->p[i][j];
    n += (p / N == q / N && (p / N == 0 || p / N == N - 1)) || (p % N == q % N && (p % N == 0 || p % N == N - 1));
  }
  return n;
}
static int bends(const board *b) {
  int n = 0;
  for (int i = 0; i < b->k; i++) for (int j = 2; j < b->len[i]; j++) n += b->p[i][j] - b->p[i][j - 1] != b->p[i][j - 1] - b->p[i][j - 2];
  return n;
}
static int longest(const board *b) { int m = 0; for (int i = 0; i < b->k; i++) if (b->len[i] > m) m = b->len[i]; return m; }

/** Dislike of boards that hug the rim, have one giant line, or are mostly straight. */
static double dull(const board *b) {
  double rim = edgy(b) - 0.72 * 4 * (N - 1), lng = longest(b) - 3.6 * C / b->k, str = 0.3 * C - bends(b);
  return (rim > 0 ? rim * 0.8 : 0) + (lng > 0 ? lng * 0.3 : 0) + (str > 0 ? str * 0.3 : 0);
}
static void print(const board *b) {
  printf("{\"w\":%d,\"h\":%d,\"p\":[", N, N);
  for (int i = 0; i < b->k; i++) printf("%s[%d,%d]", i ? "," : "", b->p[i][0], b->p[i][b->len[i] - 1]);
  printf("],\"s\":[");
  for (int i = 0; i < b->k; i++) {
    printf("%s\"", i ? "," : "");
    for (int j = 1; j < b->len[i]; j++) { int d = b->p[i][j] - b->p[i][j - 1]; putchar(d == 1 ? 'R' : d == -1 ? 'L' : d == N ? 'D' : 'U'); }
    putchar('"');
  }
  puts("]}"); fflush(stdout);
}
static signed char dot[MAXC];
static double energy(const board *b) {
  dotsOf(b, dot);
  double n = count(dot);
  return n < 0 ? 1e9 : log(n) + dull(b);
}
static void make(int least, int most, int total) {
  static board b, t;
  long tries = 0; int made = 0;
  while (made < total) {
    int kmax = least + ri(most - least + 1), kmin = kmax - 1; // most boards settle at kmax
    b.k = N; // start from plain rows, then stir well
    for (int i = 0; i < N; i++) { b.len[i] = N; for (int j = 0; j < N; j++) b.p[i][j] = i * N + j; own(&b, i); }
    for (int i = 0; i < C * 400; i++) { t = b; if (change(&t, kmin, kmax)) { double d = dull(&t) - dull(&b); if (b.k < kmin || b.k > kmax || d <= 0 || rf() < exp(-d)) b = t; } }
    haveSaved = 0;
    double e = energy(&b);
    if (e > 1e8) continue;
    keep(dot);
    int steps = 60 * N * N / 5;
    for (int i = 0; i < steps && e > 1e-9; i++) {
      t = b;
      if (!change(&t, kmin, kmax)) { i--; continue; }
      double heat = 0.6 * (1 - (double)i / steps) + 0.05, limit = e - heat * log(rf() + 1e-12);
      tries++;
      if (dull(&t) > limit) continue;
      double f = energy(&t);
      if (f <= limit) b = t, e = f, keep(dot);
    }
    if (e > 1e-9 || b.k < kmin || b.k > kmax) continue;
    print(&b); made++;
    if (made % 10 == 0) fprintf(stderr, "size %d: %d/%d, %ld counts\n", N, made, total, tries);
  }
}

int main(int argc, char **argv) {
  if (argc == 7 && !strcmp(argv[1], "make")) {
    setup(atoi(argv[2])); rs = 88172645463325252ull ^ (strtoull(argv[6], 0, 10) * 0x9E3779B97F4A7C15ull);
    for (int i = 0; i < 20; i++) rnd();
    space = malloc(sizeof(entry) * 4 * LIMIT);
    for (int i = 0; i < 2; i++) { tinit(&T[i]); for (int y = 0; y < N; y++) tinit(&rows[i][y]); }
    make(atoi(argv[3]), atoi(argv[4]), atoi(argv[5]));
  } else if (argc == 2 && !strcmp(argv[1], "check")) {
    int n, k;
    while (scanf("%d %d", &n, &k) == 2) {
      setup(n); signed char dot[MAXC]; memset(dot, -1, sizeof dot);
      for (int i = 0; i < k; i++) { int a, z; if (scanf("%d %d", &a, &z) != 2) return 1; dot[a] = dot[z] = i; }
      marks m = {0}; looks = guesses = 0;
      int found = search(&m, dot, 2);
      printf("%d %ld %d\n", found, looks, guesses); fflush(stdout);
    }
  } else { fputs("usage: gen make size kmin kmax count seed | gen check\n", stderr); return 2; }
}
