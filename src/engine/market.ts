/**
 * Dated BTC closes. A close for UTC day D becomes available at D+1 00:00Z.
 * Every chart, tooltip, quote and order preview must go through `availableAt`.
 */
import { parseDecimal, type Decimal } from './money';
import { storyToUtcMs } from './time';

export interface Close {
  date: string; // YYYY-MM-DD (UTC day)
  close: Decimal;
  text: string; // exact decimal text as in the file
}

export interface Series {
  closes: Close[];
}

export function parseCsv(csv: string): Series {
  const lines = csv.trim().split(/\r?\n/);
  const header = lines.shift()!.split(',').map((h) => h.trim().toLowerCase());
  const di = header.findIndex((h) => h.startsWith('date'));
  const ci = header.findIndex((h) => h.includes('close'));
  if (di < 0 || ci < 0) throw new Error('BTC csv needs date and close columns');
  const closes: Close[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split(',');
    const date = cols[di].trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Bad date "${date}"`);
    const text = cols[ci].trim();
    closes.push({ date, close: parseDecimal(text), text });
  }
  closes.sort((a, b) => (a.date < b.date ? -1 : 1));
  for (let i = 1; i < closes.length; i++) {
    if (closes[i].date === closes[i - 1].date) throw new Error(`Duplicate close ${closes[i].date}`);
  }
  return { closes };
}

/** UTC epoch ms at which the close for `dateUtc` is published. */
export function publishedAtMs(dateUtc: string): number {
  const [y, m, d] = dateUtc.split('-').map(Number);
  return Date.UTC(y, m - 1, d + 1, 0, 0, 0);
}

/** All closes visible at the given story time. */
export function availableAt(series: Series, storyLocal: string): Close[] {
  const now = storyToUtcMs(storyLocal);
  return series.closes.filter((c) => publishedAtMs(c.date) <= now);
}

export function latestAt(series: Series, storyLocal: string): Close | null {
  const a = availableAt(series, storyLocal);
  return a.length ? a[a.length - 1] : null;
}
