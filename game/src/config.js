// config.js — shared pitch geometry and match constants for Floodlight Cup.
// The canvas is 1280x768; the pitch sits between the top and bottom stands.
export const VIEW = { width: 1280, height: 768 };

// Pitch bounds (playable grass), in canvas pixels.
export const PITCH = {
  left: 93,
  right: 1187,
  top: 118,
  bottom: 650,
};

// Goals: mouths on the left (away defends) and right (home defends... no:
// home attacks right, so the RIGHT goal belongs to the away team).
export const GOAL = {
  mouthHalf: 79, // half-height of the goal mouth
  depth: 35, // how far the net sticks out past the goal line
  barHeight: 44, // ball must be below this height (z) to count as a goal
};

export const MATCH = {
  lengthSeconds: 90, // one full match, clock counts down
  goalCelebrationSeconds: 2.6,
  playerRadius: 17,
  ballRadius: 9,
  walkSpeed: 237,
  sprintSpeed: 349,
  sprintDrain: 42, // stamina per second while sprinting
  staminaRegen: 26, // stamina per second while not sprinting
  passSpeed: 573,
  shotMinSpeed: 640,
  shotMaxSpeed: 1040,
  chargeSeconds: 0.8, // hold Space to charge a shot
  tackleCooldown: 0.9, // seconds after a steal before the next steal
};

export const FORMATION = {
  // Home (orange) kicks off attacking right. x/y are fractions of the pitch.
  // 4-4-2: goalkeeper, 4 defenders, 4 midfielders, 2 forwards.
  home: [
    { role: 'gk', x: 0.05, y: 0.5 },
    { role: 'df', x: 0.22, y: 0.14 },
    { role: 'df', x: 0.22, y: 0.38 },
    { role: 'df', x: 0.22, y: 0.62 },
    { role: 'df', x: 0.22, y: 0.86 },
    { role: 'mf', x: 0.45, y: 0.14 },
    { role: 'mf', x: 0.45, y: 0.38 },
    { role: 'mf', x: 0.45, y: 0.62 },
    { role: 'mf', x: 0.45, y: 0.86 },
    { role: 'fw', x: 0.68, y: 0.35 },
    { role: 'fw', x: 0.68, y: 0.65 },
  ],
  // Away (teal) mirrors home, attacking left.
  away: [
    { role: 'gk', x: 0.95, y: 0.5 },
    { role: 'df', x: 0.78, y: 0.14 },
    { role: 'df', x: 0.78, y: 0.38 },
    { role: 'df', x: 0.78, y: 0.62 },
    { role: 'df', x: 0.78, y: 0.86 },
    { role: 'mf', x: 0.55, y: 0.14 },
    { role: 'mf', x: 0.55, y: 0.38 },
    { role: 'mf', x: 0.55, y: 0.62 },
    { role: 'mf', x: 0.55, y: 0.86 },
    { role: 'fw', x: 0.32, y: 0.35 },
    { role: 'fw', x: 0.32, y: 0.65 },
  ],
};

export function pitchCenterX() {
  return (PITCH.left + PITCH.right) / 2;
}
export function pitchCenterY() {
  return (PITCH.top + PITCH.bottom) / 2;
}
export function pitchWidth() {
  return PITCH.right - PITCH.left;
}
export function pitchHeight() {
  return PITCH.bottom - PITCH.top;
}
export function spot(team, i) {
  const f = FORMATION[team][i];
  return {
    x: PITCH.left + f.x * pitchWidth(),
    y: PITCH.top + f.y * pitchHeight(),
  };
}
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
