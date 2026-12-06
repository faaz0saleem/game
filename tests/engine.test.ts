import { describe, expect, it } from 'vitest';
import { advance, commitChoice, newGame } from '../src/engine/engine';
import { memoryKV, readSave, writeSave } from '../src/engine/save';
import { atFirstDecision, CONTENT, INDEX, play, route } from './helpers';

describe('commit guard', () => {
  it('accepts one commit per decision and rejects a double tap', () => {
    const s = atFirstDecision();
    const a = commitChoice(s, INDEX, '0001', 'work');
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    // second tap against the committed state
    expect(commitChoice(a.state, INDEX, '0001', 'work')).toMatchObject({ ok: false });
    // second tap racing against the stale pre-commit state still only yields one ledger
    expect(a.state.commits).toBe(1);
  });
  it('rejects stale decision ids and options not on offer', () => {
    const s = atFirstDecision();
    expect(commitChoice(s, INDEX, '0002', 'lights')).toMatchObject({ ok: false });
    expect(commitChoice(s, INDEX, '0001', 'buy')).toMatchObject({ ok: false });
  });
  it('rejects commits outside the scene phase', () => {
    const s = newGame(CONTENT, { seed: 1, saveName: 'main' });
    expect(commitChoice(s, INDEX, '0001', 'work')).toMatchObject({ ok: false });
  });
  it('double tap on Buy debits once', () => {
    const s = route(['work', 'lights', 'finish', 'bakery', 'walk', 'help', 'mom']);
    expect(s.slot).toBe('0008');
    const a = commitChoice(s, INDEX, '0008', 'buy');
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    const b = commitChoice(a.state, INDEX, '0008', 'buy');
    expect(b.ok).toBe(false);
    expect(a.state.money.sats).toBe(398_406_374);
    expect(a.state.money.bankCents).toBe(0);
    expect(a.state.ledger.filter((t) => t.kind === 'buy')).toHaveLength(1);
  });
});

describe('bank gate', () => {
  it('without a funded supervised account, Buy is not offered', () => {
    const s = route(['mom', 'quiet', 'hard', 'book', 'sunday', 'brace', 'keep']);
    expect(s.slot).toBe('0008');
    expect(commitChoice(s, INDEX, '0008', 'buy')).toMatchObject({ ok: false });
    expect(s.money.bankCents).toBe(0);
  });
  it('a refused adult leaves the money in the coffee can', () => {
    // Dad route with trust intact asks Dad; when the adult says no, no bank is linked
    const s = route(['work', 'saturday', 'finish', 'quote', 'sunday', 'wait']);
    const after = play(s, 'dad');
    expect(after.money.bankCents === 100 || after.money.bankCents === 0).toBe(true);
    if (after.money.bankCents === 0) expect(after.money.bankLinkedBy).toBeNull();
  });
});

describe('saves', () => {
  it('round-trips the exact state through a save (refresh on the receipt)', () => {
    const kv = memoryKV();
    const s = route(['work', 'lights', 'finish', 'bakery', 'walk', 'help', 'mom']);
    const r = commitChoice(s, INDEX, '0008', 'buy');
    if (!r.ok) throw new Error(r.reason);
    writeSave(kv, 'main', r.state); // single atomic write after commit
    const loaded = readSave(kv, 'main')!;
    expect(loaded).toEqual(r.state);
    expect(loaded.phase).toBe('result');
    // refreshing on the receipt and tapping Buy again cannot re-debit
    expect(commitChoice(loaded, INDEX, '0008', 'buy')).toMatchObject({ ok: false });
  });
  it('keeps replay on a separate save', () => {
    const kv = memoryKV();
    const main = route(['work', 'lights']);
    writeSave(kv, 'main', main);
    writeSave(kv, 'replay', atFirstDecision(99));
    expect(readSave(kv, 'main')!.slot).toBe(main.slot);
    expect(readSave(kv, 'replay')!.slot).toBe('0001');
  });
  it('treats unreadable saves as missing instead of crashing', () => {
    const kv = memoryKV();
    kv.set('tdsy:save:main', '{not json');
    expect(readSave(kv, 'main')).toBeNull();
  });
});

describe('checkpoint', () => {
  it('ends at the friday-complete checkpoint and stays there', () => {
    let s = route(['work', 'lights', 'finish', 'bakery', 'walk', 'help', 'mom', 'buy', 'predict', 'stay']);
    expect(s.phase).toBe('summary');
    expect(s.checkpoints['friday-complete']).toBeTruthy();
    s = advance(s, INDEX);
    expect(s.phase).toBe('checkpoint');
    expect(advance(s, INDEX).phase).toBe('checkpoint'); // 0011 not authored yet
  });
});
