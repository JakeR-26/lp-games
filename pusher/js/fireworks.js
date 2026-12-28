// Fireworks over the machine. Only draws while there is something in the air.
const COLOURS = ['#ffd24a', '#ff6fa5', '#7fe0ff', '#fff3d6', '#9dff9a', '#ff9a4a'];
const FALL = 260, SPARKS = 90;

export function createFireworks(canvas) {
  const g = canvas.getContext('2d');
  let rockets = [], sparks = [], w = 0, h = 0, drawn = false;
  const near = (a, b) => a + Math.random() * (b - a);

  function resize() {
    const k = Math.min(devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = 'round';
  }
  /** Send one up from the bottom. onBang is told how far across it is, from -9 to 9 like the coins, when it bursts. */
  function launch(onBang) {
    if (!w) resize();
    const x = w / 2 + near(-.42, .42) * Math.min(w, h), top = h * near(.12, .45), time = near(.55, .8);
    rockets.push({ x, y: h, vx: near(-30, 30), vy: (top - h) / time, left: time, onBang });
  }
  function burst(r) {
    const colour = COLOURS[Math.random() * COLOURS.length | 0], other = COLOURS[Math.random() * COLOURS.length | 0], size = Math.min(w, h) * near(.55, .95);
    for (let i = 0; i < SPARKS; i++) {
      const a = i / SPARKS * 2 * Math.PI + near(-.04, .04), v = size * (i % 3 ? near(.8, 1) : near(.3, .6));
      sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: near(.9, 1.5), colour: i % 3 ? colour : other });
    }
    r.onBang?.((r.x / w - .5) * 18);
  }
  function step(dt) {
    if (!rockets.length && !sparks.length) {
      if (drawn) { g.clearRect(0, 0, w, h); drawn = false; }
      return;
    }
    g.clearRect(0, 0, w, h); drawn = true;
    g.lineWidth = 3; g.strokeStyle = '#ffe9b0'; g.globalAlpha = .9;
    rockets = rockets.filter(r => {
      r.x += r.vx * dt; r.y += r.vy * dt; r.left -= dt;
      if (r.left <= 0) { burst(r); return false; }
      g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x - r.vx * .05, r.y - r.vy * .05); g.stroke();
      return true;
    });
    const drag = Math.exp(-2.2 * dt);
    sparks = sparks.filter(s => {
      s.age += dt;
      if (s.age >= s.life) return false;
      s.vx *= drag; s.vy = s.vy * drag + FALL * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      g.globalAlpha = Math.min(1, 2 * (1 - s.age / s.life)); g.strokeStyle = s.colour;
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * .06, s.y - s.vy * .06); g.stroke();
      return true;
    });
    g.globalAlpha = 1;
  }
  return { launch, step, resize, get flying() { return rockets.length + sparks.length > 0; } };
}
