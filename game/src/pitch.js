// pitch.js — draws the stadium: night sky, stands, striped grass, chalk lines,
// goals with nets, floodlight towers and beams, vignette and hand-drawn grain.
import { PALETTE } from './palette.js';
import { PITCH, VIEW, GOAL, pitchCenterX, pitchCenterY } from './config.js';

// A small pre-rendered grain tile, stamped over the grass for a hand-drawn feel.
function makeGrainTile() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    g.fillStyle = Math.random() < 0.5 ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.05)';
    g.fillRect(x, y, 1.4, 1.4);
  }
  return c;
}

let grainTile = null;

export function drawPitch(ctx, time) {
  if (!grainTile) grainTile = makeGrainTile();

  // Night sky gradient above and behind the stands.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stands: dark bands top and bottom, covering the full crowd rows.
  ctx.fillStyle = PALETTE.standBase;
  ctx.fillRect(53, 33, VIEW.width - 106, 74);
  ctx.fillRect(53, PITCH.bottom + 8, VIEW.width - 106, 74);
  // Front lip of each stand, just outside the nearest row's feet.
  ctx.fillStyle = PALETTE.standDark;
  ctx.fillRect(53, 100, VIEW.width - 106, 8);
  ctx.fillRect(53, PITCH.bottom + 8, VIEW.width - 106, 8);

  // Grass: alternating mowing stripes (vertical bands of light/dark green).
  const stripeW = 91;
  for (let x = PITCH.left; x < PITCH.right; x += stripeW) {
    const i = Math.floor((x - PITCH.left) / stripeW);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
    ctx.fillRect(x, PITCH.top, Math.min(stripeW, PITCH.right - x), PITCH.bottom - PITCH.top);
  }
  // Hand-drawn grain over the grass.
  const pattern = ctx.createPattern(grainTile, 'repeat');
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = pattern;
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.restore();

  // Floodlight beams: warm cones from the four corner towers.
  drawFloodlights(ctx, time);

  // Chalk lines.
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  const cx = pitchCenterX();
  const cy = pitchCenterY();
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.top);
  ctx.lineTo(cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 79, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.chalk;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const gx = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 157), cy - 138, 157, 276);
    ctx.strokeRect(Math.min(gx, gx + dir * 69), cy - 79, 69, 159);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 109, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cornerY of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(gx, cornerY, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawGoals(ctx);
  drawCornerFlags(ctx, time);

  // Vignette: darkened corners so the floodlit centre pops.
  const vig = ctx.createRadialGradient(
    cx, cy, Math.min(VIEW.width, VIEW.height) * 0.42,
    cx, cy, Math.max(VIEW.width, VIEW.height) * 0.72,
  );
  vig.addColorStop(0, 'rgba(4, 8, 24, 0)');
  vig.addColorStop(1, PALETTE.vignette);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawFloodlights(ctx, time) {
  // Four towers just outside the pitch corners, with swaying warm beams.
  const towers = [
    { x: PITCH.left - 35, y: PITCH.top - 8, aimX: pitchCenterX() - 240, aimY: pitchCenterY() },
    { x: PITCH.right + 35, y: PITCH.top - 8, aimX: pitchCenterX() + 240, aimY: pitchCenterY() },
    { x: PITCH.left - 35, y: PITCH.bottom + 8, aimX: pitchCenterX() - 240, aimY: pitchCenterY() },
    { x: PITCH.right + 35, y: PITCH.bottom + 8, aimX: pitchCenterX() + 240, aimY: pitchCenterY() },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const t of towers) {
    const sway = Math.sin(time * 0.7 + t.x) * 8;
    const grad = ctx.createLinearGradient(t.x, t.y, t.aimX + sway, t.aimY);
    grad.addColorStop(0, PALETTE.floodBeam);
    grad.addColorStop(1, 'rgba(255, 236, 160, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(t.x - 13, t.y);
    ctx.lineTo(t.x + 13, t.y);
    ctx.lineTo(t.aimX + sway + 120, t.aimY + 77);
    ctx.lineTo(t.aimX + sway - 120, t.aimY - 77);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Tower masts and lamp heads (drawn after the beams, on top).
  for (const t of towers) {
    ctx.strokeStyle = '#3a4258';
    ctx.lineWidth = 5.3;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y + 33);
    ctx.lineTo(t.x, t.y - 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.floodCore;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 10, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.floodGlow;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 10, 17, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGoals(ctx) {
  const cy = pitchCenterY();
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.left : PITCH.right;
    const out = side === 'left' ? -1 : 1;
    const x0 = gx;
    const x1 = gx + out * GOAL.depth;
    // Net: translucent white mesh behind the mouth.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(Math.min(x0, x1), cy - GOAL.mouthHalf, GOAL.depth, GOAL.mouthHalf * 2);
    ctx.strokeStyle = PALETTE.goalNet;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = cy - GOAL.mouthHalf + (i * GOAL.mouthHalf * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x1), y);
      ctx.lineTo(Math.max(x0, x1), y);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i++) {
      const x = Math.min(x0, x1) + (i * GOAL.depth) / 3;
      ctx.beginPath();
      ctx.moveTo(x, cy - GOAL.mouthHalf);
      ctx.lineTo(x, cy + GOAL.mouthHalf);
      ctx.stroke();
    }
    // Frame: two posts and the crossbar.
    ctx.strokeStyle = PALETTE.goalFrame;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, cy - GOAL.mouthHalf);
    ctx.lineTo(x0, cy - GOAL.mouthHalf);
    ctx.lineTo(x0, cy + GOAL.mouthHalf);
    ctx.lineTo(x1, cy + GOAL.mouthHalf);
    ctx.stroke();
  }
}

function drawCornerFlags(ctx, time) {
  const wave = Math.sin(time * 6) * 4;
  for (const x of [PITCH.left, PITCH.right]) {
    for (const y of [PITCH.top, PITCH.bottom]) {
      ctx.strokeStyle = '#e8e4d8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 23);
      ctx.stroke();
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath();
      ctx.moveTo(x, y - 23);
      ctx.lineTo(x + 16, y - 18 + wave * 0.4);
      ctx.lineTo(x, y - 13);
      ctx.closePath();
      ctx.fill();
    }
  }
}
