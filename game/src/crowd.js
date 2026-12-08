// crowd.js — the stands: seated spectators with heads, shirts and arms,
// the Mexican wave on goals, and confetti rain. The crowd is generated once
// (seeded) so it stays put. Two rows per stand, staggered, back rows a touch
// smaller for depth; people sit on terrace steps, not on the sky.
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

// Terrace rows: baseline y (feet), scale, x-stagger. Back rows sit higher
// on screen and slightly smaller; front rows are nearer the viewer.
const ROWS = [
  { baseY: 69, scale: 1.17, stagger: 0 }, // top stand, back
  { baseY: 95, scale: 1.33, stagger: 9 }, // top stand, front
  { baseY: 691, scale: 1.2, stagger: 9 }, // bottom stand, back
  { baseY: 717, scale: 1.4, stagger: 0 }, // bottom stand, front
];

// Vertical aisles (x ranges with no seats) so the stands read as stands.
const AISLES = [
  { x0: 333, x1: 371 },
  { x0: 909, x1: 947 },
];

const HATS = ['#ff7a1a', '#0e7c86', '#f4f1de', '#ffd23f'];

export class Crowd {
  constructor() {
    const rand = mulberry32(20261208);
    this.people = [];
    for (const row of ROWS) {
      for (let x = 83; x <= 1197; x += 19) {
        if (AISLES.some((a) => x > a.x0 && x < a.x1)) continue;
        this.people.push({
          x: x + row.stagger + (rand() - 0.5) * 3,
          baseY: row.baseY,
          scale: row.scale * (0.94 + rand() * 0.12),
          shirt: PALETTE.crowdShirts[Math.floor(rand() * PALETTE.crowdShirts.length)],
          skin: PALETTE.skin[Math.floor(rand() * PALETTE.skin.length)],
          hair: PALETTE.hair[Math.floor(rand() * PALETTE.hair.length)],
          hat: rand() < 0.15 ? HATS[Math.floor(rand() * HATS.length)] : null,
          headR: 3.9 + rand() * 0.7,
          phase: rand() * Math.PI * 2,
          waveOffset: (x / VIEW.width) * Math.PI * 4,
        });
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
        x: 80 + rand() * (VIEW.width - 160),
        y: -13 - rand() * 154,
        vx: (rand() - 0.5) * 80,
        vy: 115 + rand() * 179,
        size: 4 + rand() * 6.7,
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
    this.confetti = this.confetti.filter((c) => c.y < VIEW.height + 27);
  }

  drawPerson(ctx, p, lift, armsUp) {
    ctx.save();
    ctx.translate(p.x, p.baseY + lift);
    ctx.scale(p.scale, p.scale);
    // Torso: rounded shirt, slightly shaded at the bottom.
    ctx.fillStyle = p.shirt;
    ctx.beginPath();
    ctx.roundRect(-5, -11, 10, 11, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.roundRect(-5, -4, 10, 4, 2);
    ctx.fill();
    // Arms: at the sides when idle, thrown up when the wave passes.
    ctx.strokeStyle = p.shirt;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (armsUp) {
      ctx.moveTo(-4.5, -9);
      ctx.lineTo(-7.5, -17);
      ctx.moveTo(4.5, -9);
      ctx.lineTo(7.5, -17);
    } else {
      ctx.moveTo(-4.5, -9);
      ctx.lineTo(-6, -2);
      ctx.moveTo(4.5, -9);
      ctx.lineTo(6, -2);
    }
    ctx.stroke();
    // Head: skin circle.
    ctx.beginPath();
    ctx.arc(0, -14.5, p.headR, 0, Math.PI * 2);
    ctx.fillStyle = p.skin;
    ctx.fill();
    // Hair cap, or a team-coloured beanie for the lucky few.
    if (p.hat) {
      ctx.fillStyle = p.hat;
      ctx.beginPath();
      ctx.arc(0, -15.2, p.headR + 0.2, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-p.headR - 0.2, -15.8, (p.headR + 0.2) * 2, 1.8);
    } else {
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.arc(0, -15.2, p.headR, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
    }
    ctx.restore();
  }

  draw(ctx, time) {
    // Terrace step edges: one line under each row's feet.
    ctx.fillStyle = '#39415a';
    for (const row of ROWS) {
      ctx.fillRect(53, row.baseY + 1, VIEW.width - 106, 3);
    }
    for (const p of this.people) {
      let lift = 0;
      let armsUp = false;
      if (this.waveTime >= 0) {
        // The wave rolls across the stands: people jump and throw their
        // arms up as the crest passes.
        const crest = Math.sin(p.waveOffset - this.waveTime * 5);
        if (crest > 0.86) {
          lift = -12 * (crest - 0.86) * 7;
          armsUp = true;
        }
      } else {
        // Idle bounce: the crowd never sits perfectly still.
        lift = Math.sin(time * 2 + p.phase) * 1.1;
      }
      this.drawPerson(ctx, p, lift, armsUp);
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
