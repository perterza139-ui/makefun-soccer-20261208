// main.js — Floodlight Cup: boot, main loop, state machine, HUD and game feel.
// Phases: title -> playing -> goal (celebration) -> playing ... -> fulltime.
// The player controls the home outfield player nearest the ball (yellow ring);
// the game auto-switches control to the ball carrier and to the closest
// defender when the ball is loose.
import { VIEW, PITCH, MATCH, pitchCenterX, pitchCenterY, dist, clamp } from './config.js';
import { PALETTE } from './palette.js';
import { Input } from './input.js';
import { Ball } from './ball.js';
import {
  makeTeams, linkTeammates, nearestToBall, bestPassTarget,
  updateTeammateAI, updateOpponentAI,
} from './players.js';
import { drawPitch } from './pitch.js';
import { Crowd } from './crowd.js';
import { Match, setupKickoff } from './match.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);

const teams = makeTeams();
linkTeammates(teams);
const ball = new Ball(pitchCenterX(), pitchCenterY());
const crowd = new Crowd();
const match = new Match();

let controlled = teams.home[9];
let time = 0;
let charge = 0; // 0..1 shot charge while Space is held
let charging = false;
let passLine = null; // {x1,y1,x2,y2,t} brief guide line after a pass
let ownerSince = 0; // time the current owner took the ball (steal grace period)
let lastTime = performance.now();

setupKickoff(teams, ball, 'home');
match.phase = 'title';

function setOwner(p) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = p;
  if (p) {
    p.hasBall = true;
    ball.lastTouch = p.team;
    ownerSince = time;
    // An AI teammate with the ball decides what to do with it within a couple
    // of seconds: shoot in range, or pass. (The human decides for themself.)
    if (p.team === 'home' && p !== controlled) p.decideTimer = 1.5 + Math.random() * 2;
  }
}

function tryPickup() {
  if (ball.owner || ball.z > 18) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 573) return; // too hot to trap; the keeper may still save it
  let best = null;
  let bd = Infinity;
  for (const p of [...teams.home, ...teams.away]) {
    const reach = ball.intendedReceiver === p ? 40 : 24;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < reach && d < bd) {
      bd = d;
      best = p;
    }
  }
  if (best) {
    setOwner(best);
    ball.intendedReceiver = null;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
  }
}

function trySteals() {
  const carrier = ball.owner;
  if (!carrier || ball.z > 6 || time - ownerSince < 0.35) return;
  for (const p of [...teams.home, ...teams.away]) {
    if (p.team === carrier.team || p.tackleTimer > 0) continue;
    if (dist(p.x, p.y, ball.x, ball.y) < 23) {
      p.tackleTimer = MATCH.tackleCooldown;
      setOwner(p);
      return;
    }
  }
}

function tryKeeperSave() {
  if (ball.owner || ball.z > 51) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 400) return;
  for (const gk of [teams.home[0], teams.away[0]]) {
    if (gk.tackleTimer > 0) continue;
    const headingAtGoal = gk.team === 'home' ? ball.vx < -260 : ball.vx > 260;
    if (!headingAtGoal) continue;
    if (dist(gk.x, gk.y, ball.x, ball.y) < 48) {
      gk.tackleTimer = 0.8;
      gk.startDive(ball.y > gk.y ? 1 : -1);
      ball.vx = -ball.vx * 0.45 + (Math.random() - 0.5) * 160;
      ball.vy = (Math.random() - 0.5) * 320;
      ball.vz = 160;
      ball.owner = null;
      return;
    }
  }
}

function doPass(p) {
  const target = bestPassTarget(p, p.teamMates);
  if (!target) return;
  const leadX = target.x + target.vx * 0.25;
  const leadY = target.y + target.vy * 0.25;
  ball.intendedReceiver = target;
  // Long passes fly faster so the flight never exceeds ~0.9s: the arc stays
  // low and the ball still lands exactly on the receiver.
  const d = dist(p.x, p.y, leadX, leadY);
  const speed = Math.max(MATCH.passSpeed, d / 0.9);
  ball.kickTo(leadX, leadY, speed, 44);
  ball.lastTouch = p.team;
  setOwner(null);
  passLine = { x1: p.x, y1: p.y, x2: leadX, y2: leadY, t: 0.35 };
}

function doShoot(p, power, tx, ty) {
  const goalX = p.team === 'home' ? PITCH.right + 16 : PITCH.left - 16;
  const cy = pitchCenterY();
  const aimY = ty !== undefined ? ty : cy + clamp((p.y - cy) * 0.3, -67, 67) + (Math.random() - 0.5) * (1 - power) * 59;
  const aimX = tx !== undefined ? tx : goalX;
  ball.shoot(aimX, aimY, power);
  ball.lastTouch = p.team;
  setOwner(null);
}

