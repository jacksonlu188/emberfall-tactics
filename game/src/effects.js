// Particles, floating combat text and the small tween queue that animates a turn.

export const particles = [];
export const floaters = [];
const tweens = [];

export function burst(x, y, color, count = 16, speed = 130) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      life: 0, ttl: 0.45 + Math.random() * 0.5, size: 2 + Math.random() * 4, color,
    });
  }
}

export function embers(x, y, count = 3) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 44, y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 22, vy: -34 - Math.random() * 40,
      life: 0, ttl: 0.9 + Math.random() * 0.9, size: 1.6 + Math.random() * 2.6,
      color: Math.random() < 0.5 ? '#ffb347' : '#ff7a2f',
    });
  }
}

export function floatText(x, y, text, color = '#ffffff', size = 26) {
  floaters.push({ x, y, text, color, size, life: 0, ttl: 1.25 });
}

/** Queue an animation step: fn(progress 0..1) each frame, then onDone. Steps run in order. */
export function animate(duration, fn, onDone) {
  tweens.push({ t: 0, duration, fn, onDone });
}

export function wait(seconds, onDone) {
  animate(seconds, () => {}, onDone);
}

export function animating() {
  return tweens.length > 0;
}

export function updateEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.ttl) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.vx *= 0.985;
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life += dt; f.y -= 42 * dt;
    if (f.life >= f.ttl) floaters.splice(i, 1);
  }
  if (tweens.length) {
    const tw = tweens[0];
    tw.t += dt;
    const p = Math.min(1, tw.t / tw.duration);
    tw.fn(p);
    if (p >= 1) { tweens.shift(); tw.onDone?.(); }
  }
}

export const easeInOut = (p) => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
export const easeOut = (p) => 1 - Math.pow(1 - p, 3);
