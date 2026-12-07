// Harbor Cup: the match itself. One file, one job: the state of a game —
// the players, the ball, the score, the clock and the phases — and the one
// step that moves it all forward. Rendering and input live elsewhere.

import { BALL, FORMATION, MATCH_SECONDS, PITCH, PLAYER, PLAYER_NUMBERS, STEP, TEAMS } from './config.js';
import { createBall, ballSpeed, inGoalMouth, separatePlayerFromBall, stepBall } from './physics.js';
import { randomPick, randomRange } from './random.js';

// The phases a match moves through, in order.
export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export const EVENT_GOAL = 'goal';
export const EVENT_KICK = 'kick';
export const EVENT_POST = 'post';
export const EVENT_WHISTLE = 'whistle';
export const EVENT_FULLTIME = 'fulltime';
export const EVENT_TACKLE = 'tackle';

/** Seconds a goal celebration holds the match before the next kickoff. */
const GOAL_HOLD_SECONDS = 2.6;
/** Seconds the kickoff whistle waits before play starts. */
const KICKOFF_SECONDS = 1.1;

/** Where a player stands at kickoff, for the team attacking `sign` (+1 right, -1 left). */
function kickoffSpot(slot, sign) {
  const base = FORMATION[slot];
  const x = sign === 1 ? base.x * PITCH.width : PITCH.width - base.x * PITCH.width;
  return { x, y: base.y * PITCH.height };
}

function createPlayer(teamIndex, slot, random) {
  const team = TEAMS[teamIndex];
  const spot = kickoffSpot(slot, team.attackSign);
  return {
    team: teamIndex,
    slot,
    role: FORMATION[slot].role,
    number: PLAYER_NUMBERS[slot],
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    // Facing, in radians: 0 is right, PI is left.
    facing: team.attackSign === 1 ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleTimer: 0,
    // Seconds this player has owned the ball.
    possessionTime: 0,
    skin: team.skin[slot % team.skin.length],
    // A little wobble so the crowd of players never looks stamped out.
    bobPhase: random() * Math.PI * 2,
  };
}

/** A fresh match, waiting on the title screen. */
export function createMatch(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < 5; slot += 1) players.push(createPlayer(team, slot, random));
  }
  return {
    random,
    players,
    ball: createBall(),
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: PHASE_TITLE,
    phaseTime: 0,
    // The player the human controls right now.
    controlled: players[2],
    // Who owns the ball, or null while it is loose.
    owner: null,
    // The team that scored most recently, for the celebration banner.
    lastScorer: -1,
    goalMessage: '',
    // Which team kicks off next (0 = Harbor Lights, 1 = Ember Foxes).
    kickoffTeam: 0,
    // A queue of events the loop turns into sounds and banners.
    events: [],
    // Crowd excitement, 0 to 1: rises on a goal, falls slowly after.
    excitement: 0.25,
    // Shots on target and possession, for the full-time summary.
    shots: [0, 0],
    passes: [0, 0],
    tackles: [0, 0],
    // Every goal, in order, for the full-time scorers list.
    scorers: [],
    // The match minute the clock shows (a 120 s match reads as 90 minutes).
    minuteScale: 90 / MATCH_SECONDS,
  };
}

/** The goal a team attacks: its x and the sign pointing at it. */
export function attackGoal(teamIndex) {
  return TEAMS[teamIndex].attackSign === 1
    ? { x: PITCH.width, sign: 1 }
    : { x: 0, sign: -1 };
}

/** The goal a team defends. */
export function defendGoal(teamIndex) {
  return TEAMS[teamIndex].attackSign === 1
    ? { x: 0, sign: -1 }
    : { x: PITCH.width, sign: 1 };
}

function emit(match, type, data = {}) {
  match.events.push({ type, ...data });
}

