import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { commitChoice, advance, resolveScene } from '../src/engine/engine';
import type { GameState, Line, Option, Outcome } from '../src/engine/types';
import { CHAPTER_1 } from '../src/content/chapter01';
import { PROLOGUE } from '../src/content/prologue';
import { CHOICE_ROWS, MANIFEST_PATH, OPENING_CUES, REPLY_ROWS, VOICE_LINES } from '../src/voice/manifest';
import { clipUrl, resolveRelative } from '../src/voice/clips';
import { CHOICE_LINKS, REPLY_LINKS } from '../src/voice/map';
import { atFirstDecision, INDEX, play } from './helpers';

type Found = { key: string; option: Option | Omit<Option, 'substitute'>; substitute: boolean };
function allOptions(): Found[] {
  const out: Found[] = [];
  for (const slot of CHAPTER_1.slots) for (const v of slot.variants) for (const o of v.options) {
    out.push({ key: `${slot.id}/${v.id}/${o.id}`, option: o, substitute: false });
    if (o.substitute) out.push({ key: `${slot.id}/${v.id}/${o.substitute.id}`, option: o.substitute, substitute: true });
  }
  return out;
}
const voiced = (lines: Line[]) => lines.filter((l) => l.voice).map((l) => l.voice!);
const isReply = (id: string) => id.startsWith('reply-');
const matches = (pattern: string, key: string) => {
  const [ps, pv, po] = pattern.split('/');
  const [ks, kv, ko] = key.split('/');
  return ps === ks && po === ko && (pv === '*' || pv === kv);
};

describe('voice manifest import', () => {
  it('has 55 lines, 9 opening cues, 49 choice rows and 6 replies', () => {
    expect(Object.keys(VOICE_LINES)).toHaveLength(55);
    expect(OPENING_CUES).toHaveLength(9);
    expect(CHOICE_ROWS).toHaveLength(49);
    expect(REPLY_ROWS).toHaveLength(6);
  });
  it('resolves every clip relative to the manifest, and the file exists', () => {
    expect(resolveRelative('voice-addon/voice-lines.json', 'clips/a.mp3')).toBe('voice-addon/clips/a.mp3');
    expect(resolveRelative('a/b/m.json', '../c/./x.mp3')).toBe('a/c/x.mp3');
    for (const l of Object.values(VOICE_LINES)) {
      expect(existsSync(resolve(__dirname, '..', resolveRelative(MANIFEST_PATH, l.file))), l.file).toBe(true);
      expect(clipUrl(l.file), l.id).toBeTruthy();
    }
  });
});

describe('voice wiring in content', () => {
  const chapterLines: Line[] = allOptions().flatMap((f) => f.option.outcomes.flatMap((o) => o.lines));
  const used = new Set([...voiced(chapterLines), ...voiced(PROLOGUE)]);

  it('uses every one of the 55 lines somewhere', () => {
    expect([...Object.keys(VOICE_LINES)].filter((id) => !used.has(id))).toEqual([]);
  });
  it('shows each clip’s subtitle verbatim', () => {
    for (const l of [...chapterLines, ...PROLOGUE]) if (l.voice) expect(l.text).toBe(VOICE_LINES[l.voice].subtitle);
  });
  it('marks inner-voice lines as thoughts', () => {
    for (const l of [...chapterLines, ...PROLOGUE]) if (l.voice) expect(!!l.thought).toBe(VOICE_LINES[l.voice].voice === 'inner');
  });
  it('places all nine opening cues in the prologue, with silence before the mirror line and Mom’s check', () => {
    const ids = PROLOGUE.map((b) => b.voice);
    for (const cue of OPENING_CUES) expect(ids).toContain(cue.lineId);
    for (const id of ['intro-miles-year', 'intro-mom-check']) expect(PROLOGUE[ids.indexOf(id) - 1].voice).toBeUndefined();
    // the knock beats stay silent
    PROLOGUE.filter((b) => b.art.fx === 'knock').forEach((b) => expect(b.voice).toBeUndefined());
  });
  it('links all 49 choice rows, in manifest order', () => {
    expect(CHOICE_LINKS.map((l) => l.row)).toEqual(CHOICE_ROWS.map((r) => r.choiceLabel));
  });
  it('each linked option speaks exactly its row’s lines in every outcome; quiet rows stay silent', () => {
    const opts = allOptions().filter((f) => !f.substitute);
    CHOICE_LINKS.forEach((link, i) => {
      const row = CHOICE_ROWS[i];
      for (const pattern of link.keys) {
        const hits = opts.filter((f) => matches(pattern, f.key));
        expect(hits.length, `${link.row} → ${pattern}`).toBeGreaterThan(0);
        for (const h of hits) for (const o of h.option.outcomes as Outcome[]) {
          expect(voiced(o.lines).filter((id) => !isReply(id)), h.key).toEqual(row.lineIds);
        }
      }
    });
  });
  it('no option speaks without being linked, and substitutes keep their own (silent) dialogue', () => {
    for (const f of allOptions()) {
      const ids = f.option.outcomes.flatMap((o) => voiced(o.lines));
      if (f.substitute) { expect(ids, f.key).toEqual([]); continue; }
      if (ids.length) expect(CHOICE_LINKS.some((l) => l.keys.some((p) => matches(p, f.key))), f.key).toBe(true);
    }
  });
  it('replies live only inside the outcomes they answer', () => {
    for (const f of allOptions()) for (const o of f.option.outcomes) for (const id of voiced(o.lines).filter(isReply)) {
      expect(matches(REPLY_LINKS[id].key, f.key), `${id} in ${f.key}`).toBe(true);
    }
  });
});

