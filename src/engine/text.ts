/**
 * Line filtering and template tokens. Only facts that exist in this save are
 * ever interpolated: {cash}, {bank}, {sats}, {supervisor}, {trust.mom} …
 */
import { evaluate, earmarkedCents } from './conditions';
import { PERSON_NAME } from './names';
import { fmtCents, fmtSats } from './money';
import type { CastCue, GameState, Line } from './types';

export function visibleLines(lines: Line[], s: GameState): Line[] {
  return lines.filter((l) => evaluate(l.when, s));
}

export function visibleCast(cast: CastCue[], s: GameState): CastCue[] {
  return cast.filter((c) => evaluate(c.when, s));
}

export function interpolate(text: string, s: GameState): string {
  return text.replace(/\{([a-zA-Z.]+)\}/g, (m, key: string) => {
    switch (key) {
      case 'cash': return fmtCents(s.money.cashCents);
      case 'bank': return fmtCents(s.money.bankCents);
      case 'sats': return fmtSats(s.money.sats);
      case 'unearmarked': return fmtCents(s.money.cashCents - earmarkedCents(s));
      case 'supervisor': return s.money.bankLinkedBy ? PERSON_NAME[s.money.bankLinkedBy] : 'Nobody';
      default:
        if (key in s.stats) return String(s.stats[key as keyof typeof s.stats]);
        return m;
    }
  });
}

export function renderLines(lines: Line[], pre: GameState, post: GameState = pre): Line[] {
  return visibleLines(lines, pre).map((l) => ({ ...l, text: interpolate(l.text, post) }));
}