/** Line every player up for a kickoff by `teamIndex`, the ball at the spot. */
export function resetKickoff(match, teamIndex) {
  match.kickoffTeam = teamIndex;
  for (const player of match.players) {
    const spot = kickoffSpot(player.slot, TEAMS[player.team].attackSign);
    player.x = spot.x;
    player.y = spot.y;
    player.homeX = spot.x;
    player.homeY = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.tackleTimer = 0;
    player.possessionTime = 0;
  }
  match.ball = createBall();
  match.owner = null;
  match.controlled = match.players.find((p) => p.team === 0 && p.slot === 4);
  match.phase = PHASE_KICKOFF;
  match.phaseTime = 0;
}

/** Start the match from the title screen. */
export function startMatch(match) {
  match.score = [0, 0];
  match.clock = MATCH_SECONDS;
  match.shots = [0, 0];
  match.passes = [0, 0];
  match.tackles = [0, 0];
  match.scorers = [];
  match.lastScorer = -1;
  match.excitement = 0.25;
  resetKickoff(match, 0);
  emit(match, EVENT_WHISTLE, { blasts: 1 });
}

/** The match minute the scoreboard clock shows. */
export function matchMinute(match) {
  const played = MATCH_SECONDS - match.clock;
  return Math.min(90, Math.floor(played * match.minuteScale) + 1);
}

