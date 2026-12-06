import { describe, expect, it } from 'vitest';
import { budget, buildPlan } from '../src/engine/plan';

describe('100-chapter plan', () => {
  const plan = buildPlan();
  it('has 100 chapters × 10 decisions = 1,000 slots', () => {
    expect(plan).toHaveLength(100);
    const ids = plan.flatMap((c) => c.slots.map((s) => s.id));
    expect(ids).toHaveLength(1000);
    expect(new Set(ids).size).toBe(1000);
    expect(ids[0]).toBe('0001');
    expect(ids[999]).toBe('1000');
  });
  it('mixes 700 quick, 250 story and 50 turning decisions', () => {
    const kinds = plan.flatMap((c) => c.slots.map((s) => s.kind));
    expect(kinds.filter((k) => k === 'quick')).toHaveLength(700);
    expect(kinds.filter((k) => k === 'story')).toHaveLength(250);
    expect(kinds.filter((k) => k === 'turning')).toHaveLength(50);
  });
  it('covers December 2010 in chapters 1–4, then 60 decisions per year 2011–2026', () => {
    expect(plan.slice(0, 4).every((c) => c.year === 2010)).toBe(true);
    for (let y = 2011; y <= 2026; y++) {
      const n = plan.filter((c) => c.year === y).reduce((a, c) => a + c.slots.length, 0);
      expect(n, `year ${y}`).toBe(60);
    }
  });
  it('reports a reading-time budget', () => {
    const b = budget(plan);
    expect(b.total).toBe(1000);
    expect(b.hours).toBeGreaterThan(0);
  });
});
