// Harbor Cup: boot and the one loop. Input is read every frame, the match
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between five
// screens: title, play, paused, goal and full time.
//
// ?seed=N fixes the match's random stream. ?shot=title|play|goal|end stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_POST, EVENT_TACKLE, EVENT_WHISTLE, PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE, createMatch, startMatch, stepMatch } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { paintShot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const match = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas, (x, y) => renderer.toPitch(x, y));

let screen = SCREEN_TITLE;
let paused = false;
let lastTime = performance.now();
let accumulated = 0;

// A handle for automated play-testing: the live match, the screen on show,
// and whether the game is paused. The game never reads it.
window.__harborCup = {
  match,
  get screen() { return screen; },
  get paused() { return paused; },
};

function announce(text) {
  status.textContent = text;
}

function drainEvents() {
  for (const event of match.events) {
    if (event.type === EVENT_KICK) audio.kick(event.power ?? 0.5);
    else if (event.type === EVENT_POST) audio.post();
    else if (event.type === EVENT_TACKLE) audio.kick(0.2);
    else if (event.type === EVENT_WHISTLE) audio.whistle(event.blasts ?? 1);
    else if (event.type === EVENT_GOAL) {
      audio.goalCheer();
      audio.crowdSwell(true);
      announce(`${event.team === 0 ? 'Harbor Lights' : 'Ember Foxes'} score!`);
    } else if (event.type === EVENT_FULLTIME) {
      audio.crowdSwell(false);
      announce('Full time.');
    }
  }
  match.events.length = 0;
}

function onConfirm() {
  audio.resume();
  audio.click();
  if (screen === SCREEN_TITLE) {
    startMatch(match);
    screen = SCREEN_PLAY;
    audio.startCrowd();
    announce('Kickoff. Harbor Lights to start.');
  } else if (screen === SCREEN_OVER || paused) {
    paused = false;
    startMatch(match);
    screen = SCREEN_PLAY;
    announce('Kickoff. Harbor Lights to start.');
  }
}

function onPause() {
  if (screen !== SCREEN_PLAY) return;
  paused = !paused;
  input.clear();
  announce(paused ? 'Paused.' : 'Back underway.');
}

function frame(now) {
  const elapsed = Math.min(MAX_FRAME, (now - lastTime) / 1000);
  lastTime = now;

  if (input.takeAction(ACTION_CONFIRM)) onConfirm();
  if (input.takeAction(ACTION_PAUSE)) onPause();

  if (screen === SCREEN_PLAY && !paused && match.phase === PHASE_PLAY) {
    accumulated += elapsed;
    while (accumulated >= STEP) {
      stepMatch(match, input.read(), STEP);
      accumulated -= STEP;
      drainEvents();
      if (match.phase !== PHASE_PLAY) break;
    }
  } else if (screen === SCREEN_PLAY && !paused && match.phase !== PHASE_TITLE) {
    // Kickoff, goal and full-time phases still tick their own timers.
    accumulated += elapsed;
    while (accumulated >= STEP) {
      stepMatch(match, { moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false, passTarget: null }, STEP);
      accumulated -= STEP;
      drainEvents();
      if (match.phase === PHASE_PLAY) break;
    }
  }

  const shown = paused ? SCREEN_PAUSED : screen;
  renderer.render(match, shown, now / 1000);
  requestAnimationFrame(frame);
}

if (shot) {
  // A staged screenshot: run the scene, paint it, and stop.
  screen = stageShot(match, shot);
  paintShot(renderer, match, screen);
  announce(screen === SCREEN_OVER ? 'Full time.' : 'Harbor Cup.');
} else {
  announce('Harbor Cup. Press Enter to kick off.');
  requestAnimationFrame(frame);
}
