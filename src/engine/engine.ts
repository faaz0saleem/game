/**
 * The narrative engine: resolves the current scene from declarative content,
 * commits exactly one option per decision as a single transaction, and
 * advances the story. Pure functions over GameState; no DOM access.
 */
import { evaluate, earmarkedCents } from './conditions';
import { fmtCents, fmtSats, satsForCents, formatQuote } from './money';
import { latestAt, type Series } from './market';
import { fmtStoryDate } from './time';
import { PERSON_NAME } from './names';
import { renderLines } from './text';
import type {
  Chapter, Delta, Effect, GameState, JournalEntry, Option, Outcome, PersonId,
  ResolvedOption, ResolvedScene, ResultRecord, Slot, SlotId, StatPath, Txn, Variant,
} from './types';

export const SAVE_VERSION = 1;

export interface Content {
  chapters: Chapter[];
  series: Series;
  /** First slot of the story. */
  start: SlotId;
  /** Story time the prologue lands on. */
  startTime: string;
}

export interface ContentIndex {
  content: Content;
  slots: Map<SlotId, Slot>;
  chapterOf: Map<SlotId, Chapter>;
}

export function indexContent(content: Content): ContentIndex {
  const slots = new Map<SlotId, Slot>();
  const chapterOf = new Map<SlotId, Chapter>();
  for (const ch of content.chapters) {
    for (const s of ch.slots) {
      if (slots.has(s.id)) throw new Error(`Duplicate slot ${s.id}`);
      slots.set(s.id, s);
      chapterOf.set(s.id, ch);
    }
  }
  return { content, slots, chapterOf };
}

export const STAT_BOUNDS: Record<StatPath, [number, number]> = {
  'trust.mom': [0, 5], 'trust.dad': [0, 5],
  school: [0, 5], energy: [0, 100], health: [0, 100],
  'friend.tess': [0, 5], 'friend.vega': [0, 5],
  'skill.html': [0, 10], 'skill.repair': [0, 10], 'skill.drawing': [0, 10],
  'habit.walks': [0, 9999], 'habit.reading': [0, 9999],
  'bond.family': [0, 10], 'seed.adoption': [0, 10],
};

export const STAT_LABEL: Record<StatPath, string> = {
  'trust.mom': 'Mom’s trust', 'trust.dad': 'Dad’s trust',
  school: 'School', energy: 'Energy', health: 'Health',
  'friend.tess': 'Tess', 'friend.vega': 'Mrs. Vega',
  'skill.html': 'HTML', 'skill.repair': 'Repair', 'skill.drawing': 'Drawing',
  'habit.walks': 'Walks', 'habit.reading': 'Reading',
  'bond.family': 'Family bond', 'seed.adoption': 'Adoption talk',
};

export { PERSON_NAME };

export function newGame(content: Content, opts: { seed: number; saveName: string; now?: string }): GameState {
  return {
    version: SAVE_VERSION,
    saveName: opts.saveName,
    createdAt: opts.now ?? new Date().toISOString(),
    seed: opts.seed >>> 0,
    rngCursor: 0,
    slot: content.start,
    chapter: 1,
    time: '2010-12-03T08:00',
    phase: 'prologue',
    prologueStep: 0,
    money: {
      cashCents: 1000, bankCents: 0, bankLinkedBy: null, sats: 0,
      costBasisCents: 0, realizedProceedsCents: 0, paper: [], earmarks: [], shares: {},
    },
    wallet: { access: 'none', custodian: null, backups: [] },
    stats: {
      'trust.mom': 3, 'trust.dad': 3, school: 2, energy: 60, health: 55,
      'friend.tess': 2, 'friend.vega': 1,
      'skill.html': 2, 'skill.repair': 0, 'skill.drawing': 1,
      'habit.walks': 0, 'habit.reading': 0,
      'bond.family': 3, 'seed.adoption': 0,
    },
    knows: {},
    family: { members: ['mom', 'dad'] },
    publicKnown: [],
    forecasts: [],
    promises: [
      { id: 'homework', by: 'miles', to: 'mom', text: 'Stay home and do my homework', due: '2010-12-03T12:15', status: 'open', slot: '0000' },
      { id: 'mom-lunch', by: 'mom', to: 'miles', text: 'Check on Miles at lunch', due: '2010-12-03T12:15', status: 'open', slot: '0000' },
    ],
    callbacks: [],
    items: ['cash-10'],
    flags: {},
    choices: {},
    ledger: [{
      n: 1, slot: '0000', time: '2010-12-03T08:20', kind: 'cash', cents: 1000,
      to: 'cash', memo: 'Opening cash: a $5 bill and five $1 bills',
    }],
    journal: [],
    history: {
      original: [
        '2026-11-30: Miles, 24, misses a call from Dad. The voicemail lasts twelve seconds.',
        'Original 2026: no sibling. Dayton apartment, poor health, rent due.',
      ],
      current: ['2010-12-03 08:00: Miles wakes in his childhood bedroom with his 2026 memories.'],
    },
    lastResult: null,
    checkpoints: {},
    commits: 0,
  };
}

