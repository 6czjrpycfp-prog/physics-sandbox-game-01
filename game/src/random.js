// A tiny seeded random number generator, so a world built from a seed is
// the same every time it is built. Mulberry32: small, fast, good enough for
// a game.

/** Make a random function from an integer seed. */
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one item from an array. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