/** Clock text: "12:34" counting down, or "90:00" at the whistle. */
export function clockText(match) {
  const total = Math.max(0, Math.ceil(match.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The nearest player of `teamIndex` to the ball, goalkeeper included. */
function nearestToBall(match, teamIndex) {
  let best = null;
  let bestDist = Infinity;
  for (const player of match.players) {
    if (player.team !== teamIndex) continue;
    const d = distance(player, match.ball);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

/** Where a player should stand when their team does not have the ball. */
function defensiveSpot(match, player) {
  const ball = match.ball;
  const goal = defendGoal(player.team);
  const t = 0.35;
  // Between their home spot and the ball, pulled toward their own goal.
  const x = player.homeX + (ball.x - player.homeX) * t;
  const y = player.homeY + (ball.y - player.homeY) * t;
  const pull = 0.25;
  return { x: x + (goal.x - x) * pull, y };
}

/** Where a player should stand when their team has the ball. */
function attackingSpot(match, player) {
  const ball = match.ball;
  const goal = attackGoal(player.team);
  const t = 0.3;
  const x = player.homeX + (ball.x - player.homeX) * t;
  const y = player.homeY + (ball.y - player.homeY) * t;
  // Push up toward the goal the team attacks.
  return { x: x + (goal.x - x) * 0.18, y };
}

function clampToPitch(player) {
  player.x = Math.max(PLAYER.radius, Math.min(PITCH.width - PLAYER.radius, player.x));
  player.y = Math.max(PLAYER.radius, Math.min(PITCH.height - PLAYER.radius, player.y));
}

/** Steer `player` toward `target` at up to `speed`, with acceleration. */
function moveToward(player, target, speed, dt) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
    return;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  player.vx += nx * PLAYER.acceleration * dt;
  player.vy += ny * PLAYER.acceleration * dt;
  const current = Math.hypot(player.vx, player.vy);
  if (current > speed) {
    player.vx = (player.vx / current) * speed;
    player.vy = (player.vy / current) * speed;
  }
  if (current > 12) player.facing = Math.atan2(player.vy, player.vx);
}

/** Keep players from standing on top of each other. */
function separatePlayers(match) {
  const players = match.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (min - dist) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
}

/** Give the ball to `player`: it dribbles just ahead of their feet. */
function giveBall(match, player) {
  match.owner = player;
  player.possessionTime = 0;
  match.ball.lastTouch = player;
  match.ball.sinceTouch = 0;
}

/** The ball breaks loose from its owner with a small nudge. */
function looseBall(match, vx, vy) {
  if (match.owner) match.owner.possessionTime = 0;
  match.owner = null;
  match.ball.vx = vx;
  match.ball.vy = vy;
  match.ball.sinceTouch = 0;
}

/** A pass from `player` to the teammate best placed ahead of them. */
function passBall(match, player) {
  const goal = attackGoal(player.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== player.team || mate === player) continue;
    // Ahead means toward the goal this team attacks.
    const ahead = (mate.x - player.x) * goal.sign;
    const dist = distance(player, mate);
    if (dist < 40 || dist > 520) continue;
    const score = ahead * 1.4 - dist * 0.4 + (mate.role === 'forward' ? 60 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  const dx = best.x - player.x;
  const dy = best.y - player.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.min(BALL.passSpeed, 260 + dist * 0.55);
  looseBall(match, (dx / dist) * speed, (dy / dist) * speed);
  match.ball.lastTouch = player;
  match.passes[player.team] += 1;
  emit(match, EVENT_KICK, { power: 0.35 });
  return true;
}

/** A shot from `player` at the goal they attack, with power 0 to 1. */
function shootBall(match, player, power) {
  const goal = attackGoal(player.team);
  const centreY = PITCH.height / 2;
  const spread = 34;
  const targetY = centreY + (match.random() * 2 - 1) * spread * (1.2 - power);
  const dx = goal.x - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  const speed = 420 + power * (BALL.maxShotSpeed - 420);
  looseBall(match, (dx / dist) * speed, (dy / dist) * speed);
  match.ball.vz = 60 + power * 190;
  match.shots[player.team] += 1;
  emit(match, EVENT_KICK, { power });
}

/** Pick the pass target nearest the direction `player` is facing. */
function passToward(match, player, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== player.team || mate === player) continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const alignment = (dx * dirX + dy * dirY) / dist;
    if (alignment < 0.2) continue;
    const score = alignment * 2 - dist / 400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return passBall(match, player);
  const dx = best.x - player.x;
  const dy = best.y - player.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.min(BALL.passSpeed, 260 + dist * 0.55);
  looseBall(match, (dx / dist) * speed, (dy / dist) * speed);
  match.ball.lastTouch = player;
  match.passes[player.team] += 1;
  emit(match, EVENT_KICK, { power: 0.35 });
  return true;
}

/**
 * What the human does this step: move with the stick, sprint, pass or shoot.
 * `input` carries moveX/moveY (-1..1), sprint, pass and shoot flags, and an
 * optional mouse pass target.
 */
export function applyHumanInput(match, input, dt) {
  const player = match.controlled;
  if (!player || match.phase !== PHASE_PLAY) return;
  const speed = input.sprint && player.stamina > 1 ? PLAYER.sprintSpeed : PLAYER.speed;
  player.sprinting = input.sprint && player.stamina > 1 && (input.moveX !== 0 || input.moveY !== 0);
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  }
  const mag = Math.hypot(input.moveX, input.moveY);
  if (mag > 0.01) {
    const nx = input.moveX / Math.max(1, mag);
    const ny = input.moveY / Math.max(1, mag);
    player.vx += nx * PLAYER.acceleration * dt;
    player.vy += ny * PLAYER.acceleration * dt;
    const current = Math.hypot(player.vx, player.vy);
    if (current > speed) {
      player.vx = (player.vx / current) * speed;
      player.vy = (player.vy / current) * speed;
    }
    player.facing = Math.atan2(player.vy, player.vx);
  } else {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
  }

  if (match.owner === player) {
    if (input.shoot) {
      // Holding shoot charges the shot: the longer the hold, the harder it flies.
      const power = Math.min(1, 0.45 + player.possessionTime * 0.35);
      shootBall(match, player, power);
    } else if (input.pass) {
      if (input.passTarget) {
        const dx = input.passTarget.x - player.x;
        const dy = input.passTarget.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1) passToward(match, player, dx / dist, dy / dist);
        else passBall(match, player);
      } else {
        passBall(match, player);
      }
    }
  } else if (input.pass || input.shoot) {
    // Without the ball, the pass key lunges for a tackle instead.
    tryTackle(match, player);
  }
}

/** A lunge at the ball carrier: a clean win takes the ball, a miss costs a step. */
function tryTackle(match, player) {
  if (player.tackleTimer > 0) return;
  player.tackleTimer = PLAYER.tackleCooldown;
  const carrier = match.owner;
  if (!carrier || carrier.team === player.team) return;
  const dist = distance(player, carrier);
  if (dist > 44) return;
  const chance = 0.55 + (player.role === 'defender' ? 0.08 : 0);
  if (match.random() < chance) {
    const goal = attackGoal(player.team);
    const dx = goal.x - player.x;
    const dy = (PITCH.height / 2 - player.y) * 0.6;
    const len = Math.hypot(dx, dy) || 1;
    looseBall(match, (dx / len) * 260, (dy / len) * 260);
    match.tackles[player.team] += 1;
    emit(match, EVENT_TACKLE);
    giveBall(match, player);
  }
}

/** The keeper's job: hold the line, then smother a ball that comes close. */
function keeperAI(match, keeper, dt) {
  const ball = match.ball;
  const goal = defendGoal(keeper.team);
  const distToBall = distance(keeper, ball);
  const goalLineX = goal.x + (goal.sign * -1) * 14;
  let target;
  if (distToBall < 130 && ball.vx * goal.sign * -1 > 40) {
    target = { x: ball.x, y: ball.y };
  } else {
    // Shuffle along the line with the ball, a step out from the posts.
    const t = (ball.y - PITCH.height / 2) / (PITCH.height / 2);
    target = { x: goalLineX, y: PITCH.height / 2 + t * 46 };
  }
  moveToward(keeper, target, PLAYER.speed * 0.92, dt);
}

/** One outfield AI player: chase, support, pass or shoot, by role and moment. */
function outfieldAI(match, player, dt) {
  const ball = match.ball;
  const owner = match.owner;
  const myTeamHasBall = owner !== null && owner.team === player.team;
  const iAmClosest = nearestToBall(match, player.team) === player;

  if (owner === player) {
    // I have it: dribble at the goal, pass if crowded, shoot when close.
    const goal = attackGoal(player.team);
    const distToGoal = Math.abs(goal.x - player.x);
    const nearestFoe = nearestToBall(match, 1 - player.team);
    const foeClose = nearestFoe && distance(player, nearestFoe) < 52;
    if (distToGoal < 320 && Math.abs(player.y - PITCH.height / 2) < 190) {
      if (match.random() < 0.12 + player.possessionTime * 0.05) {
        shootBall(match, player, 0.55 + match.random() * 0.4);
        return;
      }
    }
    if (foeClose && match.random() < 0.02) {
      passBall(match, player);
      return;
    }
    const ahead = { x: player.x + goal.sign * 120, y: PITCH.height / 2 + (player.y - PITCH.height / 2) * 0.5 };
    moveToward(player, ahead, PLAYER.speed * 0.94, dt);
    return;
  }

  if (myTeamHasBall) {
    // Support: spread out so the carrier always has a pass on.
    moveToward(player, attackingSpot(match, player), PLAYER.speed * 0.85, dt);
    return;
  }

  if (iAmClosest) {
    // Press the carrier, and lunge when close enough.
    const target = owner !== null ? { x: owner.x, y: owner.y } : { x: ball.x, y: ball.y };
    moveToward(player, target, PLAYER.speed * 0.97, dt);
    if (owner !== null && distance(player, owner) < 40 && match.random() < 0.06) {
      tryTackle(match, player);
    }
    return;
  }

  // Everyone else: hold the shape, drifting with the ball.
  moveToward(player, defensiveSpot(match, player), PLAYER.speed * 0.8, dt);
}

/** Run every AI player one step. The human's player is skipped. */
function stepAI(match, dt) {
  for (const player of match.players) {
    if (player === match.controlled) continue;
    if (player.tackleTimer > 0) player.tackleTimer -= dt;
    if (player.role === 'keeper') keeperAI(match, player, dt);
    else outfieldAI(match, player, dt);
  }
  if (match.controlled && match.controlled.tackleTimer > 0) {
    match.controlled.tackleTimer -= dt;
  }
}

/** The ball is loose: whoever reaches it first takes it. */
function contestLooseBall(match) {
  const ball = match.ball;
  if (ball.z > 24 || ballSpeed(ball) > BALL.looseSpeed) return;
  let best = null;
  let bestDist = Infinity;
  for (const player of match.players) {
    const d = distance(player, ball);
    if (d < PLAYER.controlRadius && d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best) giveBall(match, best);
}

/** The human's controlled player follows the ball: nearest outfielder to it. */
function updateControlled(match) {
  if (match.owner !== null && match.owner.team === 0 && match.owner.role !== 'keeper') {
    match.controlled = match.owner;
    return;
  }
  let best = null;
  let bestDist = Infinity;
  for (const player of match.players) {
    if (player.team !== 0 || player.role === 'keeper') continue;
    const d = distance(player, match.ball);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best) match.controlled = best;
}

/** A goal has been scored by `teamIndex`: celebrate, then reset. */
function onGoal(match, teamIndex) {
  match.score[teamIndex] += 1;
  match.lastScorer = teamIndex;
  const scorer = match.ball.lastTouch;
  const name = scorer ? `#${scorer.number}` : '';
  match.goalMessage = `${TEAMS[teamIndex].name} score! ${name}`;
  match.scorers.push({ team: teamIndex, minute: matchMinute(match), number: scorer ? scorer.number : 0 });
  match.phase = PHASE_GOAL;
  match.phaseTime = 0;
  match.excitement = 1;
  match.owner = null;
  emit(match, EVENT_GOAL, { team: teamIndex });
}

/** The final whistle: the match is over and a winner is named. */
function onFullTime(match) {
  match.phase = PHASE_FULLTIME;
  match.phaseTime = 0;
  match.owner = null;
  emit(match, EVENT_FULLTIME);
  emit(match, EVENT_WHISTLE, { blasts: 2 });
}

/**
 * Advance the match one fixed step. `input` is the human's current input.
 * Events the step produced are left on `match.events` for the loop to read.
 */
export function stepMatch(match, input, dt = STEP) {
  match.phaseTime += dt;
  match.excitement = Math.max(0.25, match.excitement - dt * 0.06);

  if (match.phase === PHASE_KICKOFF) {
    if (match.phaseTime >= KICKOFF_SECONDS) {
      match.phase = PHASE_PLAY;
      match.phaseTime = 0;
      const kicker = match.players.find((p) => p.team === match.kickoffTeam && p.slot === 4);
      if (kicker) {
        giveBall(match, kicker);
        match.controlled = kicker.team === 0 ? kicker : match.controlled;
      }
    }
    return;
  }

  if (match.phase === PHASE_GOAL) {
    if (match.phaseTime >= GOAL_HOLD_SECONDS) {
      resetKickoff(match, 1 - match.lastScorer);
    }
    return;
  }

  if (match.phase !== PHASE_PLAY) return;

  // The clock runs only while the ball is in play.
  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    onFullTime(match);
    return;
  }

  applyHumanInput(match, input, dt);
  stepAI(match, dt);

  for (const player of match.players) {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.vx *= Math.exp(-6 * dt);
    player.vy *= Math.exp(-6 * dt);
    player.bobPhase += dt * (Math.hypot(player.vx, player.vy) > 30 ? 11 : 2);
    clampToPitch(player);
    if (player === match.owner) player.possessionTime += dt;
  }
  separatePlayers(match);

  // The ball rides with its owner, a step ahead of their feet.
  if (match.owner) {
    const owner = match.owner;
    const ball = match.ball;
    const speed = Math.hypot(owner.vx, owner.vy);
    const dirX = speed > 12 ? owner.vx / speed : Math.cos(owner.facing);
    const dirY = speed > 12 ? owner.vy / speed : Math.sin(owner.facing);
    ball.x = owner.x + dirX * 22;
    ball.y = owner.y + dirY * 22;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.sinceTouch = 0;
  } else {
    const result = stepBall(match.ball, dt);
    if (result === 'goal-left' || result === 'goal-right') {
      const scoringTeam = result === 'goal-right' ? 0 : 1;
      // The team attacking right scores in the right goal, and vice versa.
      onGoal(match, TEAMS[0].attackSign === 1 ? scoringTeam : 1 - scoringTeam);
      return;
    }
    if (result === 'post') emit(match, EVENT_POST);
    contestLooseBall(match);
  }

  for (const player of match.players) {
    if (player !== match.owner) separatePlayerFromBall(player, match.ball);
  }
  updateControlled(match);
}
