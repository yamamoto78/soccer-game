// Harbor Cup: the staged scenes behind ?shot=title|play|goal|end. Each one
// plays the real rules forward from a fresh match for a fixed number of
// steps, steered by a simple autopilot that moves the controlled player
// toward the ball and shoots when it is close — so the frame is what a real
// game looks like, and the same seed always gives the same frame.

import { PITCH, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, createMatch, startMatch, stepMatch } from './world.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
/** How long each scene runs the match before it is painted, in seconds. */
const PLAY_SECONDS = 34;
const GOAL_SECONDS = 58;
const END_SECONDS = 240;

/** The autopilot's input: chase the ball, pass when crowded, shoot in range. */
function autopilot(match) {
  const player = match.controlled;
  const ball = match.ball;
  if (!player) return { moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false, passTarget: null };
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  let nearestFoe = null;
  let nearestFoeDist = Infinity;
  for (const other of match.players) {
    if (other.team === player.team) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < nearestFoeDist) {
      nearestFoeDist = d;
      nearestFoe = other;
    }
  }
  // With the ball, drive at the goal and dodge sideways away from the
  // nearest defender; without it, chase the ball.
  let targetX = ball.x;
  let targetY = ball.y;
  if (match.owner === player) {
    targetX = PITCH.width;
    targetY = player.y + (nearestFoe && nearestFoe.y > player.y ? -70 : 70);
    targetY = Math.max(40, Math.min(PITCH.height - 40, targetY));
  }
  const tx = targetX - player.x;
  const ty = targetY - player.y;
  const tdist = Math.hypot(tx, ty);
  const moveX = tdist > 6 ? tx / tdist : 0;
  const moveY = tdist > 6 ? ty / tdist : 0;
  const shoot = match.owner === player && Math.abs(ball.x - 960) < 320;
  // Pass only now and then while crowded: the flag is read every step, so a
  // bare "crowded" test would pass the ball away at sixty times a second.
  const pass = match.owner === player && nearestFoeDist < 55 && match.random() < 0.08;
  return { moveX, moveY, sprint: dist > 160, pass, shoot, passTarget: null };
}

/** Run `match` forward for `seconds`, steering the human's player. */
function playForward(match, seconds) {
  for (let t = 0; t < seconds; t += SAMPLE) {
    stepMatch(match, autopilot(match), SAMPLE);
    if (match.phase === PHASE_FULLTIME) break;
  }
}

/**
 * Stage one scene and return the screen the renderer should paint. The
 * title scene stays on the title screen; the play scene runs a real rally;
 * the goal scene runs until somebody scores; the end scene runs to the
 * final whistle.
 */
export function stageShot(match, shot) {
  if (shot === 'title') {
    return SCREEN_TITLE;
  }
  if (shot === 'play') {
    startMatch(match);
    playForward(match, PLAY_SECONDS);
    return SCREEN_PLAY;
  }
  if (shot === 'goal') {
    startMatch(match);
    for (let t = 0; t < GOAL_SECONDS; t += SAMPLE) {
      stepMatch(match, autopilot(match), SAMPLE);
      if (match.phase === PHASE_GOAL) break;
    }
    // If nobody scored in the window, keep playing until somebody does.
    for (let t = 0; t < 120 && match.phase !== PHASE_GOAL; t += SAMPLE) {
      stepMatch(match, autopilot(match), SAMPLE);
    }
    return SCREEN_PLAY;
  }
  if (shot === 'end') {
    startMatch(match);
    playForward(match, END_SECONDS);
    return SCREEN_OVER;
  }
  return SCREEN_TITLE;
}

/** Paint the staged scene twice, then tell the screenshot tool it is ready. */
export function paintShot(renderer, match, screen) {
  renderer.render(match, screen, 0.6);
  renderer.render(match, screen, 0.6);
  window.__shotReady = true;
}

export { PHASE_TITLE, PHASE_PLAY, PHASE_GOAL, PHASE_FULLTIME, SCREEN_PAUSED };
