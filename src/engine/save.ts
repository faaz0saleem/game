/**
 * Versioned local saves. Every write stores the whole state under one key in
 * a single setItem call, so a committed choice, its ledger lines, journal
 * entry, callbacks, result text, next slot and UI phase land together.
 */
import { SAVE_VERSION } from './engine';
import type { GameState } from './types';

export type SaveName = 'main' | 'replay';

export interface KV {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

const PREFIX = 'tdsy:';

export function memoryKV(): KV {
  const m = new Map<string, string>();
  return {
    get: (k) => m.get(k) ?? null,
    set: (k, v) => void m.set(k, v),
    remove: (k) => void m.delete(k),
  };
}

/** localStorage when usable (it can throw in sandboxed frames); otherwise memory. */
export function browserKV(): { kv: KV; persistent: boolean } {
  try {
    const ls = globalThis.localStorage;
    const probe = PREFIX + 'probe';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return {
      kv: {
        get: (k) => ls.getItem(k),
        set: (k, v) => ls.setItem(k, v),
        remove: (k) => ls.removeItem(k),
      },
      persistent: true,
    };
  } catch {
    return { kv: memoryKV(), persistent: false };
  }
}

interface Envelope {
  format: 'tdsy-save';
  version: number;
  savedAt: string;
  state: GameState;
}

export function saveKey(name: SaveName): string {
  return `${PREFIX}save:${name}`;
}

export function writeSave(kv: KV, name: SaveName, state: GameState): void {
  const env: Envelope = { format: 'tdsy-save', version: SAVE_VERSION, savedAt: new Date().toISOString(), state };
  kv.set(saveKey(name), JSON.stringify(env));
}

export function readSave(kv: KV, name: SaveName): GameState | null {
  const raw = kv.get(saveKey(name));
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as Envelope;
    if (env.format !== 'tdsy-save') return null;
    return migrate(env).state;
  } catch {
    return null;
  }
}

export function readSaveMeta(kv: KV, name: SaveName): { savedAt: string; state: GameState } | null {
  const raw = kv.get(saveKey(name));
  if (!raw) return null;
  try {
    const env = migrate(JSON.parse(raw) as Envelope);
    return { savedAt: env.savedAt, state: env.state };
  } catch {
    return null;
  }
}

export function deleteSave(kv: KV, name: SaveName): void {
  kv.remove(saveKey(name));
}

/** Upgrade older envelopes in place. Version 1 is current. */
export function migrate(env: Envelope): Envelope {
  if (env.version > SAVE_VERSION) throw new Error(`Save is from a newer build (v${env.version})`);
  // Future migrations: if (env.version === 1) { …; env.version = 2; }
  return env;
}

export function activeKey(): string {
  return `${PREFIX}active`;
}

export function getActive(kv: KV): SaveName {
  return kv.get(activeKey()) === 'replay' ? 'replay' : 'main';
}

export function setActive(kv: KV, name: SaveName): void {
  kv.set(activeKey(), name);
}
