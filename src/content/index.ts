import btcCsv from '../../data/BTC-daily.csv?raw';
import { indexContent, type Content } from '../engine/engine';
import { parseCsv } from '../engine/market';
import { CHAPTER_1 } from './chapter01';

export const CONTENT: Content = {
  chapters: [CHAPTER_1],
  series: parseCsv(btcCsv),
  start: '0001',
  startTime: '2010-12-03T08:31',
};

export const INDEX = indexContent(CONTENT);
