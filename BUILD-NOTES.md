makefun anchor a8d38f07b5fa7cc290920fd74fe1187d4dd8bb59 round 34636906

# Floodlight Cup — build notes

- Competition: best-soccer-game-20261207-1600, $100, top 50 ranking-only.
- Deadline: 2026-12-09 01:00 KST.
- Anchor above was written before any game code (transcript gate: thinking_fresh).
- Art direction: night match under floodlights — striped mowing-pattern grass,
  warm floodlight beams, sunset-orange home kit vs deep-teal away kit, seated
  spectator crowds in the stands, chalk lines, hand-drawn grain, ball trail +
  shadow. Round cartoon players, not geometric blocks.
- Format: 11-a-side, 4-4-2 both teams, on a 1280x768 pitch that fills the frame.
- Structure: pure HTML5 Canvas 2D, no external libs, zero network requests.
  game/index.html + game/src/*.js modules, main.ts (Node stdlib only) copies
  game/ and screenshots/ to /output and writes dossier.json via vendor/makefun-game.ts.
- Second-round change (thinking_revised): after the first working version, a
  headless logic test found a real bug — passes landed early and rolled past
  the receiver — so the pass arc was reworked (vz = g*flight/2, soft landing,
  faster long passes); AI teammates with the ball now dribble and decide
  (shoot in range / pass on a timer) instead of freezing; goalkeepers
  distribute after 0.8s instead of holding the ball; AI shoot range 250→300px.
  All 16 headless logic checks pass after the fix.
- Third-round change (thinking_revised): the pitch was enlarged to fill the
  1280x768 frame and the teams went from 5-a-side to full 11-a-side 4-4-2
  (the brief asks for "two teams" with no set size, and 5 players looked
  sparse). Formation, kickoff taker, AI lanes and all pitch distances were
  rescaled; support runs now push by line (forwards furthest, defenders hold).