function pickControlled() {
  if (ball.owner && ball.owner.team === 'home') {
    controlled = ball.owner;
    return;
  }
  const best = nearestToBall(teams.home, ball);
  if (best !== controlled) {
    const dBest = dist(best.x, best.y, ball.x, ball.y);
    const dCur = dist(controlled.x, controlled.y, ball.x, ball.y);
    if (dBest + 25 < dCur) controlled = best;
  }
}

function updatePlaying(dt) {
  // --- player input: move / sprint / pass / charged shot / click to shoot ---
  const mv = input.moveVector();
  const sprint = input.sprinting();
  if (controlled.hasBall) {
    // Dribbling is a touch slower than running free.
    const m = mv.x !== 0 || mv.y !== 0 ? 0.88 : 1;
    controlled.applyInput(mv.x * m, mv.y * m, sprint, dt);
  } else {
    controlled.applyInput(mv.x, mv.y, sprint, dt);
  }
  if (controlled.hasBall && input.wasPressed('x')) doPass(controlled);
  if (controlled.hasBall && input.down(' ')) {
    charging = true;
    charge = Math.min(1, charge + dt / MATCH.chargeSeconds);
  } else if (charging) {
    charging = false;
    if (controlled.hasBall) doShoot(controlled, Math.max(0.25, charge));
    charge = 0;
  }
  if (input.mouse.clicked && controlled.hasBall) {
    doShoot(controlled, 0.7, input.mouse.x, input.mouse.y);
    charging = false;
    charge = 0;
  }

  // --- AI ---
  pickControlled();
  for (const p of teams.home) {
    if (p !== controlled) updateTeammateAI(p, ball, controlled, dt);
  }
  // An AI teammate with the ball: shoot when in range, else pass once their
  // decision timer runs out — so the ball never stalls on an AI carrier.
  const aiCarrier = ball.owner && ball.owner.team === 'home' && ball.owner !== controlled ? ball.owner : null;
  if (aiCarrier) {
    const goalX = PITCH.right + 16;
    const dGoal = dist(aiCarrier.x, aiCarrier.y, goalX, pitchCenterY());
    if (dGoal < 400 && Math.abs(aiCarrier.y - pitchCenterY()) < 192) {
      doShoot(aiCarrier, 0.6 + Math.random() * 0.4);
    } else if (aiCarrier.decideTimer !== undefined) {
      aiCarrier.decideTimer -= dt;
      if (aiCarrier.decideTimer <= 0) doPass(aiCarrier);
    }
  }
  for (const p of teams.away) {
    updateOpponentAI(p, ball, [...teams.home, ...teams.away], dt, (shooter, tx, ty, power) => {
      if (ball.owner === shooter) doShoot(shooter, power, tx, ty);
    });
  }

  // --- ball interactions ---
  // Goalkeepers distribute quickly instead of holding the ball on their line.
  if (ball.owner && ball.owner.isGoalkeeper && time - ownerSince > 0.8) {
    doPass(ball.owner);
  }
  tryPickup();
  trySteals();
  tryKeeperSave();
  ball.update(dt);
  for (const p of [...teams.home, ...teams.away]) p.step(dt);
  if (passLine) {
    passLine.t -= dt;
    if (passLine.t <= 0) passLine = null;
  }
}

function update(dt) {
  time += dt;
  crowd.update(dt);
  if (match.phase === 'title') {
    if (input.wasPressed('Enter', ' ') || input.mouse.clicked) {
      match.start();
      setupKickoff(teams, ball, 'home');
    }
    return;
  }
  if (match.phase === 'fulltime') {
    if (input.wasPressed('r', 'R', 'Enter', ' ')) {
      match.reset();
      setupKickoff(teams, ball, 'home');
      match.start();
    }
    return;
  }
  if (input.wasPressed('r', 'R')) {
    match.reset();
    setupKickoff(teams, ball, 'home');
    match.start();
    return;
  }
  if (match.phase === 'goal') {
    ball.update(dt);
    const ev = match.update(dt, ball);
    if (ev === 'kickoff') setupKickoff(teams, ball, match.kickoffTeam);
    return;
  }
  // Playing.
  updatePlaying(dt);
  const ev = match.update(dt, ball);
  if (ev === 'goal') crowd.celebrate();
  else if (ev === 'kickoff') setupKickoff(teams, ball, match.kickoffTeam);
}

// ---- drawing ---------------------------------------------------------------

