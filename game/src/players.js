// players.js — the footballers: round cartoon players with shadows, running
// arm swings, stamina, and AI (support runs, pressing, shooting, goalkeeping).
import { MATCH, PITCH, GOAL, clamp, dist, spot, pitchCenterY } from './config.js';
import { PALETTE } from './palette.js';

let skinIndex = 0;

export class Player {
  constructor(team, index, x, y) {
    this.team = team; // 'home' (orange) or 'away' (teal)
    this.index = index;
    this.role = team === 'home' ? 'home' : 'away';
    this.line = index === 0 ? 'GK' : index <= 4 ? 'DF' : index <= 8 ? 'MF' : 'FW';
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.faceX = team === 'home' ? 1 : -1; // home attacks right
    this.faceY = 0;
    this.stamina = 100;
    this.sprinting = false;
    this.tackleTimer = 0; // cooldown after a steal
    this.runPhase = Math.random() * Math.PI * 2;
    this.dive = 0; // goalkeeper dive: -1 left, 0 none, 1 right (visual + burst)
    this.diveTimer = 0;
    this.skin = PALETTE.skin[skinIndex % PALETTE.skin.length];
    this.hair = PALETTE.hair[skinIndex % PALETTE.hair.length];
    skinIndex += 1;
    this.homeX = x;
    this.homeY = y;
    this.hasBall = false;
  }

  get isGoalkeeper() {
    return this.index === 0;
  }

  get attackDir() {
    return this.team === 'home' ? 1 : -1;
  }

  resetToSpot() {
    const s = spot(this.team, this.index);
    this.x = s.x;
    this.y = s.y;
    this.homeX = s.x;
    this.homeY = s.y;
    this.vx = 0;
    this.vy = 0;
    this.faceX = this.attackDir;
    this.faceY = 0;
    this.stamina = 100;
    this.dive = 0;
    this.diveTimer = 0;
    this.hasBall = false;
  }

  moveToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    const s = Math.min(speed, d / Math.max(dt, 0.001));
    this.vx = (dx / d) * s;
    this.vy = (dy / d) * s;
    this.faceX = dx / d;
    this.faceY = dy / d;
  }

  // Controlled movement: direct velocity from input, with sprint + stamina.
  applyInput(mx, my, sprinting, dt) {
    let speed = MATCH.walkSpeed;
    this.sprinting = false;
    if (sprinting && this.stamina > 1 && (mx !== 0 || my !== 0)) {
      speed = MATCH.sprintSpeed;
      this.sprinting = true;
      this.stamina = Math.max(0, this.stamina - MATCH.sprintDrain * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + MATCH.staminaRegen * dt);
    }
    this.vx = mx * speed;
    this.vy = my * speed;
    if (mx !== 0 || my !== 0) {
      this.faceX = mx;
      this.faceY = my;
    }
  }

  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Stay on the pitch (goalkeepers may step a little into their net).
    const margin = this.isGoalkeeper ? 10 : 0;
    this.x = clamp(this.x, PITCH.left - margin, PITCH.right + margin);
    this.y = clamp(this.y, PITCH.top + 4, PITCH.bottom - 4);
    const speed = Math.hypot(this.vx, this.vy);
    this.runPhase += dt * (4 + speed * 0.045);
    if (this.tackleTimer > 0) this.tackleTimer -= dt;
    if (this.diveTimer > 0) {
      this.diveTimer -= dt;
      if (this.diveTimer <= 0) this.dive = 0;
    }
  }

  // A goalkeeper dive: a fast lateral burst toward the ball's line.
  startDive(dir) {
    if (this.diveTimer > 0) return;
    this.dive = dir;
    this.diveTimer = 0.55;
    this.vy = dir * 550;
  }

  draw(ctx, selected) {
    const r = MATCH.playerRadius;
    // Shadow on the grass.
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + r * 0.85, r * 0.95, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 20, 10, 0.32)';
    ctx.fill();

    const swing = Math.sin(this.runPhase) * (Math.hypot(this.vx, this.vy) > 40 ? 6.7 : 2);
    const shirt = this.team === 'home' ? PALETTE.homeShirt : PALETTE.awayShirt;
    const shirtDark = this.team === 'home' ? PALETTE.homeShirtDark : PALETTE.awayShirtDark;
    const shorts = this.team === 'home' ? PALETTE.homeShorts : PALETTE.awayShorts;
    const diving = this.dive !== 0 && this.diveTimer > 0;

    ctx.save();
    ctx.translate(this.x, this.y);
    if (diving) ctx.rotate(this.dive * 0.9);

    // Legs: two little boots stepping with the run.
    ctx.fillStyle = '#22242a';
    ctx.beginPath();
    ctx.arc(-6, r * 0.62 + swing * 0.4, 4.5, 0, Math.PI * 2);
    ctx.arc(6, r * 0.62 - swing * 0.4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Shorts.
    ctx.fillStyle = shorts;
    ctx.beginPath();
    ctx.arc(0, r * 0.42, r * 0.52, 0, Math.PI);
    ctx.fill();
    // Arms: swinging with the run, in shirt colour.
    ctx.strokeStyle = shirt;
    ctx.lineWidth = 5.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.1);
    ctx.lineTo(-r * 0.95, r * 0.28 + swing);
    ctx.moveTo(r * 0.72, -r * 0.1);
    ctx.lineTo(r * 0.95, r * 0.28 - swing);
    ctx.stroke();
    // Body: a round shirt.
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = shirt;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = shirtDark;
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.index + 1), 0, 1);
    // Head: skin circle with hair cap and eyes looking toward facing.
    const hx = this.faceX * 2.6;
    const hy = -r * 0.78 + this.faceY * 2;
    ctx.beginPath();
    ctx.arc(hx, hy, r * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = this.skin;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy - 2, r * 0.52, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fillStyle = this.hair;
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(hx - 3.3 + this.faceX * 2, hy + 0.7, 1.7, 0, Math.PI * 2);
    ctx.arc(hx + 3.3 + this.faceX * 2, hy + 0.7, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Selection ring under the controlled player.
    if (selected) {
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + r * 0.95, r + 9, (r + 9) * 0.45, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - r - 19);
      ctx.lineTo(this.x - 8, this.y - r - 29);
      ctx.lineTo(this.x + 8, this.y - r - 29);
      ctx.closePath();
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
    }

    // Sprinting puffs + low-stamina warning.
    if (this.sprinting) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(this.x - this.faceX * r, this.y + r * 0.7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.stamina < 25 && selected) {
      ctx.fillStyle = '#ff5d5d';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TIRED', this.x, this.y - r - 33);
    }
  }
}

