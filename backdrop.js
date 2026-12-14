/**
 * Dark-space ASCII backdrop:
 * - Subtle twinkling ASCII starfield (., +, *, ✦)
 * - Drifting dusty-pink and lavender ASCII petals (❀, ✾, *, ~) along the left & right flanks
 *   that gently repel from the user's cursor or touch pointer.
 */

const STAR_CHARS = ['.', '.', '.', '+', '+', '*', '✦'];
const STAR_COLORS = ['#f8fafc', '#e2e8f0', '#94a3b8', '#c4b5fd', '#d896b0'];

const PETAL_CHARS = ['❀', '✾', '*', '~'];
const PETAL_COLORS = [
  '#d896b0', // dusty rose-pink
  '#e3a8bf', // soft pink
  '#c27b97', // muted rose
  '#b8a4e3', // lavender
  '#cbbbe8', // pale lavender
  '#9e8ad1', // twilight lavender
];

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export class SpaceBackdrop {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reducedMotion = reducedMotion;

    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.stars = [];
    this.petals = [];

    this.pointer = {
      active: false,
      x: -9999,
      y: -9999,
    };

    this.resize();
  }

  setReducedMotion(reduced) {
    this.reducedMotion = reduced;
  }

  setPointer(x, y, active = true) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
  }

  clearPointer() {
    this.pointer.active = false;
  }

  getFlankBounds() {
    const w = this.width;
    const frameWidth = Math.min(560, Math.max(280, w - 28));
    const centerLeft = (w - frameWidth) * 0.5;
    const centerRight = centerLeft + frameWidth;

    const leftMin = 6;
    const leftMax = Math.max(46, Math.min(centerLeft + 18, w * 0.28));
    const rightMin = Math.min(w - 46, Math.max(centerRight - 18, w * 0.72));
    const rightMax = w - 6;

    return { leftMin, leftMax, rightMin, rightMax };
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.initParticles();
  }

  initParticles() {
    const area = this.width * this.height;
    const starCount = Math.max(65, Math.min(150, Math.floor(area / 9500)));
    const petalCount = this.width < 520 ? 24 : 38;

    this.stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      char: pickRandom(STAR_CHARS),
      color: pickRandom(STAR_COLORS),
      size: randomBetween(10, 15),
      baseAlpha: randomBetween(0.18, 0.72),
      twinkleAmp: randomBetween(0.12, 0.35),
      speed: randomBetween(0.7, 2.2),
      phase: Math.random() * Math.PI * 2,
    }));

    this.petals = Array.from({ length: petalCount }, (_, idx) => {
      const side = idx % 2 === 0 ? 'left' : 'right';
      return this.createPetal(side, Math.random() * this.height);
    });
  }

  createPetal(side, startY = -20) {
    const { leftMin, leftMax, rightMin, rightMax } = this.getFlankBounds();
    const homeX =
      side === 'left'
        ? randomBetween(leftMin, leftMax)
        : randomBetween(rightMin, rightMax);

    return {
      side,
      homeX,
      x: homeX,
      y: startY,
      vx: 0,
      vy: 0,
      fallSpeed: randomBetween(18, 36),
      swayAmp: randomBetween(8, 22),
      swayFreq: randomBetween(0.5, 1.25),
      phase: Math.random() * Math.PI * 2,
      char: pickRandom(PETAL_CHARS),
      color: pickRandom(PETAL_COLORS),
      size: randomBetween(12, 17),
      alpha: randomBetween(0.45, 0.86),
    };
  }

  update(dt, elapsed) {
    if (this.reducedMotion) return;

    const { leftMin, leftMax, rightMin, rightMax } = this.getFlankBounds();
    const repelRadius = this.width < 520 ? 105 : 145;
    const repelStrength = 520;

    for (const p of this.petals) {
      const swayVel = Math.cos(elapsed * p.swayFreq + p.phase) * p.swayAmp * 0.45;
      p.y += (p.fallSpeed + p.vy) * dt;
      p.x += (swayVel + p.vx) * dt;

      const targetX = p.homeX + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;
      p.vx += (targetX - p.x) * 0.65 * dt;

      if (this.pointer.active) {
        const dx = p.x - this.pointer.x;
        const dy = p.y - this.pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < repelRadius * repelRadius && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / repelRadius;
          const impulse = falloff * falloff * repelStrength * dt;
          p.vx += (dx / dist) * impulse;
          p.vy += (dy / dist) * impulse * 0.65;
        }
      }

      const damping = Math.pow(0.92, dt * 60);
      p.vx *= damping;
      p.vy *= damping;

      if (p.y > this.height + 24) {
        p.homeX =
          p.side === 'left'
            ? randomBetween(leftMin, leftMax)
            : randomBetween(rightMin, rightMax);
        p.x = p.homeX;
        p.y = -20;
        p.vx = 0;
        p.vy = 0;
      }
    }
  }

  render(elapsed) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 1. Twinkling ASCII starfield
    for (const s of this.stars) {
      const twinkle = this.reducedMotion
        ? 0
        : Math.sin(elapsed * s.speed + s.phase) * s.twinkleAmp;
      const alpha = Math.max(0.08, Math.min(0.92, s.baseAlpha + twinkle));

      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.font = `400 ${s.size}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillText(s.char, s.x, s.y);
    }

    // 2. Drifting dusty-pink and lavender ASCII petals along left & right sides
    for (const p of this.petals) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.font = `400 ${p.size}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillText(p.char, p.x, p.y);
    }

    ctx.globalAlpha = 1;
  }
}
