/**
 * The shape of a full run: 100 chapters × 10 resolved decisions = 1,000.
 * Decisions 0001–0040 (chapters 1–4) cover December 2010; each year
 * 2011–2026 has 60 decisions (six chapters). Every slot has a pacing kind
 * so the run can be budgeted before it is written.
 */
import type { DecisionKind, SlotId } from './types';

export const BUDGET_SECONDS: Record<DecisionKind, number> = { quick: 15, story: 27, turning: 50 };
export const TRANSITION_SECONDS = 1.2;

export interface PlannedChapter {
  number: number;
  year: number;
  window: string;
  title: string;
  focus: string;
  slots: { id: SlotId; kind: DecisionKind }[];
}

const DEC_2010: { window: string; title: string; focus: string }[] = [
  { window: 'Fri Dec 3, 2010', title: 'Ten Dollars', focus: 'Waking up; who to tell; the first dollar.' },
  { window: 'Sat Dec 4 – Sun Dec 5, 2010', title: 'The Weekend Ledger', focus: 'Saturday shift or brace; the dip; Sunday call.' },
  { window: 'Mon Dec 6 – Mon Dec 13, 2010', title: 'Back to School', focus: 'Class, Tess’s recordings, the last forum post, the Geminids.' },
  { window: 'Tue Dec 14 – Fri Dec 31, 2010', title: 'Two Kids, They Said', focus: 'Christmas, family time, forecasts coming due.' },
];

const YEARS: Record<number, { title: string; focus: string }> = {
  2011: { title: 'Allowance and Altitude', focus: 'Chores ledger, first site for the bakery, the June bubble and crash.' },
  2012: { title: 'Fourth Grade Founders', focus: 'School projects, Tess’s sound map, built-in GPU mining odds.' },
  2013: { title: 'A Thousand Dollars', focus: 'The rally and the exchange failure news; hold, sell part or sell all.' },
  2014: { title: 'Quiet Years', focus: 'Health routines, reading, family trips against fees and shifts.' },
  2015: { title: 'Thirteen', focus: 'Middle school, Lena designs, Malik sells; a parent’s exam ultimatum.' },
  2016: { title: 'Cold Calls', focus: 'Rejections, negotiation, first paid maintenance retainer.' },
  2017: { title: 'Fifteen and Euphoric', focus: 'The great rally; USB backups; who holds the keys.' },
  2018: { title: 'Winter', focus: 'The long drawdown; partners refuse or leave; the school event.' },
  2019: { title: 'Senior Year', focus: 'College or business; Jun and the factory connection.' },
  2020: { title: 'Eighteen', focus: 'Self-opened account; the capped power-sponsored pilot in China.' },
  2021: { title: 'Wind-Down', focus: 'The owner’s orderly wind-down; catalog site or friendship.' },
  2022: { title: 'Interviews', focus: 'The Federal Irregularities Bureau — if anyone ever referred him.' },
  2023: { title: 'Records', focus: 'Custody, recoverable copies, strained or mended trust.' },
  2024: { title: 'Two Histories', focus: 'Adoption and Nia, or the original quiet house; telling a parent how it was.' },
  2025: { title: 'Both Adults', focus: 'Adult romance only if both want it; friendship and solo paths.' },
  2026: { title: 'The Far End of the Table', focus: 'November 30, 2026, in whatever life this save built.' },
};

/**
 * Pacing per chapter: 50 chapters carry one turning point (1 turning, 2 story,
 * 7 quick) and 50 carry none (3 story, 7 quick). Totals: 700 / 250 / 50.
 */
function kindsFor(chapter: number): DecisionKind[] {
  if (chapter === 1) {
    // Friday: 0001 turning; 0004 computer + 0008 market are story beats.
    return ['turning', 'quick', 'quick', 'story', 'quick', 'quick', 'quick', 'story', 'quick', 'quick'];
  }
  const hasTurning = chapter % 2 === 1;
  return hasTurning
    ? ['quick', 'quick', 'story', 'quick', 'quick', 'quick', 'story', 'quick', 'quick', 'turning']
    : ['quick', 'story', 'quick', 'quick', 'story', 'quick', 'quick', 'story', 'quick', 'quick'];
}

export function slotId(n: number): SlotId {
  return String(n).padStart(4, '0');
}

export function buildPlan(): PlannedChapter[] {
  const chapters: PlannedChapter[] = [];
  let n = 1;
  for (let c = 1; c <= 100; c++) {
    const kinds = kindsFor(c);
    const slots = kinds.map((kind) => ({ id: slotId(n++), kind }));
    if (c <= 4) {
      chapters.push({ number: c, year: 2010, ...DEC_2010[c - 1], slots });
    } else {
      const year = 2011 + Math.floor((c - 5) / 6);
      const part = ((c - 5) % 6) + 1;
      const y = YEARS[year];
      chapters.push({ number: c, year, window: `${year}, part ${part} of 6`, title: `${y.title} · ${part}`, focus: y.focus, slots });
    }
  }
  return chapters;
}

export function budget(plan: PlannedChapter[]) {
  const counts: Record<DecisionKind, number> = { quick: 0, story: 0, turning: 0 };
  for (const ch of plan) for (const s of ch.slots) counts[s.kind]++;
  const decisionSeconds = counts.quick * BUDGET_SECONDS.quick + counts.story * BUDGET_SECONDS.story + counts.turning * BUDGET_SECONDS.turning;
  const total = plan.reduce((n, ch) => n + ch.slots.length, 0);
  const transitionSeconds = total * TRANSITION_SECONDS;
  return { counts, total, decisionSeconds, transitionSeconds, hours: (decisionSeconds + transitionSeconds) / 3600 };
}