export function makeTeams() {
  const home = [];
  const away = [];
  for (let i = 0; i < 11; i++) {
    const hs = spot('home', i);
    const as = spot('away', i);
    home.push(new Player('home', i, hs.x, hs.y));
    away.push(new Player('away', i, as.x, as.y));
  }
  return { home, away };
}

// Pick the teammate closest to the ball (the one the player controls).
export function nearestToBall(team, ball) {
  let best = team[0];
  let bd = Infinity;
  for (const p of team) {
    if (p.isGoalkeeper) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

// Best pass target: the teammate most aligned with the passer's facing,
// weighted toward open space upfield.
export function bestPassTarget(passer, team) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 16) continue;
    const align = (dx * passer.faceX + dy * passer.faceY) / d;
    const upfield = ((mate.x - passer.x) * passer.attackDir) / 260;
    const score = align * 2 + upfield + (d < 420 ? 0.4 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// ---- AI -------------------------------------------------------------------

// Teammate AI: spread out, push upfield when we have the ball, drop back when
// the opponents have it; the nearest outfield player chases a loose ball.
export function updateTeammateAI(p, ball, controlled, dt) {
  if (p === controlled) return;
  if (p.isGoalkeeper) {
    updateGoalkeeperAI(p, ball, dt);
    return;
  }
  if (ball.owner === p) {
    // I have the ball: dribble upfield in my lane.
    // (Shooting and passing are decided by the main loop's decideTimer.)
    const lane = p.index % 2 === 0 ? -90 : 90;
    const tx = p.x + p.attackDir * 227;
    const ty = clamp(p.y + lane * 0.3, PITCH.top + 26, PITCH.bottom - 26);
    p.moveToward(tx, ty, MATCH.walkSpeed * 0.9, dt);
    return;
  }
  const weHaveIt = ball.owner && ball.owner.team === p.team;
  const loose = !ball.owner;
  let tx;
  let ty;
  if (ball.intendedReceiver === p && loose) {
    // A pass is coming to me: run to meet it where it will land.
    tx = ball.x;
    ty = ball.y;
  } else if (weHaveIt) {
    // Support run: push upfield and wide of the ball carrier — forwards
    // furthest, midfielders in support, defenders holding shape behind.
    const carrier = ball.owner;
    const push = p.line === 'DF' ? 80 : p.line === 'MF' ? 170 : 260;
    const lane = p.index % 2 === 0 ? -1 : 1;
    tx = clamp(carrier.x + p.attackDir * push, PITCH.left + 53, PITCH.right - 53);
    ty = clamp(carrier.y + lane * 141, PITCH.top + 38, PITCH.bottom - 38);
  } else if (loose) {
    if (p === nearestOutfield(p, ball)) {
      tx = ball.x;
      ty = ball.y;
    } else {
      tx = p.homeX;
      ty = p.homeY;
    }
  } else {
    // Defending: fall back toward our own half, between ball and goal.
    const goalX = p.team === 'home' ? PITCH.left : PITCH.right;
    tx = clamp(ball.x * 0.45 + goalX * 0.35 + p.homeX * 0.2, PITCH.left + 40, PITCH.right - 40);
    ty = clamp(ball.y * 0.6 + p.homeY * 0.4, PITCH.top + 38, PITCH.bottom - 38);
  }
  const d = dist(p.x, p.y, tx, ty);
  const speed = d > 187 ? MATCH.walkSpeed * 0.95 : MATCH.walkSpeed * 0.6;
  p.moveToward(tx, ty, speed, dt);
}

function nearestOutfield(p, ball) {
  // The closest outfield player of p's team to the ball, not counting the
  // ball carrier — used to decide who chases a loose ball.
  let best = null;
  let bd = Infinity;
  for (const mate of p.teamMates) {
    if (mate.isGoalkeeper || mate === ball.owner) continue;
    const d = dist(mate.x, mate.y, ball.x, ball.y);
    if (d < bd) {
      bd = d;
      best = mate;
    }
  }
  return best;
}

// Opponent AI: the nearest player presses the ball carrier, the rest hold a
// compact shape; with the ball, dribble upfield and shoot when in range.
export function updateOpponentAI(p, ball, allPlayers, dt, onShoot) {
  if (p.isGoalkeeper) {
    updateGoalkeeperAI(p, ball, dt);
    return;
  }
  if (ball.owner === p) {
    // I have the ball: drive toward the goal I attack, shoot when close.
    const goalX = p.team === 'home' ? PITCH.right : PITCH.left;
    const goalY = pitchCenterY();
    const dGoal = dist(p.x, p.y, goalX, goalY);
    if (dGoal < 400 && Math.abs(p.y - goalY) < 192) {
      onShoot(p, goalX, goalY + (Math.random() - 0.5) * 90, 0.55 + Math.random() * 0.45);
      return;
    }
    // Dribble upfield, veering away from the nearest defender.
    let tx = p.x + p.attackDir * 213;
    let ty = p.y;
    let nearestDef = null;
    let bd = Infinity;
    for (const q of allPlayers) {
      if (q.team === p.team) continue;
      const d = dist(q.x, q.y, p.x, p.y);
      if (d < bd) {
        bd = d;
        nearestDef = q;
      }
    }
    if (nearestDef && bd < 120) {
      ty += nearestDef.y < p.y ? 120 : -120;
    }
    p.moveToward(tx, clamp(ty, PITCH.top + 26, PITCH.bottom - 26), MATCH.walkSpeed * 0.92, dt);
    return;
  }
  const theyHaveIt = ball.owner && ball.owner.team !== p.team;
  const loose = !ball.owner;
  if ((theyHaveIt || loose) && p === nearestOutfield(p, ball)) {
    // Press the ball.
    p.moveToward(ball.x, ball.y, MATCH.walkSpeed * 1.02, dt);
  } else {
    // Hold shape: goal-side of the ball, near home spot.
    const goalX = p.team === 'home' ? PITCH.left : PITCH.right;
    const tx = clamp(ball.x * 0.5 + goalX * 0.25 + p.homeX * 0.25, PITCH.left + 40, PITCH.right - 40);
    const ty = clamp(ball.y * 0.55 + p.homeY * 0.45, PITCH.top + 38, PITCH.bottom - 38);
    p.moveToward(tx, ty, MATCH.walkSpeed * 0.6, dt);
  }
}

// Goalkeeper AI: shuffle along the goal line tracking the ball, dive when a
// fast ball is heading at the goal.
export function updateGoalkeeperAI(p, ball, dt) {
  const goalX = p.team === 'home' ? PITCH.left + 19 : PITCH.right - 19;
  const cy = pitchCenterY();
  const targetY = clamp(cy + (ball.y - cy) * 0.45, cy - GOAL.mouthHalf + 10, cy + GOAL.mouthHalf - 10);
  // Step out a little when the ball is close.
  const dBall = dist(p.x, p.y, ball.x, ball.y);
  const stepOut = dBall < 293 ? 35 : 11;
  const tx = goalX + (p.team === 'home' ? stepOut : -stepOut);
  if (p.diveTimer <= 0) p.moveToward(tx, targetY, MATCH.walkSpeed * 1.1, dt);
  // Dive at a fast incoming ball.
  const incoming = p.team === 'home' ? ball.vx < -347 : ball.vx > 347;
  if (incoming && !ball.owner && dBall < 347 && p.diveTimer <= 0) {
    p.startDive(ball.y > p.y ? 1 : -1);
  }
}

// Attach each player's teammates list (used by nearestOutfield).
export function linkTeammates(teams) {
  for (const p of teams.home) p.teamMates = teams.home;
  for (const p of teams.away) p.teamMates = teams.away;
}
