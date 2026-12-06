/**
 * Public world timeline. A character who reads the news learns only what was
 * public at that moment. Miles's private forecasts are never in this list.
 */
import { storyToUtcMs } from './time';

export interface WorldEvent {
  id: string;
  /** When it became public, story-local time. */
  at: string;
  title: string;
  detail: string;
  source: string;
}

export const WORLD: WorldEvent[] = [
  {
    id: 'pizza-thread',
    at: '2010-05-22T12:00',
    title: 'The pizza thread',
    detail: 'A forum member reports trading 10,000 BTC for two pizzas. By December it is an old thread.',
    source: 'BitcoinTalk thread, May 22, 2010',
  },
  {
    id: 'tesla-ipo',
    at: '2010-06-29T09:30',
    title: 'Tesla goes public',
    detail: 'The electric-roadster company lists its shares. Newspapers cover the IPO.',
    source: 'Public listing, June 29, 2010',
  },
  {
    id: 'satoshi-last-post',
    at: '2010-12-12T18:00',
    title: 'Satoshi’s last known forum post',
    detail: 'The last known BitcoinTalk post by Satoshi Nakamoto. Private email continues into 2011.',
    source: 'BitcoinTalk, December 12, 2010',
  },
  {
    id: 'geminids-2010',
    at: '2010-12-13T21:00',
    title: 'Geminid meteor shower peak',
    detail: 'The Geminids peak overnight December 13–14.',
    source: 'Annual meteor shower calendar',
  },
];

export function publicAt(storyLocal: string): WorldEvent[] {
  const now = storyToUtcMs(storyLocal);
  return WORLD.filter((e) => storyToUtcMs(e.at) <= now);
}