// ---------------------------------------------------------------------------
// Scene resolution
// ---------------------------------------------------------------------------

export function pickVariant(slot: Slot, s: GameState): Variant {
  const sorted = [...slot.variants].sort((a, b) => b.priority - a.priority);
  for (const v of sorted) if (evaluate(v.when, s)) return v;
  throw new Error(`Slot ${slot.id}: no variant matched and no fallback`);
}

/** Trustworthy tags derived from effects that every outcome shares. */
export function deriveTags(opt: Option | Omit<Option, 'substitute'>): string[] {
  const tags: string[] = [];
  const sums = opt.outcomes.map((o) => summarize(o.effects));
  const same = (k: keyof ReturnType<typeof summarize>) => sums.every((x) => x[k] === sums[0][k]);
  if (same('cash') && sums[0].cash) tags.push(`${fmtCents(sums[0].cash, { sign: true })} cash`);
  if (same('bank') && sums[0].bank) tags.push(`${fmtCents(sums[0].bank, { sign: true })} household`);
  if (same('energy') && sums[0].energy) tags.push(`Energy ${sums[0].energy > 0 ? '+' : '−'}${Math.abs(sums[0].energy)}`);
  return tags;
}

function summarize(effects: Effect[]) {
  let cash = 0, bank = 0, energy = 0;
  for (const e of effects) {
    if (e.t === 'cash') cash += e.cents;
    if (e.t === 'transfer') {
      if (e.from === 'cash') cash -= e.cents;
      if (e.to === 'cash') cash += e.cents;
      if (e.from === 'bank') bank -= e.cents;
      if (e.to === 'bank') bank += e.cents;
    }
    if (e.t === 'buyBtc') bank -= e.cents;
    if (e.t === 'stat' && e.path === 'energy') energy += e.delta;
  }
  return { cash, bank, energy };
}

export function resolveScene(s: GameState, idx: ContentIndex): ResolvedScene {
  const slot = idx.slots.get(s.slot);
  if (!slot) throw new Error(`Slot ${s.slot} is not playable yet`);
  const variant = pickVariant(slot, s);
  const options: ResolvedOption[] = variant.options.map((o) => {
    if (evaluate(o.requires, s)) {
      return { id: o.id, label: o.label, hunch: o.hunch, tags: [...(o.tags ?? []), ...deriveTags(o)], enabled: true, source: o };
    }
    if (!o.substitute) throw new Error(`Slot ${slot.id}/${variant.id}/${o.id} unavailable and has no substitute`);
    const sub = o.substitute;
    if (!evaluate(sub.requires, s)) throw new Error(`Substitute ${sub.id} is also unavailable`);
    return { id: sub.id, label: sub.label, hunch: sub.hunch, tags: [...(sub.tags ?? []), ...deriveTags(sub)], enabled: true, substituteFor: o.id, source: sub };
  });
  return { slot, variant, options };
}

export function isPlayable(slotId: SlotId, idx: ContentIndex): boolean {
  return idx.slots.has(slotId);
}

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

class EffectError extends Error {}

interface ApplyCtx {
  slot: Slot;
  variant: Variant;
  outcome: Outcome;
  series: Series;
  txns: Txn[];
  notes: string[];
}

function clampStat(path: StatPath, v: number): number {
  const [lo, hi] = STAT_BOUNDS[path];
  return Math.max(lo, Math.min(hi, v));
}

function present(ctx: ApplyCtx): PersonId[] {
  const cast = [...ctx.variant.art.cast, ...(ctx.outcome.art?.cast ?? [])];
  const ids = new Set<PersonId>();
  for (const c of cast) if (c.who !== 'miles') ids.add(c.who);
  return [...ids];
}

function pushTxn(s: GameState, ctx: ApplyCtx, t: Omit<Txn, 'n' | 'slot' | 'time'>) {
  const txn: Txn = { n: s.ledger.length + 1, slot: ctx.slot.id, time: s.time, ...t };
  s.ledger.push(txn);
  ctx.txns.push(txn);
}

