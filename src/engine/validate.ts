/**
 * Static and state-aware content checks. Used by tests and by a dev overlay.
 */
import { resolveScene, type ContentIndex } from './engine';
import type { Chapter, GameState, Option } from './types';

export function hunchWords(h: string): number {
  return h.trim().split(/\s+/).filter(Boolean).length;
}

export interface Issue { where: string; problem: string }

/** Checks that do not need a state. */
export function lintChapters(chapters: Chapter[]): Issue[] {
  const issues: Issue[] = [];
  for (const ch of chapters) {
    for (const slot of ch.slots) {
      const fallbacks = slot.variants.filter((v) => !v.when);
      if (fallbacks.length !== 1) issues.push({ where: slot.id, problem: `needs exactly one fallback variant, has ${fallbacks.length}` });
      const ids = new Set<string>();
      for (const v of slot.variants) {
        if (ids.has(v.id)) issues.push({ where: `${slot.id}/${v.id}`, problem: 'duplicate variant id' });
        ids.add(v.id);
        if (v.options.length !== 3) issues.push({ where: `${slot.id}/${v.id}`, problem: 'needs exactly three options' });
        const all: (Option | Omit<Option, 'substitute'>)[] = [...v.options, ...v.options.flatMap((o) => (o.substitute ? [o.substitute] : []))];
        for (const o of all) {
          const w = `${slot.id}/${v.id}/${o.id}`;
          const n = hunchWords(o.hunch);
          if (n < 4 || n > 5) issues.push({ where: w, problem: `hunch "${o.hunch}" has ${n} words` });
          if (!o.outcomes.length) issues.push({ where: w, problem: 'no outcomes' });
          if (o.outcomes.length && o.outcomes[o.outcomes.length - 1].when) issues.push({ where: w, problem: 'last outcome must be unconditional' });
          for (const [i, out] of o.outcomes.entries()) {
            if (!out.effects.length) issues.push({ where: `${w}#${i}`, problem: 'outcome changes no state' });
            if (!out.lines.length) issues.push({ where: `${w}#${i}`, problem: 'outcome has no text' });
          }
        }
        const labels = v.options.map((o) => o.label.toLowerCase());
        if (new Set(labels).size !== 3) issues.push({ where: `${slot.id}/${v.id}`, problem: 'option labels not distinct' });
        const oids = v.options.map((o) => o.id);
        if (new Set(oids).size !== 3) issues.push({ where: `${slot.id}/${v.id}`, problem: 'option ids not distinct' });
      }
    }
  }
  return issues;
}

/** Checks the scene that this exact state would see. */
export function checkScene(s: GameState, idx: ContentIndex): Issue[] {
  const issues: Issue[] = [];
  let scene;
  try {
    scene = resolveScene(s, idx);
  } catch (e) {
    return [{ where: s.slot, problem: (e as Error).message }];
  }
  const where = `${scene.slot.id}/${scene.variant.id}`;
  if (scene.options.length !== 3) issues.push({ where, problem: `${scene.options.length} options` });
  if (!scene.options.every((o) => o.enabled)) issues.push({ where, problem: 'disabled option shown' });
  if (new Set(scene.options.map((o) => o.id)).size !== 3) issues.push({ where, problem: 'duplicate option ids' });
  if (new Set(scene.options.map((o) => o.label.toLowerCase())).size !== 3) issues.push({ where, problem: 'duplicate labels' });
  for (const o of scene.options) {
    const n = hunchWords(o.hunch);
    if (n < 4 || n > 5) issues.push({ where: `${where}/${o.id}`, problem: `hunch has ${n} words` });
  }
  return issues;
}