/** Depth-first search over real play for a state that satisfies `goal`. */
function findRoute(goal: (s: GameState) => boolean, stopAt: string): string[] | null {
  const walk = (s: GameState, path: string[]): string[] | null => {
    if (goal(s)) return path;
    if (s.phase !== 'scene' || s.slot > stopAt) return null;
    for (const o of resolveScene(s, INDEX).options) {
      const hit = walk(play(s, o.id), [...path, o.id]);
      if (hit) return hit;
    }
    return null;
  };
  return walk(atFirstDecision(), []);
}
const spoken = (s: GameState) => (s.lastResult?.lines ?? []).filter((l) => l.voice).map((l) => l.voice);

describe('replies follow the resolved result', () => {
  for (const [who, other] of [['Mom', 'Dad'], ['Dad', 'Mom']] as const) {
    for (const verdict of ['yes', 'refused'] as const) {
      it(`${who} ${verdict === 'yes' ? 'approves' : 'declines'}: only ${who}'s matching reply is spoken`, () => {
        const id = who.toLowerCase() as 'mom' | 'dad';
        const flagKey = id === 'mom' ? 'bankAskedMom' : 'bankAskedDad';
        const prefix = findRoute((s) => s.slot === '0007' && s.phase === 'scene' && resolveScene(s, INDEX).variant.id === 'bank'
          && (verdict === 'yes' ? s.stats[`trust.${id}`] >= 3 : s.stats[`trust.${id}`] < 3), '0006');
        expect(prefix, 'route exists').not.toBeNull();
        const before = prefix!.reduce(play, atFirstDecision());
        const r = commitChoice(before, INDEX, '0007', id);
        if (!r.ok) throw new Error(r.reason);
        expect(r.state.flags[flagKey]).toBe(verdict);
        const lines = spoken(r.state);
        expect(lines[0]).toBe(`d0007-link-${id}`);
        expect(lines.slice(1)).toEqual([`reply-${id}-${verdict === 'yes' ? 'approved' : 'declined'}`]);
        expect(lines.join()).not.toContain(`reply-${other.toLowerCase()}`);
      });
    }
  }
  it('Dad’s table line at bedtime plays only after the voicemail was described', () => {
    const withVm = findRoute((s) => s.slot === '0010' && s.phase === 'scene' && resolveScene(s, INDEX).variant.id === 'default' && s.choices['0002']?.option === 'voicemail', '0009');
    const without = findRoute((s) => s.slot === '0010' && s.phase === 'scene' && resolveScene(s, INDEX).variant.id === 'default' && s.choices['0002']?.option !== 'voicemail', '0009');
    for (const [route, expected] of [[withVm, true], [without, false]] as const) {
      if (!route) continue; // a variant may be unreachable on one side; the other still checks
      const s = route.reduce(play, atFirstDecision());
      const r = commitChoice(s, INDEX, '0010', 'dad');
      if (!r.ok) throw new Error(r.reason);
      expect(spoken(r.state).includes('reply-dad-table')).toBe(expected);
    }
    expect(withVm ?? without).not.toBeNull();
  });
  it('the three first moves each speak their own line', () => {
    const map = { work: 'd0001-paid-chores', dad: 'd0001-tell-dad', mom: 'd0001-tell-mom' } as const;
    for (const [opt, id] of Object.entries(map)) {
      const r = commitChoice(atFirstDecision(), INDEX, '0001', opt);
      if (!r.ok) throw new Error(r.reason);
      expect(spoken(r.state)).toEqual([id]);
    }
  });
  it('the quiet star-map action is silent', () => {
    const s = ['work', 'lights', 'finish'].reduce(play, atFirstDecision());
    const r = commitChoice(s, INDEX, '0004', 'map');
    if (!r.ok) throw new Error(r.reason);
    expect(spoken(r.state)).toEqual([]);
  });
  it('a result restored from a save is identical, so replaying its audio can never re-commit', () => {
    const s = ['work', 'lights', 'finish', 'bakery', 'walk', 'help', 'mom'].reduce(play, atFirstDecision());
    const r = commitChoice(s, INDEX, '0008', 'buy');
    if (!r.ok) throw new Error(r.reason);
    const restored: GameState = JSON.parse(JSON.stringify(r.state));
    expect(commitChoice(restored, INDEX, '0008', 'buy').ok).toBe(false);
    expect(advance(restored, INDEX).money.sats).toBe(398_406_374);
  });
});
