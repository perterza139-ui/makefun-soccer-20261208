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

  // Stands: dark bands top and bottom.
  ctx.fillStyle = PALETTE.standBase;
  ctx.fillRect(40, 26, VIEW.width - 80, PITCH.top - 40);
  ctx.fillRect(40, PITCH.bottom + 14, VIEW.width - 80, VIEW.height - PITCH.bottom - 40);
  ctx.fillStyle = PALETTE.standDark;
  ctx.fillRect(40, PITCH.top - 18, VIEW.width - 80, 6);
  ctx.fillRect(40, PITCH.bottom + 14, VIEW.width - 80, 6);

  // Grass: alternating mowing stripes (vertical bands of light/dark green).
  const stripeW = 68;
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
  ctx.lineWidth = 3;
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
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.chalk;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const gx = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 118), cy - 108, 118, 216);
    ctx.strokeRect(Math.min(gx, gx + dir * 52), cy - 62, 52, 124);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 82, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cornerY of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(gx, cornerY, 14, 0, Math.PI * 2);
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
    { x: PITCH.left - 26, y: PITCH.top - 6, aimX: pitchCenterX() - 180, aimY: pitchCenterY() },
    { x: PITCH.right + 26, y: PITCH.top - 6, aimX: pitchCenterX() + 180, aimY: pitchCenterY() },
    { x: PITCH.left - 26, y: PITCH.bottom + 6, aimX: pitchCenterX() - 180, aimY: pitchCenterY() },
    { x: PITCH.right + 26, y: PITCH.bottom + 6, aimX: pitchCenterX() + 180, aimY: pitchCenterY() },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const t of towers) {
    const sway = Math.sin(time * 0.7 + t.x) * 6;
    const grad = ctx.createLinearGradient(t.x, t.y, t.aimX + sway, t.aimY);
    grad.addColorStop(0, PALETTE.floodBeam);
    grad.addColorStop(1, 'rgba(255, 236, 160, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(t.x - 10, t.y);
    ctx.lineTo(t.x + 10, t.y);
    ctx.lineTo(t.aimX + sway + 90, t.aimY + 60);
    ctx.lineTo(t.aimX + sway - 90, t.aimY - 60);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Tower masts and lamp heads (drawn after the beams, on top).
  for (const t of towers) {
    ctx.strokeStyle = '#3a4258';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y + 26);
    ctx.lineTo(t.x, t.y - 6);
    ctx.stroke();
    ctx.fillStyle = PALETTE.floodCore;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.floodGlow;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 8, 13, 0, Math.PI * 2);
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
  const wave = Math.sin(time * 6) * 3;
  for (const x of [PITCH.left, PITCH.right]) {
    for (const y of [PITCH.top, PITCH.bottom]) {
      ctx.strokeStyle = '#e8e4d8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 18);
      ctx.stroke();
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath();
      ctx.moveTo(x, y - 18);
      ctx.lineTo(x + 12, y - 14 + wave * 0.4);
      ctx.lineTo(x, y - 10);
      ctx.closePath();
      ctx.fill();
    }
  }
}
