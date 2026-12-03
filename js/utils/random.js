/*
 * "FIXED" RANDOMNESS
 * ------------------
 * Normal randomness gives a different result every time. We need
 * randomness that is the same on every device and every refresh,
 * like a deck of cards shuffled once and then dealt one per day.
 * A "seed" number makes that possible: same seed = same shuffle.
 */
window.RandomUtils = (function () {
  // A small, well-known seeded random number generator (mulberry32).
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Returns the numbers 0..count-1 in a shuffled order (Fisher-Yates).
  function shuffledOrder(count, seed) {
    const rand = seeded(seed);
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  return { seeded, shuffledOrder };
})();
