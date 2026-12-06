/**
 * Whole-share accounting on raw (as-traded) closes, with splits and cash
 * dividends applied as dated corporate actions. Orders stay disabled until a
 * verified sessions calendar and corporate-action file are loaded.
 */

export interface SharePosition {
  qty: number; // whole shares
  costCents: number;
}

export interface Split { date: string; ratio: [number, number] } // [new, old], e.g. [2,1]
export interface Dividend { exDate: string; centsPerShare: number }

export interface StockData {
  ticker: string;
  listedOn: string;
  sessions: Set<string> | null; // null → not verified, orders disabled
  closes: Map<string, number>; // as-traded close in cents
  splits: Split[];
  dividends: Dividend[];
}

export function ordersEnabled(d: StockData, date: string): { ok: boolean; reason?: string } {
  if (!d.sessions) return { ok: false, reason: 'Market sessions not verified yet' };
  if (date < d.listedOn) return { ok: false, reason: `${d.ticker} not listed until ${d.listedOn}` };
  if (!d.sessions.has(date)) return { ok: false, reason: 'Market closed that day' };
  if (!d.closes.has(date)) return { ok: false, reason: 'No close for that session' };
  return { ok: true };
}

/** Whole shares affordable with cents at the as-traded close; never exceeds funds. */
export function sharesFor(cents: number, closeCents: number): number {
  if (closeCents <= 0) throw new Error('bad close');
  return Math.floor(cents / closeCents);
}

/** Apply splits between (after, upTo]; fractional results are paid out as cash-in-lieu at the split-day close. */
export function applySplits(
  pos: SharePosition, splits: Split[], after: string, upTo: string, closeOn: (d: string) => number,
): { pos: SharePosition; cashInLieuCents: number } {
  let { qty } = pos;
  let cil = 0;
  for (const s of splits) {
    if (s.date > after && s.date <= upTo) {
      const exact = (qty * s.ratio[0]) / s.ratio[1];
      const whole = Math.floor(exact);
      cil += Math.floor((exact - whole) * closeOn(s.date));
      qty = whole;
    }
  }
  return { pos: { qty, costCents: pos.costCents }, cashInLieuCents: cil };
}

export function dividendsDue(qty: number, divs: Dividend[], after: string, upTo: string): number {
  return divs.filter((d) => d.exDate > after && d.exDate <= upTo).reduce((n, d) => n + qty * d.centsPerShare, 0);
}
