/**
 * Story time is local America/New_York wall-clock time written as
 * "YYYY-MM-DDTHH:mm". Market availability is decided in UTC.
 */

export const STORY_TZ = 'America/New_York';

const partsFmt = new Map<string, Intl.DateTimeFormat>();
function fmtFor(tz: string): Intl.DateTimeFormat {
  let f = partsFmt.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    partsFmt.set(tz, f);
  }
  return f;
}

/** Offset (ms) of tz at the given UTC instant: local = utc + offset. */
export function tzOffsetMs(utcMs: number, tz = STORY_TZ): number {
  const p: Record<string, number> = {};
  for (const { type, value } of fmtFor(tz).formatToParts(new Date(utcMs))) {
    if (type !== 'literal') p[type] = Number(value);
  }
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

export function parseLocal(local: string): { y: number; mo: number; d: number; h: number; mi: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) throw new Error(`Bad story time "${local}"`);
  return { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5] };
}

/** Story-local wall time → UTC epoch ms. */
export function storyToUtcMs(local: string, tz = STORY_TZ): number {
  const { y, mo, d, h, mi } = parseLocal(local);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let utc = guess - tzOffsetMs(guess, tz);
  const off2 = tzOffsetMs(utc, tz);
  utc = guess - off2;
  return utc;
}

export function addMinutes(local: string, minutes: number): string {
  const { y, mo, d, h, mi } = parseLocal(local);
  const t = new Date(Date.UTC(y, mo - 1, d, h, mi + minutes));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function dow(y: number, mo: number, d: number): number {
  return new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
}

export function fmtStoryDate(local: string, long = false): string {
  const { y, mo, d } = parseLocal(local);
  const w = dow(y, mo, d);
  return long ? `${DOW_LONG[w]}, ${MON_LONG[mo - 1]} ${d}, ${y}` : `${DOW[w]} ${MON[mo - 1]} ${d}, ${y}`;
}

export function fmtStoryClock(local: string): string {
  const { h, mi } = parseLocal(local);
  const ampm = h < 12 ? 'a.m.' : 'p.m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(mi).padStart(2, '0')} ${ampm}`;
}

export function fmtUtcDate(dateUtc: string): string {
  const [y, mo, d] = dateUtc.split('-').map(Number);
  return `${DOW[dow(y, mo, d)]} ${MON[mo - 1]} ${d}`;
}

/** Age of Miles (born 2002-01-02) at a story date. */
export function milesAge(local: string): number {
  const { y, mo, d } = parseLocal(local);
  let age = y - 2002;
  if (mo < 1 || (mo === 1 && d < 2)) age -= 1;
  return age;
}