function applyEffect(s: GameState, e: Effect, ctx: ApplyCtx): void {
  const m = s.money;
  switch (e.t) {
    case 'cash': {
      if (m.cashCents + e.cents < 0) throw new EffectError('Not enough cash');
      m.cashCents += e.cents;
      if (e.cents < 0 && m.cashCents < earmarkedCents(s)) {
        // Spending below earmarks shrinks the newest earmarks first.
        let excess = earmarkedCents(s) - m.cashCents;
        for (let i = m.earmarks.length - 1; i >= 0 && excess > 0; i--) {
          const take = Math.min(excess, m.earmarks[i].cents);
          m.earmarks[i].cents -= take;
          excess -= take;
        }
        m.earmarks = m.earmarks.filter((x) => x.cents > 0);
      }
      pushTxn(s, ctx, { kind: 'cash', cents: e.cents, memo: e.memo, from: e.cents < 0 ? 'cash' : e.counterparty, to: e.cents > 0 ? 'cash' : e.counterparty });
      break;
    }
    case 'linkBank': {
      m.bankLinkedBy = e.by;
      ctx.notes.push(`Household balance linked — supervised by ${PERSON_NAME[e.by]}.`);
      break;
    }
    case 'transfer': {
      if (e.cents <= 0) throw new EffectError('Transfer must be positive');
      if (e.from === e.to) throw new EffectError('Transfer to same account');
      if (!m.bankLinkedBy) throw new EffectError('No linked bank balance');
      if (e.from === 'cash') {
        if (m.cashCents < e.cents) throw new EffectError('Not enough cash');
        m.cashCents -= e.cents; m.bankCents += e.cents;
      } else {
        if (m.bankCents < e.cents) throw new EffectError('Not enough in the household balance');
        m.bankCents -= e.cents; m.cashCents += e.cents;
      }
      pushTxn(s, ctx, { kind: 'transfer', cents: e.cents, from: e.from, to: e.to, memo: e.memo, supervisor: e.supervisor });
      break;
    }
    case 'buyBtc': {
      if (!m.bankLinkedBy) throw new EffectError('A purchase requires a linked bank balance');
      if (e.cents <= 0) throw new EffectError('Purchase must be positive');
      if (m.bankCents < e.cents) throw new EffectError('Not enough in the household balance');
      const q = latestAt(ctx.series, s.time);
      if (!q) throw new EffectError('No published close yet');
      const sats = satsForCents(e.cents, q.close);
      m.bankCents -= e.cents;
      m.sats += sats;
      m.costBasisCents += e.cents;
      pushTxn(s, ctx, { kind: 'buy', cents: -e.cents, sats, price: q.text, priceDate: q.date, from: 'bank', to: 'btc', memo: `${e.memo} (${e.venue})`, supervisor: m.bankLinkedBy });
      if (s.wallet.access === 'none') {
        s.wallet.access = 'supervised';
        s.wallet.custodian = m.bankLinkedBy;
      }
      ctx.notes.push(`Bought ${fmtSats(sats)} sats at ${formatQuote(q.close)} (close of ${q.date} UTC).`);
      break;
    }
    case 'paperBtc': {
      const q = latestAt(ctx.series, s.time);
      if (!q) throw new EffectError('No published close yet');
      const sats = satsForCents(e.cents, q.close);
      m.paper.push({ sats, costCents: e.cents, price: q.text, priceDate: q.date, memo: e.memo });
      pushTxn(s, ctx, { kind: 'paper', cents: 0, sats, price: q.text, priceDate: q.date, memo: `${e.memo} — paper only, no money moved` });
      ctx.notes.push(`Paper position: ${fmtSats(sats)} sats tracked at ${formatQuote(q.close)}. It cannot be sold for cash.`);
      break;
    }
    case 'earmark': {
      if (m.cashCents - earmarkedCents(s) < e.cents) throw new EffectError('Not enough unearmarked cash');
      m.earmarks.push({ label: e.label, cents: e.cents });
      pushTxn(s, ctx, { kind: 'earmark', cents: 0, memo: `${fmtCents(e.cents)} earmarked: ${e.label} (still cash in hand)` });
      break;
    }
    case 'stat': {
      s.stats[e.path] = clampStat(e.path, (s.stats[e.path] ?? 0) + e.delta);
      break;
    }
    case 'flag':
      s.flags[e.key] = e.value;
      break;
    case 'item':
      if (e.add && !s.items.includes(e.add)) s.items.push(e.add);
      if (e.remove) s.items = s.items.filter((i) => i !== e.remove);
      break;
    case 'tell': {
      if (!s.knows[e.who]) {
        s.knows[e.who] = true;
        ctx.notes.push(`${PERSON_NAME[e.who]} now knows the secret. Nobody else does.`);
        s.history.current.push(`${s.time}: Miles tells ${PERSON_NAME[e.who]} about 2026.`);
      }
      break;
    }
    case 'forecast': {
      const witnesses = e.witnesses === 'present' ? present(ctx) : e.witnesses;
      const existing = s.forecasts.find((f) => f.id === e.id);
      if (existing) {
        if (e.outcome) existing.outcome = e.outcome;
        for (const w of witnesses) if (!existing.witnesses.includes(w)) existing.witnesses.push(w);
      } else {
        s.forecasts.push({
          id: e.id, claim: e.claim, madeAt: s.time, slot: ctx.slot.id, witnesses, public: false,
          resolvesAt: e.resolvesAt, recordedOn: e.recordedOn, outcome: e.outcome ?? 'pending',
        });
      }
      const who = witnesses.length ? witnesses.map((w) => PERSON_NAME[w]).join(', ') : 'nobody but Miles';
      ctx.notes.push(`Forecast on record: “${e.claim}” — witnessed by ${who}. Not public.`);
      break;
    }
    case 'promise': {
      if (!s.promises.some((p) => p.id === e.id)) {
        s.promises.push({ id: e.id, by: e.by, to: e.to, text: e.text, due: e.due, status: 'open', slot: ctx.slot.id });
        ctx.notes.push(`Promise: ${PERSON_NAME[e.by]} → ${PERSON_NAME[e.to]}: ${e.text}${e.due ? ` (due ${fmtStoryDate(e.due)})` : ''}.`);
      }
      break;
    }
    case 'promiseStatus': {
      const p = s.promises.find((x) => x.id === e.id);
      if (p && p.status === 'open') {
        p.status = e.status;
        ctx.notes.push(`Promise ${e.status}: ${p.text}.`);
      }
      break;
    }
    case 'callback': {
      if (!s.callbacks.some((c) => c.id === e.id)) {
        s.callbacks.push({ id: e.id, createdAt: ctx.slot.id, due: e.due, dueTime: e.dueTime, note: e.note, data: e.data });
        ctx.notes.push(`Callback set for decision ${e.due}${e.dueTime ? ` (${fmtStoryDate(e.dueTime)})` : ''}: ${e.note}`);
      }
      break;
    }
    case 'knowPublic':
      if (!s.publicKnown.includes(e.id)) s.publicKnown.push(e.id);
      break;
    case 'wallet':
      s.wallet.access = e.access;
      s.wallet.custodian = e.custodian ?? s.wallet.custodian;
      ctx.notes.push(e.note);
      break;
    case 'history':
      s.history.current.push(`${s.time}: ${e.text}`);
      break;
    default: {
      const never: never = e;
      throw new Error(`Unknown effect ${JSON.stringify(never)}`);
    }
  }
}

