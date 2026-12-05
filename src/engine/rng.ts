/**
 * Seeded, persisted randomness. The seed and cursor live in the save, so a
 * stochastic outcome (mining odds, a dice-like event) replays identically
 * after refresh and cannot be re-rolled by reloading.
 */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic draw number `cursor` for `seed` (stateless; cursor is persisted by the caller). */
export function draw(seed: number, cursor: number): number {
  const r = mulberry32((seed ^ Math.imul(cursor + 1, 0x9e3779b1)) >>> 0);
  r();
  return r();
}

export function newSeed(): number {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }
  return Math.floor(Math.random() * 2 ** 32);
}
