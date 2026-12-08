// match.js — score, clock, kickoffs, goals and full time.
// The match runs 90 seconds; the clock counts down. A goal freezes play for a
// celebration, then the conceding team kicks off from the centre spot.
import { MATCH, PITCH, pitchCenterX, pitchCenterY } from './config.js';

export class Match {
  constructor() {
    this.reset();
  }

  reset() {
    this.homeScore = 0;
    this.awayScore = 0;
    this.timeLeft = MATCH.lengthSeconds;
    this.phase = 'title'; // title | playing | goal | fulltime
    this.phaseTimer = 0;
    this.lastScorer = null; // 'home' | 'away' | null
    this.kickoffTeam = 'home';
    this.flashTimer = 0; // scoreboard flash after a goal
    this.goalBanner = 0; // 0..1 scale-in of the GOAL banner
  }

  start() {
    this.phase = 'playing';
    this.phaseTimer = 0;
    this.kickoffTeam = 'home';
  }

  clockText() {
    const t = Math.max(0, Math.ceil(this.timeLeft));
    const m = Math.floor(t / 60);
    const s = t % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  scoreText() {
    return `${this.homeScore} - ${this.awayScore}`;
  }

  // Called every frame while playing; returns 'goal' when a goal was scored.
  update(dt, ball) {
    if (this.phase === 'goal') {
      this.phaseTimer += dt;
      this.goalBanner = Math.min(1, this.phaseTimer * 4);
      if (this.phaseTimer >= MATCH.goalCelebrationSeconds) {
        this.phase = 'playing';
        this.phaseTimer = 0;
        this.goalBanner = 0;
        return 'kickoff';
      }
      return null;
    }
    if (this.phase !== 'playing') return null;
    this.timeLeft -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.phase = 'fulltime';
      return 'fulltime';
    }
    const scorer = ball.inGoal();
    if (scorer) {
      if (scorer === 'home') this.homeScore += 1;
      else this.awayScore += 1;
      this.lastScorer = scorer;
      this.kickoffTeam = scorer === 'home' ? 'away' : 'home';
      this.phase = 'goal';
      this.phaseTimer = 0;
      this.flashTimer = 2.6;
      this.goalBanner = 0;
      return 'goal';
    }
    return null;
  }

  // Where each team lines up for a kickoff; the kickoff team's forward takes it.
  kickoffPositions() {
    return { team: this.kickoffTeam };
  }
}

// Reset everyone to formation spots; the kickoff team's second forward
// starts with the ball at the centre spot.
export function setupKickoff(teams, ball, kickoffTeam) {
  for (const p of [...teams.home, ...teams.away]) p.resetToSpot();
  const cx = pitchCenterX();
  const cy = pitchCenterY();
  ball.reset(cx, cy);
  const taker = kickoffTeam === 'home' ? teams.home[9] : teams.away[9];
  taker.x = cx - (kickoffTeam === 'home' ? 21 : -21);
  taker.y = cy;
  taker.faceX = kickoffTeam === 'home' ? 1 : -1;
  taker.faceY = 0;
  ball.owner = taker;
  taker.hasBall = true;
  ball.lastTouch = kickoffTeam;
}
