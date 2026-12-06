/**
 * Core narrative + economy types. Nothing in src/engine imports from src/ui.
 * Content is declarative data; the engine evaluates it against a GameState.
 */

export type PersonId = 'miles' | 'mom' | 'dad' | 'tess' | 'vega' | 'lena' | 'malik' | 'jun' | 'nia';
export type RoomId = 'apartment' | 'bedroom' | 'kitchen' | 'porch' | 'street' | 'backstep';
export type LightId = 'night2026' | 'morning' | 'noon' | 'afternoon' | 'dusk' | 'evening' | 'night';
export type DecisionKind = 'quick' | 'story' | 'turning';
export type Phase = 'prologue' | 'scene' | 'result' | 'summary' | 'checkpoint';

/** Stable id of a decision: zero-padded four digits, "0001" … "1000". */
export type SlotId = string;

// ---------------------------------------------------------------------------
// Conditions (declarative, evaluated against the PRE-choice state)
// ---------------------------------------------------------------------------

export type Cmp = { gte?: number; lte?: number; eq?: number; gt?: number; lt?: number };

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { flag: string; eq?: string | number | boolean }
  | ({ stat: StatPath } & Cmp)
  | { knows: PersonId }
  | { item: string }
  | { chose: SlotId; option?: string; variant?: string }
  | ({ money: 'cash' | 'bank' | 'sats' | 'unearmarkedCash' } & Cmp)
  | { promise: string; status?: PromiseStatus };

export type StatPath =
  | 'trust.mom' | 'trust.dad'
  | 'school' | 'energy' | 'health'
  | 'friend.tess' | 'friend.vega'
  | 'skill.html' | 'skill.repair' | 'skill.drawing'
  | 'habit.walks' | 'habit.reading'
  | 'bond.family' | 'seed.adoption';

// ---------------------------------------------------------------------------
// Effects (transactional — all validated before any is applied)
// ---------------------------------------------------------------------------

export type Effect =
  | { t: 'cash'; cents: number; memo: string; counterparty?: string }
  | { t: 'transfer'; from: 'cash' | 'bank'; to: 'cash' | 'bank'; cents: number; memo: string; supervisor?: PersonId }
  | { t: 'linkBank'; by: PersonId }
  | { t: 'buyBtc'; from: 'bank'; cents: number; venue: string; memo: string }
  | { t: 'paperBtc'; cents: number; memo: string }
  | { t: 'earmark'; cents: number; label: string }
  | { t: 'stat'; path: StatPath; delta: number }
  | { t: 'flag'; key: string; value: string | number | boolean }
  | { t: 'item'; add?: string; remove?: string }
  | { t: 'tell'; who: PersonId }
  | { t: 'forecast'; id: string; claim: string; witnesses: PersonId[] | 'present'; resolvesAt?: string; recordedOn?: string; outcome?: ForecastOutcome }
  | { t: 'promise'; id: string; by: PersonId; to: PersonId; text: string; due?: string }
  | { t: 'promiseStatus'; id: string; status: PromiseStatus }
  | { t: 'callback'; id: string; due: SlotId; dueTime?: string; note: string; data?: Record<string, string | number | boolean> }
  | { t: 'knowPublic'; id: string }
  | { t: 'wallet'; access: WalletAccess; custodian?: PersonId; note: string }
  | { t: 'history'; text: string };

export type ForecastOutcome = 'pending' | 'correct' | 'wrong' | 'averted';
export type PromiseStatus = 'open' | 'kept' | 'broken' | 'forgiven';
export type WalletAccess = 'none' | 'supervised' | 'self';

// ---------------------------------------------------------------------------
// Content nodes
// ---------------------------------------------------------------------------

export type Expression = 'neutral' | 'smile' | 'laugh' | 'worried' | 'scared' | 'surprised' | 'sad' | 'thinking' | 'soft' | 'stern';
export type Pose = 'idle' | 'recoil' | 'lean' | 'fold' | 'relax' | 'phone' | 'point' | 'lift' | 'sit' | 'hold' | 'wave' | 'write' | 'type';

export interface CastCue {
  who: PersonId;
  /** Named mark in the room (each room defines its marks). */
  at: string;
  expr?: Expression;
  pose?: Pose;
  facing?: 'left' | 'right';
  /** Render the 24-year-old body (prologue). */
  adult?: boolean;
  /** Only on stage when this holds. */
  when?: Condition;
}

export interface ArtCue {
  room: RoomId;
  light: LightId;
  shot: 'wide' | 'reaction' | 'detail';
  /** Camera target: a cast member id, or a room hotspot (e.g. "monitor", "mirror", "star"). */
  focus?: string;
  cast: CastCue[];
  props?: string[];
  /** One-shot effect: knock, ring, starPop, starGlow, print. */
  fx?: string;
}

export interface Line {
  speaker?: PersonId | 'narrator' | 'caption';
  text: string;
  /** Stable voice-line id; the text is then the clip's subtitle, verbatim. */
  voice?: string;
  /** Inner voice: shown as a thought, spoken with the character's mouth still. */
  thought?: boolean;
  /** Shown only when this holds against the pre-choice state. */
  when?: Condition;
  art?: Partial<ArtCue>;
}

export interface Outcome {
  /** Condition against the PRE-choice state. First matching outcome wins; last must be unconditional. */
  when?: Condition;
  lines: Line[];
  effects: Effect[];
  /** Did the option's hunch turn out right (null: not settled yet)? Plus the discoverable reason. */
  hunch: { held: boolean | null; why: string };
  art?: Partial<ArtCue>;
  /** Optional receipt / artifact the result shows (computer output, printed page …). */
  exhibit?: string;
}

