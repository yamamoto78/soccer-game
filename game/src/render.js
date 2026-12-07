// Harbor Cup: everything the eye sees, painted on one canvas. One file,
// one job: the pitch, the players, the ball, the scoreboard and every
// screen — title, pause, goal and full time — from the match state.

import { PITCH, PLAYER, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, PHASE_TITLE, clockText, matchMinute } from './world.js';

// The pause screen is a render-only state; the world never sets it.
export const PHASE_PAUSED = 'paused';
export const SCREEN_TITLE = PHASE_TITLE;
export const SCREEN_PLAY = PHASE_PLAY;
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = PHASE_FULLTIME;

const VIEW_WIDTH = PITCH.width + PITCH.marginX * 2;
const VIEW_HEIGHT = PITCH.height + PITCH.marginY * 2;

/** Deterministic crowd dots: a hash of the seat index, so the stands never move. */
function crowdDot(index, random) {
  return {
    x: random(),
    y: random(),
    color: random(),
    phase: random() * Math.PI * 2,
  };
}

const CROWD_COLORS = ['#f4d35e', '#ee964b', '#f95738', '#e8e8e8', '#5bc0be', '#ff8fa3', '#9b5de5', '#f15bb5'];

/** Build the renderer for `canvas`. It scales the whole view to fit. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  let seedState = 123456789;
  const nextRandom = () => {
    seedState = (seedState * 1664525 + 1013904223) >>> 0;
    return seedState / 4294967296;
  };
  for (let i = 0; i < 680; i += 1) crowd.push(crowdDot(i, nextRandom));

  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let width = 0;
  let height = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(width / VIEW_WIDTH, height / VIEW_HEIGHT);
    offsetX = (width - VIEW_WIDTH * scale) / 2;
    offsetY = (height - VIEW_HEIGHT * scale) / 2;
  }

  resize();
  window.addEventListener('resize', resize);

  /** Convert a mouse position on the page into pitch coordinates. */
  function toPitch(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - offsetX) / scale - PITCH.marginX;
    const y = (clientY - rect.top - offsetY) / scale - PITCH.marginY;
    if (x < 0 || x > PITCH.width || y < 0 || y > PITCH.height) return null;
    return { x, y };
  }

  function px(x) {
    return offsetX + (x + PITCH.marginX) * scale;
  }
  function py(y) {
    return offsetY + (y + PITCH.marginY) * scale;
  }
  function s(value) {
    return value * scale;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCrowd(match, time) {
    const bounce = match ? match.excitement : 0.25;
    const band = 26 * scale;
    for (const dot of crowd) {
      // Seats ring the pitch on all four sides.
      let x;
      let y;
      const side = Math.floor(dot.x * 4);
      if (side === 0) {
        x = dot.x * VIEW_WIDTH;
        y = dot.y * 30;
      } else if (side === 1) {
        x = dot.x * VIEW_WIDTH;
        y = VIEW_HEIGHT - dot.y * 30;
      } else if (side === 2) {
        x = dot.x * 26;
        y = 30 + dot.y * (VIEW_HEIGHT - 60);
      } else {
        x = VIEW_WIDTH - dot.x * 26;
        y = 30 + dot.y * (VIEW_HEIGHT - 60);
      }
      const jump = Math.max(0, Math.sin(time * 7 + dot.phase)) * bounce * 7;
      ctx.fillStyle = CROWD_COLORS[Math.floor(dot.color * CROWD_COLORS.length)];
      ctx.beginPath();
      ctx.arc(offsetX + x * scale, offsetY + y * scale - jump * scale, Math.max(1.2, 2 * scale), 0, Math.PI * 2);
      ctx.fill();
    }
    void band;
  }

  function drawPitch() {
    // The grass: mown stripes across the pitch.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
      ctx.fillRect(px((PITCH.width / stripes) * i), py(0), s(PITCH.width / stripes) + 1, s(PITCH.height));
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = Math.max(1.5, 2.5 * scale);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';

    // Boundary.
    ctx.strokeRect(px(0), py(0), s(PITCH.width), s(PITCH.height));
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(px(PITCH.width / 2), py(0));
    ctx.lineTo(px(PITCH.width / 2), py(PITCH.height));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px(PITCH.width / 2), py(PITCH.height / 2), s(PITCH.centreRadius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px(PITCH.width / 2), py(PITCH.height / 2), s(4), 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const end of [0, 1]) {
      const x0 = end === 0 ? 0 : PITCH.width;
      const dir = end === 0 ? 1 : -1;
      ctx.strokeRect(
        px(Math.min(x0, x0 + dir * PITCH.penaltyDepth)),
        py(PITCH.height / 2 - PITCH.penaltyHalfWidth),
        s(PITCH.penaltyDepth),
        s(PITCH.penaltyHalfWidth * 2),
      );
      ctx.strokeRect(
        px(Math.min(x0, x0 + dir * 52)),
        py(PITCH.height / 2 - 96),
        s(52),
        s(192),
      );
      ctx.beginPath();
      ctx.arc(px(x0 + dir * 82), py(PITCH.height / 2), s(PITCH.arcRadius), end === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, end === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(px(x0 + dir * 82), py(PITCH.height / 2), s(3.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGoal(end) {
    const x0 = end === 0 ? 0 : PITCH.width;
    const dir = end === 0 ? -1 : 1;
    const top = PITCH.height / 2 - PITCH.goalHalfWidth;
    const bottom = PITCH.height / 2 + PITCH.goalHalfWidth;
    // The net, drawn as a faint box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(px(Math.min(x0, x0 + dir * PITCH.goalDepth)), py(top), s(PITCH.goalDepth), s(PITCH.goalHalfWidth * 2));
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(1, 1 * scale);
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(px(x0 + (dir * PITCH.goalDepth * i) / 6), py(top));
      ctx.lineTo(px(x0 + (dir * PITCH.goalDepth * i) / 6), py(bottom));
      ctx.stroke();
    }
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(px(x0), py(top + ((bottom - top) * i) / 5));
      ctx.lineTo(px(x0 + dir * PITCH.goalDepth), py(top + ((bottom - top) * i) / 5));
      ctx.stroke();
    }
    // The posts and crossbar, bright white.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, 4 * scale);
    ctx.beginPath();
    ctx.moveTo(px(x0), py(top));
    ctx.lineTo(px(x0), py(bottom));
    ctx.stroke();
  }

  function drawPlayer(player, match, time) {
    const team = TEAMS[player.team];
    const bob = Math.sin(player.bobPhase) * 1.5;
    const isControlled = match && match.controlled === player;
    const hasBall = match && match.owner === player;

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(px(player.x), py(player.y) + s(11), s(13), s(5), 0, 0, Math.PI * 2);
    ctx.fill();

    // Controlled-player ring and direction tick.
    if (isControlled) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = Math.max(2, 2.5 * scale);
      ctx.beginPath();
      ctx.arc(px(player.x), py(player.y + bob), s(PLAYER.radius + 6), 0, Math.PI * 2);
      ctx.stroke();
      const ax = player.x + Math.cos(player.facing) * (PLAYER.radius + 13);
      const ay = player.y + bob + Math.sin(player.facing) * (PLAYER.radius + 13);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(px(ax), py(ay));
      ctx.lineTo(px(ax - 8), py(ay - 5));
      ctx.lineTo(px(ax - 8), py(ay + 5));
      ctx.closePath();
      ctx.fill();
    }

    // Body: shirt circle with a darker ring, head, and number.
    ctx.fillStyle = team.shirtDark;
    ctx.beginPath();
    ctx.arc(px(player.x), py(player.y + bob), s(PLAYER.radius + 1.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(px(player.x), py(player.y + bob), s(PLAYER.radius), 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = player.skin;
    ctx.beginPath();
    ctx.arc(px(player.x), py(player.y + bob - s(4)), s(6.5), 0, Math.PI * 2);
    ctx.fill();
    // Number on the shirt.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(9, Math.round(12 * scale))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), px(player.x), py(player.y + bob + s(5)));

    // Stamina bar under the controlled player.
    if (isControlled) {
      const w = s(44);
      const h = Math.max(3, 5 * scale);
      const bx = px(player.x) - w / 2;
      const by = py(player.y) + s(24);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(bx - 1, by - 1, w + 2, h + 2, 3);
      ctx.fill();
      ctx.fillStyle = player.stamina > 30 ? '#7CFC98' : '#ffb703';
      roundRect(bx, by, w * (player.stamina / 100), h, 3);
      ctx.fill();
    }
    void hasBall;
    void time;
  }

  function drawBall(match) {
    const ball = match.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion streak when the ball flies.
    if (speed > 260) {
      const len = Math.min(46, speed * 0.06);
      const nx = ball.vx / speed;
      const ny = ball.vy / speed;
      const gradient = ctx.createLinearGradient(
        px(ball.x), py(ball.y - ball.z * 0.6),
        px(ball.x - nx * len), py(ball.y - ny * len - ball.z * 0.6),
      );
      gradient.addColorStop(0, 'rgba(255,255,255,0.55)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = s(7);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px(ball.x - nx * len), py(ball.y - ny * len - ball.z * 0.6));
      ctx.lineTo(px(ball.x), py(ball.y - ball.z * 0.6));
      ctx.stroke();
    }
    // Shadow on the grass, shrinking as the ball rises.
    const shadowScale = Math.max(0.45, 1 - ball.z / 130);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(px(ball.x), py(ball.y) + s(8), s(10) * shadowScale, s(4.5) * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball: white with a dark pentagon and seams, so it reads at speed.
    const bx = px(ball.x);
    const by = py(ball.y - ball.z * 0.6);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, s(9), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d3557';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.stroke();
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.arc(bx, by, s(3.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(29,53,87,0.7)';
    ctx.lineWidth = Math.max(1, 1 * scale);
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2 + ball.x * 0.01;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(angle) * s(3.2), by + Math.sin(angle) * s(3.2));
      ctx.lineTo(bx + Math.cos(angle) * s(8), by + Math.sin(angle) * s(8));
      ctx.stroke();
    }
  }

  function drawScoreboard(match) {
    const boardW = Math.min(560, width * 0.72) * 1;
    const boardH = 58;
    const bx = (width - boardW) / 2;
    const by = 8;
    ctx.fillStyle = 'rgba(10, 25, 47, 0.92)';
    roundRect(bx, by, boardW, boardH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    roundRect(bx, by, boardW, boardH, 10);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `bold 17px sans-serif`;
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[0].short, bx + boardW * 0.24, by + boardH / 2);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[1].short, bx + boardW * 0.76, by + boardH / 2);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `bold 24px sans-serif`;
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, bx + boardW / 2, by + 21);

    // The clock, under the score, with the match minute beside it.
    ctx.font = `bold 13px sans-serif`;
    ctx.fillStyle = '#ffd166';
    const minute = match.phase === PHASE_FULLTIME ? 90 : matchMinute(match);
    ctx.fillText(`${clockText(match)}  ·  ${minute}'`, bx + boardW / 2, by + 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = `12px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('HARBOR CUP', bx + 14, by + 21);
    ctx.textAlign = 'right';
    ctx.fillText(match.phase === PHASE_FULLTIME ? 'FULL TIME' : '1ST HALF', bx + boardW - 14, by + 21);
  }

  function drawHint(text) {
    ctx.font = `13px sans-serif`;
    const textWidth = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(8, 20, 38, 0.72)';
    roundRect(width / 2 - textWidth / 2 - 12, height - 32, textWidth + 24, 22, 11);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height - 21);
  }

  function panel(widthPx, heightPx) {
    const x = (width - widthPx) / 2;
    const y = (height - heightPx) / 2;
    ctx.fillStyle = 'rgba(8, 20, 38, 0.88)';
    roundRect(x, y, widthPx, heightPx, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    roundRect(x, y, widthPx, heightPx, 16);
    ctx.stroke();
    return { x, y };
  }

  function drawTitle(match) {
    drawScoreboard(match);
    const { x, y } = panel(620, 340);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = `bold 15px sans-serif`;
    ctx.fillText('★  THE HARBOR CUP  ★', width / 2, y + 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 52px sans-serif`;
    ctx.fillText('SUNSET STRIKERS', width / 2, y + 104);
    ctx.font = `20px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Harbor Lights  vs  Ember Foxes', width / 2, y + 148);
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.fillRect(width / 2 - 150, y + 172, 60, 10);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillRect(width / 2 + 90, y + 172, 60, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = `16px sans-serif`;
    ctx.fillText('Five-a-side arcade soccer — two minutes, one winner.', width / 2, y + 208);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `14px sans-serif`;
    ctx.fillText('Move: WASD / Arrow keys      Pass: X or click      Shoot: Space      Sprint: Shift', width / 2, y + 240);
    ctx.fillText('Pause: P      The nearest Harbor Light to the ball is yours.', width / 2, y + 264);
    ctx.fillStyle = '#ffd166';
    ctx.font = `bold 18px sans-serif`;
    ctx.fillText('Press ENTER to kick off', width / 2, y + 304);
    void x;
  }

  function drawGoalBanner(match) {
    const pulse = 1 + Math.sin(match.phaseTime * 9) * 0.04;
    ctx.save();
    ctx.translate(width / 2, height * 0.32);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 64px sans-serif`;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillText('GOAL!', 0, 0);
    ctx.font = `bold 22px sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(match.goalMessage, 0, 52);
    ctx.font = `18px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`${TEAMS[0].name} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].name}`, 0, 84);
    ctx.restore();
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 12, 24, 0.6)';
    ctx.fillRect(0, 0, width, height);
    const { y } = panel(420, 200);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 36px sans-serif`;
    ctx.fillText('PAUSED', width / 2, y + 62);
    ctx.font = `16px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Press P or Esc to carry on', width / 2, y + 116);
    ctx.fillText('Press Enter to restart the match', width / 2, y + 148);
  }

  function drawFullTime(match) {
    const { y } = panel(640, 380);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const winner = match.score[0] > match.score[1] ? 0 : match.score[1] > match.score[0] ? 1 : -1;
    ctx.fillStyle = '#ffd166';
    ctx.font = `bold 15px sans-serif`;
    ctx.fillText('FULL TIME  ·  THE WHISTLE HAS GONE', width / 2, y + 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 40px sans-serif`;
    ctx.fillText(
      winner === -1 ? "IT'S A DRAW!" : `${TEAMS[winner].name.toUpperCase()} WIN!`,
      width / 2,
      y + 92,
    );
    ctx.font = `bold 44px sans-serif`;
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, width / 2, y + 152);
    ctx.font = `16px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`${TEAMS[0].name}  vs  ${TEAMS[1].name}`, width / 2, y + 192);
    // Scorers and match stats, wrapped so a goal-filled match still fits.
    ctx.font = `15px sans-serif`;
    if (match.scorers.length === 0) {
      ctx.fillText('No goals — a goalless draw under the lights.', width / 2, y + 226);
    } else {
      const bits = match.scorers.map((g) => `${TEAMS[g.team].short} #${g.number} ${g.minute}'`);
      const half = Math.ceil(bits.length / 2);
      const firstLine = bits.slice(0, half).join('   ·   ');
      const secondLine = bits.slice(half).join('   ·   ');
      ctx.fillText(firstLine, width / 2, y + 222);
      if (secondLine) ctx.fillText(secondLine, width / 2, y + 246);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(
      `Shots  ${match.shots[0]} – ${match.shots[1]}      Passes  ${match.passes[0]} – ${match.passes[1]}      Tackles  ${match.tackles[0]} – ${match.tackles[1]}`,
      width / 2,
      y + 276,
    );
    ctx.fillStyle = '#ffd166';
    ctx.font = `bold 18px sans-serif`;
    ctx.fillText('Press ENTER to play again', width / 2, y + 322);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = `14px sans-serif`;
    ctx.fillText('Harbor Cup · an original game — no real club, no borrowed kit.', width / 2, y + 350);
  }

  function drawKickoffCue(match) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 20px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText('KICKOFF', width / 2, height * 0.24);
    ctx.font = `15px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(`${TEAMS[match.kickoffTeam].name} to kick off`, width / 2, height * 0.24 + 28);
  }

  /** Paint one frame of `match` in `screen` state at `time` seconds. */
  function render(match, screen, time) {
    ctx.clearRect(0, 0, width, height);
    // The night around the ground.
    const surround = ctx.createLinearGradient(0, 0, 0, height);
    surround.addColorStop(0, '#0b1f33');
    surround.addColorStop(1, '#0a2e1d');
    ctx.fillStyle = surround;
    ctx.fillRect(0, 0, width, height);

    drawCrowd(match, time);
    drawPitch();
    drawGoal(0);
    drawGoal(1);

    // Players sorted so the lower ones paint over the higher ones.
    const ordered = [...match.players].sort((a, b) => a.y - b.y);
    for (const player of ordered) drawPlayer(player, match, time);
    drawBall(match);

    drawScoreboard(match);
    if (screen === SCREEN_TITLE) drawTitle(match);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (match.phase === PHASE_KICKOFF && screen === SCREEN_PLAY) drawKickoffCue(match);
    if (match.phase === PHASE_GOAL) drawGoalBanner(match);
    if (match.phase === PHASE_FULLTIME) drawFullTime(match);
    if (screen === SCREEN_PLAY && match.phase !== PHASE_FULLTIME) {
      drawHint('WASD / Arrows move · X or click pass · Space shoot · Shift sprint · P pause');
    }
  }

  return { render, resize, toPitch };
}