const TRACKED: { key: string; label: string; unit: Delta['unit']; get: (s: GameState) => number }[] = [
  { key: 'cash', label: 'Pocket cash', unit: 'cents', get: (s) => s.money.cashCents },
  { key: 'bank', label: 'Household balance', unit: 'cents', get: (s) => s.money.bankCents },
  { key: 'sats', label: 'BTC (sats)', unit: 'sats', get: (s) => s.money.sats },
  { key: 'paper', label: 'Paper BTC (sats)', unit: 'sats', get: (s) => s.money.paper.reduce((n, p) => n + p.sats, 0) },
  { key: 'earmarked', label: 'Earmarked cash', unit: 'cents', get: (s) => earmarkedCents(s) },
  ...(Object.keys(STAT_LABEL) as StatPath[]).map((p) => ({
    key: p, label: STAT_LABEL[p],
    unit: (STAT_BOUNDS[p][1] === 5 ? 'of5' : STAT_BOUNDS[p][1] === 100 ? 'of100' : 'count') as Delta['unit'],
    get: (s: GameState) => s.stats[p] ?? 0,
  })),
];

export function computeDeltas(before: GameState, after: GameState): Delta[] {
  const out: Delta[] = [];
  for (const t of TRACKED) {
    const b = t.get(before), a = t.get(after);
    if (a !== b) out.push({ key: t.key, label: t.label, before: b, after: a, unit: t.unit });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Commit / advance
// ---------------------------------------------------------------------------

export type CommitResult =
  | { ok: true; state: GameState; result: ResultRecord }
  | { ok: false; reason: string };

export function selectOutcome(opt: Option | Omit<Option, 'substitute'>, s: GameState): { outcome: Outcome; index: number } {
  const index = opt.outcomes.findIndex((o) => evaluate(o.when, s));
  if (index < 0) throw new Error(`Option ${opt.id}: no outcome matched`);
  return { outcome: opt.outcomes[index], index };
}

/**
 * Commit one option for one decision. Rejects anything but the first commit
 * for the current slot, so double taps, replays and stale tabs cannot debit twice.
 */
export function commitChoice(
  s: GameState, idx: ContentIndex, slotId: SlotId, optionId: string, meta: { decisionMs?: number } = {},
): CommitResult {
  if (s.phase !== 'scene') return { ok: false, reason: `not choosing (phase ${s.phase})` };
  if (s.slot !== slotId) return { ok: false, reason: `stale decision ${slotId}; current is ${s.slot}` };
  if (s.choices[slotId]) return { ok: false, reason: `decision ${slotId} already committed` };
  const scene = resolveScene(s, idx);
  const opt = scene.options.find((o) => o.id === optionId);
  if (!opt) return { ok: false, reason: `option ${optionId} is not offered here` };
  const { outcome, index } = selectOutcome(opt.source, s); // evaluated against PRE-choice state
  const next: GameState = structuredClone(s);
  const ctx: ApplyCtx = { slot: scene.slot, variant: scene.variant, outcome, series: idx.content.series, txns: [], notes: [] };
  try {
    for (const e of outcome.effects) applyEffect(next, e, ctx);
  } catch (err) {
    if (err instanceof EffectError) return { ok: false, reason: err.message };
    throw err;
  }
  const result: ResultRecord = {
    slot: slotId,
    variant: scene.variant.id,
    option: opt.id,
    optionLabel: opt.label,
    hunch: opt.hunch,
    hunchHeld: outcome.hunch.held,
    hunchWhy: outcome.hunch.why,
    outcomeIndex: index,
    lines: renderLines(outcome.lines, s, next),
    art: outcome.art,
    exhibit: outcome.exhibit,
    deltas: computeDeltas(s, next),
    txns: ctx.txns,
    notes: ctx.notes,
    decisionMs: meta.decisionMs,
    kind: scene.slot.kind,
  };
  const entry: JournalEntry = {
    slot: slotId,
    time: s.time,
    title: scene.slot.title,
    variant: scene.variant.id,
    option: opt.id,
    optionLabel: opt.label,
    summary: result.lines.find((l) => l.speaker === 'narrator')?.text ?? result.lines[0]?.text ?? '',
    decisionMs: meta.decisionMs,
  };
  next.choices[slotId] = { variant: scene.variant.id, option: opt.id, outcome: index };
  next.journal.push(entry);
  next.lastResult = result;
  next.phase = 'result';
  next.commits += 1;
  return { ok: true, state: next, result };
}

/** Move from prologue/result/summary/checkpoint to the next phase. Idempotent per phase. */
export function advance(s: GameState, idx: ContentIndex): GameState {
  const next: GameState = structuredClone(s);
  if (s.phase === 'prologue') {
    const first = idx.slots.get(idx.content.start)!;
    next.phase = 'scene';
    next.slot = first.id;
    next.time = first.time;
    return next;
  }
  if (s.phase === 'result') {
    const slot = idx.slots.get(s.slot)!;
    const chapter = idx.chapterOf.get(s.slot)!;
    const isLast = chapter.slots[chapter.slots.length - 1].id === slot.id;
    if (isLast) {
      next.checkpoints[chapter.checkpoint] = { slot: slot.next, at: s.time };
      next.phase = 'summary';
      next.slot = slot.next;
      next.chapter = chapter.number + 1;
      return next;
    }
    const n = idx.slots.get(slot.next)!;
    next.phase = 'scene';
    next.slot = n.id;
    next.time = n.time;
    next.lastResult = null;
    return next;
  }
  if (s.phase === 'summary') {
    next.phase = 'checkpoint';
    return next;
  }
  if (s.phase === 'checkpoint') {
    const n = idx.slots.get(s.slot);
    if (!n) return next; // next chapter not yet playable: stay at checkpoint
    next.phase = 'scene';
    next.time = n.time;
    next.lastResult = null;
    return next;
  }
  return next;
}

export function decisionNumber(slot: SlotId): number {
  return Number(slot);
}
