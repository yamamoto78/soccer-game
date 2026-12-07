// Harbor Cup: a small seeded random number generator, so a match (and a
// screenshot staged from one) plays the same way every time for one seed.

/**
 * A mulberry32 generator: fast, deterministic, and good enough for kickoff
 * jitter, crowd noise and AI decisions. `seed` is any 32-bit integer.
 */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [min, max) from `random`. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one element of `items` using `random`. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