function drawScoreboard() {
  const w = 480;
  const h = 79;
  const x = (VIEW.width - w) / 2;
  const y = 8;
  const flashing = match.flashTimer > 0 && Math.floor(time * 6) % 2 === 0;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = flashing ? 'rgba(255, 210, 63, 0.95)' : PALETTE.hudBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = flashing ? '#ffffff' : 'rgba(255, 255, 255, 0.25)';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fg = flashing ? '#101828' : PALETTE.hudText;
  // Team chips.
  ctx.fillStyle = PALETTE.homeShirt;
  ctx.beginPath();
  ctx.arc(x + 40, y + 28, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.awayShirt;
  ctx.beginPath();
  ctx.arc(x + w - 40, y + 28, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('HOME', x + 104, y + 28);
  ctx.fillText('AWAY', x + w - 104, y + 28);
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(match.scoreText(), x + w / 2, y + 29);
  // Clock, big and yellow.
  ctx.fillStyle = flashing ? '#101828' : PALETTE.hudAccent;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`⏱ ${match.clockText()}`, x + w / 2, y + 64);
  ctx.restore();
}

function drawPlayerMeters() {
  if (match.phase !== 'playing') return;
  const p = controlled;
  const r = MATCH.playerRadius;
  // Stamina bar under the controlled player.
  const w = 59;
  const x = p.x - w / 2;
  const y = p.y + r + 13;
  ctx.fillStyle = 'rgba(8, 14, 34, 0.7)';
  ctx.fillRect(x - 1, y - 1, w + 2, 9);
  ctx.fillStyle = p.stamina < 25 ? '#ff5d5d' : '#7ee081';
  ctx.fillRect(x, y, w * (p.stamina / 100), 7);
  // Shot power bar above the player while charging.
  if (charging) {
    const py = p.y - r - 33;
    ctx.fillStyle = 'rgba(8, 14, 34, 0.7)';
    ctx.fillRect(x - 1, py - 1, w + 2, 11);
    ctx.fillStyle = charge > 0.66 ? '#ff5d5d' : charge > 0.33 ? '#ffd23f' : '#7ee081';
    ctx.fillRect(x, py, w * charge, 9);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POWER', p.x, py - 6);
  }
}

function drawGoalBanner() {
  if (match.phase !== 'goal') return;
  const s = match.goalBanner;
  const scale = 0.6 + 0.4 * Math.min(1, s * 1.4);
  const alpha = Math.min(1, s * 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(VIEW.width / 2, 320);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 118px sans-serif';
  ctx.lineWidth = 13;
  ctx.strokeStyle = 'rgba(16, 24, 40, 0.9)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = PALETTE.goalBanner;
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = 'bold 33px sans-serif';
  ctx.fillStyle = '#ffffff';
  const scorer = match.lastScorer === 'home' ? 'ORANGE' : 'TEAL';
  ctx.fillText(`${scorer} scores — ${match.scoreText()}`, 0, 79);
  ctx.restore();
}

function drawOverlay(title, lines, action) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 69px sans-serif';
  ctx.fillText(title, VIEW.width / 2, 215);
  ctx.font = '26px sans-serif';
  let y = 297;
  for (const line of lines) {
    ctx.fillText(line, VIEW.width / 2, y);
    y += 41;
  }
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 31px sans-serif';
  ctx.fillText(action, VIEW.width / 2, y + 28);
}

function draw() {
  drawPitch(ctx, time);
  // Players sorted by y so nearer players draw over farther ones.
  const all = [...teams.home, ...teams.away].sort((a, b) => a.y - b.y);
  for (const p of all) p.draw(ctx, match.phase === 'playing' && p === controlled);
  ball.draw(ctx);
  if (passLine) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, passLine.t / 0.35) * 0.8;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([11, 8]);
    ctx.beginPath();
    ctx.moveTo(passLine.x1, passLine.y1);
    ctx.lineTo(passLine.x2, passLine.y2);
    ctx.stroke();
    ctx.restore();
  }
  crowd.draw(ctx, time);
  drawPlayerMeters();
  drawScoreboard();
  drawGoalBanner();
  if (match.phase === 'title') {
    drawOverlay('FLOODLIGHT CUP', [
      'Night match under the lights — Orange vs Teal, 11-a-side.',
      'WASD / Arrows — move    X — pass    SPACE (hold) — shoot',
      'SHIFT — sprint (drains stamina)    Click — shoot at the cursor',
      'You control the ringed player nearest the ball. First to the final whistle wins.',
    ], 'Press ENTER to kick off — 90 seconds');
  } else if (match.phase === 'fulltime') {
    const winner = match.homeScore === match.awayScore
      ? 'A draw under the lights.'
      : match.homeScore > match.awayScore ? 'ORANGE wins the Floodlight Cup!' : 'TEAL wins the Floodlight Cup!';
    drawOverlay('FULL TIME', [
      `HOME ${match.scoreText()} AWAY`,
      winner,
    ], 'Press R to play again');
  } else if (match.phase === 'playing') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD move · X pass · SPACE shoot · SHIFT sprint · R restart', VIEW.width / 2, VIEW.height - 13);
  }
}

function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
