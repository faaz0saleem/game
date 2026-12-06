import { describe, expect, it } from 'vitest';
import { availableAt, latestAt, publishedAtMs } from '../src/engine/market';
import { storyToUtcMs } from '../src/engine/time';
import { CONTENT } from './helpers';

const series = CONTENT.series;

describe('market visibility', () => {
  it('loads the five seeded December 2010 closes', () => {
    expect(series.closes.map((c) => c.date)).toEqual(['2010-12-02', '2010-12-03', '2010-12-04', '2010-12-05', '2010-12-06']);
  });
  it('publishes a close only after its UTC day ends', () => {
    expect(publishedAtMs('2010-12-03')).toBe(Date.UTC(2010, 11, 4));
  });
  it('shows yesterday’s close ($0.2550) on Friday morning, nothing later', () => {
    const am = availableAt(series, '2010-12-03T08:31');
    expect(am.map((c) => c.date)).toEqual(['2010-12-02']);
    expect(latestAt(series, '2010-12-03T08:31')?.text).toBe('0.2550');
  });
  it('posts the Dec 3 close ($0.2510) at 7:00 p.m. Eastern, not before', () => {
    expect(storyToUtcMs('2010-12-03T19:00')).toBe(Date.UTC(2010, 11, 4));
    expect(latestAt(series, '2010-12-03T18:59')?.date).toBe('2010-12-02');
    expect(latestAt(series, '2010-12-03T19:05')?.text).toBe('0.2510');
  });
  it('never leaks Dec 4+ prices anywhere on Friday', () => {
    for (const t of ['2010-12-03T00:00', '2010-12-03T12:12', '2010-12-03T20:55', '2010-12-03T23:59']) {
      expect(availableAt(series, t).every((c) => c.date <= '2010-12-03')).toBe(true);
    }
  });
});
