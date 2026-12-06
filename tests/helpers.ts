import { advance, commitChoice, newGame, resolveScene } from '../src/engine/engine';
import type { GameState } from '../src/engine/types';
import { CONTENT, INDEX } from '../src/content';

export { CONTENT, INDEX };

/** A fresh save sitting on decision 0001 (prologue skipped). */
export function atFirstDecision(seed = 7): GameState {
  return advance(newGame(CONTENT, { seed, saveName: 'main', now: '2026-12-05T00:00:00Z' }), INDEX);
}

/** Commit an option on the current decision, then advance past its result. */
export function play(s: GameState, optionId: string): GameState {
  const r = commitChoice(s, INDEX, s.slot, optionId);
  if (!r.ok) {
    const offered = resolveScene(s, INDEX).options.map((o) => o.id).join(', ');
    throw new Error(`${s.slot}: ${optionId} rejected (${r.reason}); offered: ${offered}`);
  }
  return advance(r.state, INDEX);
}

export function route(ids: string[], seed = 7): GameState {
  return ids.reduce(play, atFirstDecision(seed));
}
