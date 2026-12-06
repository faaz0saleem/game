/**
 * Plays every one of the 3^10 = 59,049 Friday paths through the real engine.
 */
import { describe, expect, it } from 'vitest';
import { advance, commitChoice, resolveScene } from '../src/engine/engine';
import { checkScene } from '../src/engine/validate';
import { lintChapters } from '../src/engine/validate';
import type { GameState } from '../src/engine/types';
import { CONTENT, INDEX, atFirstDecision, route } from './helpers';

describe('chapter 1 content lint', () => {
  it('has no authoring issues', () => {
    expect(lintChapters(CONTENT.chapters)).toEqual([]);
  });
});

describe('every Friday path', () => {
  it('completes all 59,049 paths with valid scenes and no negative balances', () => {
    const variantsSeen = new Set<string>();
    const issues: string[] = [];
    let complete = 0, zeroBtcQuiet = 0, starChecks = 0;
    const walk = (s: GameState, depth: number) => {
      if (s.phase === 'summary') {
        complete++;
        if (!s.checkpoints['friday-complete']) issues.push('no checkpoint');
        if (s.flags.plugRepaired) { starChecks++; if (s.flags.starLit !== true) issues.push(`star dark despite repair: ${Object.values(s.choices).map((c) => c.option).join('>')}`); }
        if (!s.money.sats) zeroBtcQuiet++;
        return;
      }
      const scene = resolveScene(s, INDEX);
      variantsSeen.add(`${scene.slot.id}/${scene.variant.id}`);
      for (const i of checkScene(s, INDEX)) issues.push(`${i.where}: ${i.problem}`);
      for (const o of scene.options) {
        const r = commitChoice(s, INDEX, s.slot, o.id);
        if (!r.ok) { issues.push(`${s.slot}/${o.id}: ${r.reason}`); continue; }
        const m = r.state.money;
        if (m.cashCents < 0 || m.bankCents < 0 || m.sats < 0) issues.push(`negative balance at ${s.slot}/${o.id}`);
        if (issues.length > 20) return;
        walk(advance(r.state, INDEX), depth + 1);
      }
    };
    walk(atFirstDecision(), 0);
    expect(issues).toEqual([]);
    expect(complete).toBe(59_049);
    expect(starChecks).toBeGreaterThan(0);
    expect(zeroBtcQuiet).toBeGreaterThan(0);
    // every authored variant is reachable except the 0002 safety fallback
    const authored = CONTENT.chapters[0].slots.flatMap((sl) => sl.variants.map((v) => `${sl.id}/${v.id}`));
    expect(authored.filter((k) => !variantsSeen.has(k))).toEqual(['0002/fallback']);
  }, 240_000);
});

describe('reference routes', () => {
  it('A: paid work, Mom links $1, buy at $0.2510 → $11.00 cash, $0 bank, 398,406,374 sats', () => {
    const s = route(['work', 'lights', 'finish', 'bakery', 'walk', 'help', 'mom', 'buy', 'predict', 'stay']);
    expect(s.money.cashCents).toBe(1100);
    expect(s.money.bankCents).toBe(0);
    expect(s.money.sats).toBe(398_406_374);
    expect(s.flags.starLit).toBe(true);
    expect(s.forecasts.find((f) => f.id === 'porch-star-8pm')?.outcome).toBe('averted');
  });
  it('B: quiet Mom route keeps $10.00 cash and zero BTC', () => {
    const s = route(['mom', 'quiet', 'hard', 'book', 'sunday', 'brace', 'keep', 'close', 'note', 'stay']);
    expect(s.money.cashCents).toBe(1000);
    expect(s.money.sats).toBe(0);
    expect(s.money.bankCents).toBe(0);
  });
  it('without the plug repair, a public forecast at 8:00 comes true and reaches only witnesses', () => {
    const s = route(['mom', 'quiet', 'hard', 'book', 'sunday', 'brace', 'keep', 'close', 'predict', 'stay']);
    const f = s.forecasts.find((x) => x.id === 'porch-star-8pm')!;
    expect(f.outcome).toBe('correct');
    expect(f.witnesses.length).toBeGreaterThan(0);
    expect(f.witnesses).not.toContain('tess');
  });
});
