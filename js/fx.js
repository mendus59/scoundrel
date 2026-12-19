// Visual effects: particle canvas (embers, sparks, heal motes, blood), floating numbers,
// screen shake, colour flashes and slash streaks.

const canvas = document.getElementById('fx-canvas');
const g = canvas.getContext('2d');
let W = 0;
let H = 0;
let dpr = 1;
const particles = [];
const embers = [];

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const rand = (a, b) => a + Math.random() * (b - a);

function spawnEmber(initial) {
  embers.push({
    x: rand(0, W),
    y: initial ? rand(0, H) : H + 10,
    vx: rand(-0.2, 0.2),
    vy: rand(-0.6, -0.2),
    r: rand(0.6, 2.2),
    life: rand(0.5, 1),
    phase: rand(0, Math.PI * 2),
  });
}
for (let i = 0; i < 50; i++) spawnEmber(true);

export function burst(x, y, kind, count = 30) {
  for (let i = 0; i < count; i++) {
    const p = { x, y, age: 0, kind };
    if (kind === 'spark') {
      const a = rand(0, Math.PI * 2);
      const s = rand(2, 9);
      Object.assign(p, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), r: rand(1, 2.5), color: [255, rand(180, 240), 90], drag: 0.92, grav: 0.15 });
    } else if (kind === 'blood') {
      const a = rand(-Math.PI, 0);
      const s = rand(2, 8);
      Object.assign(p, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 1.1), r: rand(2, 4.5), color: [rand(170, 220), 20, 30], drag: 0.97, grav: 0.35 });
    } else if (kind === 'heal') {
      Object.assign(p, { x: x + rand(-70, 70), y: y + rand(-10, 30), vx: rand(-0.4, 0.4), vy: rand(-2.5, -0.8), life: rand(0.8, 1.6), r: rand(1.5, 4), color: [rand(80, 140), 255, rand(140, 200)], drag: 0.99, grav: -0.02, twinkle: true });
    } else if (kind === 'gold') {
      const a = rand(0, Math.PI * 2);
      const s = rand(1, 7);
      Object.assign(p, { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3, life: rand(1, 2.2), r: rand(2, 4), color: [255, rand(190, 225), 80], drag: 0.98, grav: 0.08, twinkle: true });
    } else if (kind === 'smoke') {
      Object.assign(p, { x: x + rand(-40, 40), y: y + rand(-50, 50), vx: rand(-0.6, 0.6), vy: rand(-1.4, -0.3), life: rand(0.7, 1.4), r: rand(8, 20), color: [rand(90, 130), rand(80, 110), rand(110, 150)], drag: 0.98, grav: -0.01, soft: true });
    } else if (kind === 'shard') {
      const a = rand(0, Math.PI * 2);
      const s = rand(2, 7);
      Object.assign(p, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.9), r: rand(1.5, 3), color: [200, 230, 255], drag: 0.95, grav: 0.25 });
    }
    particles.push(p);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';

  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.phase += dt * 2;
    e.x += e.vx + Math.sin(e.phase) * 0.3;
    e.y += e.vy;
    if (e.y < -10) {
      embers.splice(i, 1);
      spawnEmber(false);
      continue;
    }
    const a = 0.35 + 0.35 * Math.sin(e.phase * 2.3);
    g.fillStyle = `rgba(255,${140 + 60 * e.life | 0},60,${a * e.life})`;
    g.beginPath();
    g.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    g.fill();
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age > p.life) {
      particles.splice(i, 1);
      continue;
    }
    p.vx *= p.drag;
    p.vy = p.vy * p.drag + p.grav;
    p.x += p.vx;
    p.y += p.vy;
    const t = 1 - p.age / p.life;
    let alpha = t;
    if (p.twinkle) alpha *= 0.6 + 0.4 * Math.sin(p.age * 25);
    const [r, gg, b] = p.color;
    if (p.kind === 'blood' || p.soft) g.globalCompositeOperation = 'source-over';
    else g.globalCompositeOperation = 'lighter';
    if (p.soft) {
      const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * (2 - t));
      grad.addColorStop(0, `rgba(${r | 0},${gg | 0},${b | 0},${alpha * 0.35})`);
      grad.addColorStop(1, `rgba(${r | 0},${gg | 0},${b | 0},0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(p.x, p.y, p.r * (2 - t), 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = `rgba(${r | 0},${gg | 0},${b | 0},${alpha})`;
      g.beginPath();
      g.arc(p.x, p.y, p.r * (p.kind === 'spark' ? t + 0.3 : 1), 0, Math.PI * 2);
      g.fill();
      if (p.kind === 'spark' || p.kind === 'heal' || p.kind === 'gold') {
        g.fillStyle = `rgba(${r | 0},${gg | 0},${b | 0},${alpha * 0.25})`;
        g.beginPath();
        g.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.globalCompositeOperation = 'source-over';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- DOM effects ----

const layer = document.getElementById('fx-layer');

export function center(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function floatText(x, y, text, cls) {
  const el = document.createElement('div');
  el.className = `float-text ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

export function shake(intensity = 1) {
  const scene = document.getElementById('scene');
  scene.animate(
    Array.from({ length: 8 }, (_, i) => {
      const m = intensity * (1 - i / 8) * 12;
      return { transform: `translate(${rand(-m, m)}px, ${rand(-m, m)}px) rotate(${rand(-m, m) * 0.05}deg)` };
    }).concat([{ transform: 'none' }]),
    { duration: 420, easing: 'ease-out' },
  );
}

export function flash(kind) {
  const el = document.getElementById('flash');
  el.className = `flash ${kind}`;
  void el.offsetWidth;
  el.classList.add('on');
}

export function slash(x, y, angle = -30, cls = '') {
  const el = document.createElement('div');
  el.className = `slash-streak ${cls}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.setProperty('--angle', `${angle}deg`);
  layer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

export function claws(x, y) {
  const el = document.createElement('div');
  el.className = 'claw-marks';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.innerHTML = '<i></i><i></i><i></i>';
  layer.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

export function impact(x, y, cls = '') {
  const el = document.createElement('div');
  el.className = `impact-ring ${cls}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}