export interface Option {
  id: string;
  label: string;
  /** Four or five words. May be wrong. */
  hunch: string;
  /** Trustworthy mechanical tags: prices, consent, costs. */
  tags?: string[];
  requires?: Condition;
  /** Authored replacement shown when `requires` fails. Must itself be enabled. */
  substitute?: Omit<Option, 'substitute'>;
  outcomes: Outcome[];
}

export interface ComputerSpec {
  /** Which screen app to render, e.g. "pc-friday-afternoon", "pc-club-evening". */
  screen: string;
  /** Maps tabs on screen to option ids (tab browsing never commits). */
  tabs: { id: string; label: string; option?: string }[];
}

export interface Variant {
  id: string;
  /** Higher wins when several match. The fallback has no `when` and the lowest priority. */
  priority: number;
  when?: Condition;
  speaker: PersonId | 'narrator';
  location: RoomId;
  art: ArtCue;
  lines: Line[];
  prompt: string;
  options: [Option, Option, Option];
  computer?: ComputerSpec;
}

export interface Slot {
  id: SlotId;
  chapter: number;
  kind: DecisionKind;
  /** Story time, America/New_York, "YYYY-MM-DDTHH:mm". */
  time: string;
  title: string;
  variants: Variant[];
  next: SlotId;
}

export interface Chapter {
  number: number;
  title: string;
  slots: Slot[];
  /** Checkpoint id written when the last slot resolves. */
  checkpoint: string;
}

// ---------------------------------------------------------------------------
// Game state (everything that persists)
// ---------------------------------------------------------------------------

export interface Txn {
  n: number;
  slot: SlotId;
  time: string;
  kind: 'cash' | 'transfer' | 'buy' | 'paper' | 'earmark';
  cents: number;
  sats?: number;
  price?: string;
  priceDate?: string;
  from?: string;
  to?: string;
  memo: string;
  supervisor?: PersonId;
}

export interface Forecast {
  id: string;
  claim: string;
  madeAt: string;
  slot: SlotId;
  witnesses: PersonId[];
  public: boolean;
  resolvesAt?: string;
  recordedOn?: string;
  outcome: ForecastOutcome;
}

export interface PromiseRec {
  id: string;
  by: PersonId;
  to: PersonId;
  text: string;
  due?: string;
  status: PromiseStatus;
  slot: SlotId;
}

export interface CallbackRec {
  id: string;
  createdAt: SlotId;
  due: SlotId;
  dueTime?: string;
  note: string;
  data?: Record<string, string | number | boolean>;
}

export interface PaperPosition {
  sats: number;
  costCents: number;
  price: string;
  priceDate: string;
  memo: string;
}

export interface Money {
  cashCents: number;
  bankCents: number;
  bankLinkedBy: PersonId | null;
  sats: number;
  /** Cost basis of real sats held, cents. */
  costBasisCents: number;
  /** Cash actually received from sales, cents. */
  realizedProceedsCents: number;
  paper: PaperPosition[];
  earmarks: { label: string; cents: number }[];
  shares: Record<string, { qty: number; costCents: number }>;
}

export interface ResultRecord {
  slot: SlotId;
  variant: string;
  option: string;
  optionLabel: string;
  hunch: string;
  hunchHeld: boolean | null;
  hunchWhy: string;
  outcomeIndex: number;
  lines: Line[];
  art?: Partial<ArtCue>;
  exhibit?: string;
  deltas: Delta[];
  txns: Txn[];
  notes: string[];
  decisionMs?: number;
  kind: DecisionKind;
}

export interface Delta {
  key: string;
  label: string;
  before: number;
  after: number;
  unit: 'cents' | 'sats' | 'of5' | 'of100' | 'count';
}

export interface JournalEntry {
  slot: SlotId;
  time: string;
  title: string;
  variant: string;
  option: string;
  optionLabel: string;
  summary: string;
  decisionMs?: number;
}

export interface GameState {
  version: number;
  saveName: string;
  createdAt: string;
  seed: number;
  rngCursor: number;
  slot: SlotId;
  chapter: number;
  time: string;
  phase: Phase;
  prologueStep: number;
  money: Money;
  wallet: { access: WalletAccess; custodian: PersonId | null; backups: string[] };
  stats: Record<StatPath, number>;
  knows: Partial<Record<PersonId, boolean>>;
  family: { members: PersonId[] };
  publicKnown: string[];
  forecasts: Forecast[];
  promises: PromiseRec[];
  callbacks: CallbackRec[];
  items: string[];
  flags: Record<string, string | number | boolean>;
  choices: Record<SlotId, { variant: string; option: string; outcome: number }>;
  ledger: Txn[];
  journal: JournalEntry[];
  history: { original: string[]; current: string[] };
  lastResult: ResultRecord | null;
  checkpoints: Record<string, { slot: SlotId; at: string }>;
  /** Monotonic counter: every committed choice increments it exactly once. */
  commits: number;
}

export interface ResolvedOption {
  id: string;
  label: string;
  hunch: string;
  tags: string[];
  enabled: true;
  substituteFor?: string;
  source: Option | Omit<Option, 'substitute'>;
}

export interface ResolvedScene {
  slot: Slot;
  variant: Variant;
  options: ResolvedOption[];
}
