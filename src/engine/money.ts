/**
 * Money primitives. Cash in integer cents, BTC in integer satoshis,
 * quotes as exact decimals (bigint units + scale). No floats touch balances.
 */

export const SATS_PER_BTC = 100_000_000n;

export interface Decimal {
  units: bigint;
  scale: number;
}

export function parseDecimal(text: string): Decimal {
  const s = text.trim();
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`Not a non-negative decimal: "${text}"`);
  const [whole, frac = ''] = s.split('.');
  return { units: BigInt(whole + frac), scale: frac.length };
}

export function formatDecimal(d: Decimal, minScale = 2): string {
  const neg = d.units < 0n;
  let digits = (neg ? -d.units : d.units).toString().padStart(d.scale + 1, '0');
  const whole = d.scale ? digits.slice(0, -d.scale) : digits;
  let frac = d.scale ? digits.slice(-d.scale) : '';
  while (frac.length > minScale && frac.endsWith('0')) frac = frac.slice(0, -1);
  while (frac.length < minScale) frac += '0';
  digits = frac ? `${whole}.${frac}` : whole;
  return (neg ? '-' : '') + digits;
}

/** Quote formatted with exactly four decimals, as on the club board. */
export function formatQuote(d: Decimal): string {
  return '$' + formatDecimal(d, 4);
}

/** Satoshis purchasable with `cents` at `price` USD/BTC, rounded DOWN. */
export function satsForCents(cents: number, price: Decimal): number {
  assertCents(cents);
  if (price.units <= 0n) throw new Error('Price must be positive');
  // sats = cents/100 / (units/10^scale) * 1e8 = cents * 10^scale * 1e8 / (100 * units)
  const num = BigInt(cents) * 10n ** BigInt(price.scale) * SATS_PER_BTC;
  const den = 100n * price.units;
  return Number(num / den);
}

/** Market value of sats at price, cents, rounded half-up (valuation — never cash). */
export function valueCents(sats: number, price: Decimal): number {
  const num = BigInt(sats) * price.units * 100n;
  const den = SATS_PER_BTC * 10n ** BigInt(price.scale);
  return Number((num * 2n + den) / (den * 2n));
}

/** Cash proceeds from selling sats at price, cents, rounded DOWN (a sale never creates money). */
export function proceedsCents(sats: number, price: Decimal): number {
  const num = BigInt(sats) * price.units * 100n;
  const den = SATS_PER_BTC * 10n ** BigInt(price.scale);
  return Number(num / den);
}

export function assertCents(c: number): void {
  if (!Number.isSafeInteger(c)) throw new Error(`Cents must be an integer, got ${c}`);
}

export function fmtCents(c: number, opts: { sign?: boolean } = {}): string {
  const neg = c < 0;
  const abs = Math.abs(c);
  const s = `$${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`;
  if (neg) return `−${s}`;
  return opts.sign && c > 0 ? `+${s}` : s;
}

export function fmtSats(s: number, opts: { sign?: boolean } = {}): string {
  const neg = s < 0;
  const body = Math.abs(s).toLocaleString('en-US');
  if (neg) return `−${body}`;
  return opts.sign && s > 0 ? `+${body}` : body;
}

/** "3.98406374" */
export function fmtBtc(sats: number): string {
  const whole = Math.floor(sats / 1e8);
  const frac = String(sats % 1e8).padStart(8, '0');
  return `${whole}.${frac}`;
}
