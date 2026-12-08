// ball.js — the ball: ground physics, flight arcs, spin, trail and shadow.
// The ball has a height z (0 = on the grass). Passes and shots lift it; gravity
// brings it back down. The shadow stays on the grass and shrinks as z grows.
import { MATCH, PITCH, GOAL, clamp } from './config.js';
import { PALETTE } from './palette.js';

const GRAVITY = 1920; // px/s^2 pulling the ball back to the grass
const ROLL_FRICTION = 1.6; // velocity damping per second on the ground
const AIR_DRAG = 0.12;

export class Ball {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.spin = 0; // rotation angle, advances with speed
    this.trail = []; // recent ground positions, for the speed trail
    this.owner = null; // player currently dribbling the ball, or null
    this.lastTouch = null; // team that last touched it
    this.intendedReceiver = null; // pass target: gets a wider pickup radius
    this.softLand = false; // a pass deadens on landing so it stops at the receiver
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.spin = 0;
    this.trail = [];
    this.owner = null;
    this.intendedReceiver = null;
    this.softLand = false;
  }

  // Launch the ball toward (tx, ty): it flies there at constant horizontal
  // speed and lands exactly on the target — the arc height is chosen so the
  // flight time and the fall time match (vz = g * flight / 2).
  kickTo(tx, ty, speed, arcHeight) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const flight = d / speed;
    this.vx = dx / flight;
    this.vy = dy / flight;
    this.vz = 0.5 * GRAVITY * flight;
    this.softLand = true; // a pass stops at the receiver's feet, never rolls past
    this.owner = null;
  }

  // A shot: fast, low arc, slight lift so it looks like it rises off the boot.
  shoot(tx, ty, power) {
    const speed = MATCH.shotMinSpeed + (MATCH.shotMaxSpeed - MATCH.shotMinSpeed) * power;
    this.kickTo(tx, ty, speed, 6 + power * 26);
    this.vz = 154 + power * 410;
    this.softLand = false; // a shot keeps its energy after landing
  }

  update(dt) {
    if (this.owner) {
      // Dribbling: stick just ahead of the owner's facing direction.
      const o = this.owner;
      const fx = o.faceX;
      const fy = o.faceY;
      this.x = o.x + fx * (MATCH.playerRadius + 6);
      this.y = o.y + fy * (MATCH.playerRadius + 6);
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
    } else {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      if (this.z > 0 || this.vz > 0) this.vz -= GRAVITY * dt;
      if (this.z <= 0) {
        this.z = 0;
        if (this.vz < 0) this.vz = 0;
        if (this.softLand) {
          // A pass deadens the moment it touches down: it stops at the
          // receiver instead of rolling past them.
          this.vx *= 0.12;
          this.vy *= 0.12;
          this.softLand = false;
        }
      }
      const damp = this.z > 0 ? AIR_DRAG : ROLL_FRICTION;
      const f = Math.max(0, 1 - damp * dt);
      this.vx *= f;
      this.vy *= f;
      const speed = Math.hypot(this.vx, this.vy);
      if (speed < 4 && this.z === 0) {
        this.vx = 0;
        this.vy = 0;
      }
      this.spin += speed * dt * 0.02;
    }

    // Trail: keep the last few ground positions while the ball is moving fast.
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 320 || this.owner) {
      this.trail.push({ x: this.x, y: this.y, z: this.z });
      if (this.trail.length > 10) this.trail.shift();
    } else if (this.trail.length > 0) {
      this.trail.shift();
    }

    this.bounceOffWalls();
  }

  // The pitch walls bounce the ball back — except through a goal mouth below
  // the bar, where the ball flies into the net (the match module scores it).
  bounceOffWalls() {
    const cy = (PITCH.top + PITCH.bottom) / 2;
    const inMouth = Math.abs(this.y - cy) < GOAL.mouthHalf;
    const lowEnough = this.z < GOAL.barHeight;
    if (this.x < PITCH.left) {
      if (inMouth && lowEnough && this.x > PITCH.left - GOAL.depth) {
        // Inside the net: let it travel to the back of the net, then stop it.
        if (this.x < PITCH.left - GOAL.depth + 8) {
          this.x = PITCH.left - GOAL.depth + 8;
          this.vx = Math.abs(this.vx) * 0.2;
        }
      } else {
        this.x = PITCH.left;
        this.vx = Math.abs(this.vx) * 0.55;
      }
    }
    if (this.x > PITCH.right) {
      if (inMouth && lowEnough && this.x < PITCH.right + GOAL.depth) {
        if (this.x > PITCH.right + GOAL.depth - 8) {
          this.x = PITCH.right + GOAL.depth - 8;
          this.vx = -Math.abs(this.vx) * 0.2;
        }
      } else {
        this.x = PITCH.right;
        this.vx = -Math.abs(this.vx) * 0.55;
      }
    }
    if (this.y < PITCH.top) {
      this.y = PITCH.top;
      this.vy = Math.abs(this.vy) * 0.55;
    }
    if (this.y > PITCH.bottom) {
      this.y = PITCH.bottom;
      this.vy = -Math.abs(this.vy) * 0.55;
    }
    this.x = clamp(this.x, PITCH.left - GOAL.depth, PITCH.right + GOAL.depth);
  }

  // True while the ball is in a goal mouth below the bar (a goal is scored).
  inGoal() {
    const cy = (PITCH.top + PITCH.bottom) / 2;
    if (this.z >= GOAL.barHeight) return null;
    if (Math.abs(this.y - cy) >= GOAL.mouthHalf) return null;
    if (this.x <= PITCH.left - GOAL.depth + 10) return 'away'; // ball in the left goal: away scores
    if (this.x >= PITCH.right + GOAL.depth - 10) return 'home'; // ball in the right goal: home scores
    return null;
  }

  draw(ctx) {
    // Speed trail: fading white streaks behind the ball.
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const a = (i / this.trail.length) * 0.28;
      ctx.beginPath();
      ctx.arc(t.x, t.y - t.z, MATCH.ballRadius * (0.4 + 0.6 * (i / this.trail.length)), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.fill();
    }
    // Shadow on the grass: smaller and fainter the higher the ball flies.
    const h = clamp(1 - this.z / 205, 0.35, 1);
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 3, MATCH.ballRadius * h, MATCH.ballRadius * 0.55 * h, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(10, 20, 10, ${0.35 * h})`;
    ctx.fill();
    // The ball itself: bigger when it rises (lifted toward the viewer).
    const lift = 1 + this.z / 333;
    const r = MATCH.ballRadius * lift;
    const bx = this.x;
    const by = this.y - this.z;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ballWhite;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.6)';
    ctx.stroke();
    // Spinning pentagon patches.
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(this.spin);
    ctx.fillStyle = PALETTE.ballPatch;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
