// crowd.js — the stands: coloured-dot spectators, the Mexican wave on goals,
// and confetti rain. The crowd is generated once (seeded) so it stays put.
import { PALETTE } from './palette.js';
import { PITCH, VIEW } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Crowd {
  constructor() {
    const rand = mulberry32(20261208);
    this.dots = [];
    // Two stands: a strip above the pitch and one below it.
    for (const band of [
      { y0: 34, y1: PITCH.top - 14 },
      { y0: PITCH.bottom + 14, y1: VIEW.height - 34 },
    ]) {
      for (let y = band.y0 + 5; y < band.y1; y += 11) {
        for (let x = 58; x < VIEW.width - 52; x += 11) {
          this.dots.push({
            x: x + (rand() - 0.5) * 6,
            y: y + (rand() - 0.5) * 4,
            r: 2.6 + rand() * 2.2,
            color: PALETTE.crowdDots[Math.floor(rand() * PALETTE.crowdDots.length)],
            phase: rand() * Math.PI * 2,
            waveOffset: (x / VIEW.width) * Math.PI * 4,
          });
        }
      }
    }
    this.waveTime = -1; // seconds since the last goal wave started, -1 = idle
    this.confetti = [];
  }

  celebrate() {
    this.waveTime = 0;
    const rand = Math.random;
    for (let i = 0; i < 160; i++) {
      this.confetti.push({
        x: 60 + rand() * (VIEW.width - 120),
        y: -10 - rand() * 120,
        vx: (rand() - 0.5) * 60,
        vy: 90 + rand() * 140,
        size: 3 + rand() * 5,
        color: PALETTE.confetti[Math.floor(rand() * PALETTE.confetti.length)],
        rot: rand() * Math.PI * 2,
        vr: (rand() - 0.5) * 8,
      });
    }
  }

  update(dt) {
    if (this.waveTime >= 0) {
      this.waveTime += dt;
      if (this.waveTime > 3.2) this.waveTime = -1;
    }
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    }
    this.confetti = this.confetti.filter((c) => c.y < VIEW.height + 20);
  }

  draw(ctx, time) {
    for (const d of this.dots) {
      let lift = 0;
      let scale = 1;
      if (this.waveTime >= 0) {
        // The wave rolls across the stands: dots jump as the crest passes.
        const crest = Math.sin(d.waveOffset - this.waveTime * 5);
        if (crest > 0.86) {
          lift = -7 * (crest - 0.86) * 7;
          scale = 1.25;
        }
      } else {
        // Idle bounce: the crowd never sits perfectly still.
        lift = Math.sin(time * 2 + d.phase) * 0.8;
      }
      ctx.beginPath();
      ctx.arc(d.x, d.y + lift, d.r * scale, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.fill();
    }
    // Confetti rain on top of everything in the stands.
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
  }
}
