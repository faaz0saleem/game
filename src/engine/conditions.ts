import type { Cmp, Condition, GameState, StatPath } from './types';

function cmp(v: number, c: Cmp): boolean {
  if (c.gte !== undefined && !(v >= c.gte)) return false;
  if (c.gt !== undefined && !(v > c.gt)) return false;
  if (c.lte !== undefined && !(v <= c.lte)) return false;
  if (c.lt !== undefined && !(v < c.lt)) return false;
  if (c.eq !== undefined && v !== c.eq) return false;
  return true;
}

export function earmarkedCents(s: GameState): number {
  return s.money.earmarks.reduce((n, e) => n + e.cents, 0);
}

export function statOf(s: GameState, path: StatPath): number {
  return s.stats[path] ?? 0;
}

/** Evaluate a declarative condition against a (pre-choice) state. */
export function evaluate(c: Condition | undefined, s: GameState): boolean {
  if (!c) return true;
  if ('all' in c) return c.all.every((x) => evaluate(x, s));
  if ('any' in c) return c.any.some((x) => evaluate(x, s));
  if ('not' in c) return !evaluate(c.not, s);
  if ('flag' in c) {
    const v = s.flags[c.flag];
    return c.eq === undefined ? Boolean(v) : v === c.eq;
  }
  if ('stat' in c) return cmp(statOf(s, c.stat), c);
  if ('knows' in c) return Boolean(s.knows[c.knows]);
  if ('item' in c) return s.items.includes(c.item);
  if ('chose' in c) {
    const ch = s.choices[c.chose];
    if (!ch) return false;
    if (c.option && ch.option !== c.option) return false;
    if (c.variant && ch.variant !== c.variant) return false;
    return true;
  }
  if ('money' in c) {
    const m = s.money;
    const v =
      c.money === 'cash' ? m.cashCents :
      c.money === 'bank' ? m.bankCents :
      c.money === 'sats' ? m.sats :
      m.cashCents - earmarkedCents(s);
    return cmp(v, c);
  }
  if ('promise' in c) {
    const p = s.promises.find((x) => x.id === c.promise);
    if (!p) return false;
    return c.status ? p.status === c.status : true;
  }
  throw new Error(`Unknown condition ${JSON.stringify(c)}`);
}
