// Harbor Cup: the ball's movement and the pitch's hard edges. One file, one
// job: how the ball rolls, bounces and crosses the line — nothing about who
// kicked it or what the score is.

import { BALL, PITCH } from './config.js';

/** A fresh ball at the centre spot, still. */
export function createBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    vx: 0,
    vy: 0,
    // How high the ball is off the grass, for a shot that rises. 0 is rolling.
    z: 0,
    vz: 0,
    // Who last touched it, as a player object, or null.
    lastTouch: null,
    // Seconds since the last touch; the ball is loose while this is high.
    sinceTouch: 99,
  };
}

/** The ball's speed across the grass, ignoring height. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Is the ball inside the goal mouth at the `side` end (0 = left, 1 = right)? */
export function inGoalMouth(y) {
  const centre = PITCH.height / 2;
  return Math.abs(y - centre) < PITCH.goalHalfWidth;
}

/**
 * Move the ball one step. Returns 'goal-left', 'goal-right', 'post' or null:
 * a goal when the ball fully crosses a goal line inside the mouth, a post
 * when it clips the woodwork, nothing otherwise. The touchlines and the goal
 * lines outside the mouths bounce the ball back; behind a goal the net
 * catches it, so it never leaves the pitch.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;

  // Height: a shot rises and falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.sinceTouch += dt;

  const left = BALL.radius;
  const right = PITCH.width - BALL.radius;
  const top = BALL.radius;
  const bottom = PITCH.height - BALL.radius;
  const mouthTop = PITCH.height / 2 - PITCH.goalHalfWidth;
  const mouthBottom = PITCH.height / 2 + PITCH.goalHalfWidth;

  // Top and bottom touchlines always bounce.
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.72;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }

  // The posts: two small circles at the mouth's corners. A clip sends the
  // ball back with a knock and counts as a post hit.
  for (const postY of [mouthTop, mouthBottom]) {
    for (const postX of [0, PITCH.width]) {
      const dx = ball.x - postX;
      const dy = ball.y - postY;
      const dist = Math.hypot(dx, dy);
      const minDist = BALL.radius + 4;
      if (dist > 0 && dist < minDist && ball.z < 26) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = postX + nx * minDist;
        ball.y = postY + ny * minDist;
        const along = ball.vx * nx + ball.vy * ny;
        if (along < 0) {
          ball.vx -= 1.7 * along * nx;
          ball.vy -= 1.7 * along * ny;
        }
        return 'post';
      }
    }
  }

  // Goal lines: inside the mouth the ball may cross into the net; outside
  // it the line is a wall.
  if (ball.x < left) {
    if (inGoalMouth(ball.y) && ball.z < 34) {
      if (ball.x < -PITCH.goalDepth + BALL.radius) return 'goal-left';
    } else {
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * 0.72;
    }
  } else if (ball.x > right) {
    if (inGoalMouth(ball.y) && ball.z < 34) {
      if (ball.x > PITCH.width + PITCH.goalDepth - BALL.radius) return 'goal-right';
    } else {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }

  // Inside the net, the ball slows and stops against the back of it.
  if (ball.x < -PITCH.goalDepth + BALL.radius * 2 || ball.x > PITCH.width + PITCH.goalDepth - BALL.radius * 2) {
    ball.vx *= Math.exp(-6 * dt);
    ball.vy *= Math.exp(-6 * dt);
  }
  return null;
}

/**
 * Push a player out of the ball when they overlap it without owning it, so
 * bodies never sit inside the ball. Returns true when a push happened.
 */
export function separatePlayerFromBall(player, ball) {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  const minDist = 15 + BALL.radius;
  if (dist === 0 || dist >= minDist || ball.z > 20) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const push = (minDist - dist) / 2;
  player.x -= nx * push;
  player.y -= ny * push;
  ball.x += nx * push;
  ball.y += ny * push;
  return true;
}
