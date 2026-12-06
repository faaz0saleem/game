import { describe, expect, it } from 'vitest';
import { fmtCents, fmtSats, formatQuote, parseDecimal, proceedsCents, satsForCents, valueCents } from '../src/engine/money';

describe('money', () => {
  it('buys exactly 398,406,374 sats with $1 at $0.2510', () => {
    expect(satsForCents(100, parseDecimal('0.2510'))).toBe(398_406_374);
  });
  it('floors sats instead of rounding up', () => {
    // $1 / $0.30 = 3.3333… BTC → floor to the sat
    expect(satsForCents(100, parseDecimal('0.30'))).toBe(333_333_333);
  });
  it('keeps decimal quotes exact', () => {
    expect(formatQuote(parseDecimal('0.2510'))).toBe('$0.2510');
    expect(formatQuote(parseDecimal('0.255'))).toBe('$0.2550');
  });
  it('values holdings half-up but pays proceeds floored', () => {
    const p = parseDecimal('0.2060');
    const sats = 398_406_374;
    expect(valueCents(sats, p)).toBe(82); // 82.07…¢ valuation
    expect(proceedsCents(sats, p)).toBe(82);
    expect(valueCents(1_000_000, parseDecimal('0.5'))).toBe(1); // 0.5¢ rounds half-up for display
    expect(proceedsCents(1_000_000, parseDecimal('0.5'))).toBe(0); // never pays a fraction you didn't get
  });
  it('formats cents and sats', () => {
    expect(fmtCents(1100)).toBe('$11.00');
    expect(fmtSats(398_406_374)).toContain('398,406,374');
  });
});
