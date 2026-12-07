// Harbor Cup: configuration for the 5-a-side arcade soccer match.
// One file, one job: every number the pitch, the teams, the clock and the
// ball physics share, so tuning the game means editing this file only.

// The logical pitch the simulation runs on. The renderer scales it to the
// canvas, so the match plays the same at any window size.
export const PITCH = {
  width: 960,
  height: 600,
  // Margin around the pitch for the stands, the crowd and the HUD.
  marginX: 46,
  marginY: 78,
  goalDepth: 30,
  goalHalfWidth: 62,
  penaltyDepth: 118,
  penaltyHalfWidth: 168,
  arcRadius: 74,
  centreRadius: 72,
};

// A match is one period of this many seconds. Short enough to finish in a
// sitting, long enough for a comeback.
export const MATCH_SECONDS = 120;

// Fixed simulation step, in seconds. The loop runs several of these per
// frame when a frame is slow, and none when it is fast.
export const STEP = 1 / 60;

export const BALL = {
  radius: 9,
  // How much of the ball's speed survives each second of rolling.
  friction: 0.42,
  // Hardest a shot can leave the boot, in pitch units per second.
  maxShotSpeed: 760,
  // A pass is softer and stays on the ground.
  passSpeed: 430,
  // The ball is "loose" above this speed and nobody owns it.
  looseSpeed: 210,
};

export const PLAYER = {
  radius: 15,
  // Top running speed, pitch units per second.
  speed: 232,
  sprintSpeed: 318,
  acceleration: 1900,
  // Seconds of full sprint before the legs give out.
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 15,
  // How close the ball must be to be dribbled.
  controlRadius: 26,
  // Seconds after a tackle before the same player can tackle again.
  tackleCooldown: 0.9,
};

// The two original clubs. Harbor Lights (the player's team, attacking right
// in the first half of the screen) wear teal; the Ember Foxes wear orange.
export const TEAMS = [
  {
    name: 'Harbor Lights',
    short: 'HBR',
    shirt: '#17b8a6',
    shirtDark: '#0d8a7c',
    shorts: '#123a5c',
    socks: '#ffffff',
    skin: ['#f2c79b', '#c98d5f', '#8a5a3b', '#f7d7b0'],
    attackSign: 1,
  },
  {
    name: 'Ember Foxes',
    short: 'EMB',
    shirt: '#f26d21',
    shirtDark: '#c24e0f',
    shorts: '#3a1c10',
    socks: '#ffd166',
    skin: ['#f2c79b', '#c98d5f', '#8a5a3b', '#f7d7b0'],
    attackSign: -1,
  },
];

// Where each shirt lines up at kickoff, as fractions of the pitch, for the
// team attacking right. x is measured from that team's own goal.
export const FORMATION = [
  { role: 'keeper', x: 0.045, y: 0.5 },
  { role: 'defender', x: 0.24, y: 0.26 },
  { role: 'defender', x: 0.24, y: 0.74 },
  { role: 'midfield', x: 0.44, y: 0.38 },
  { role: 'forward', x: 0.44, y: 0.62 },
];

export const PLAYER_NUMBERS = [1, 4, 5, 8, 9];

export const AUDIO = {
  // Master gain for every WebAudio sound the game makes.
  volume: 0.5,
};

export const STORAGE_BEST_KEY = 'harbor-cup-best-result';
