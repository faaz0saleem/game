import type { KV } from '../engine/save';

export interface Settings {
  textScale: number; // 1, 1.15, 1.3, 1.5
  motion: 'system' | 'reduced' | 'full';
  sound: boolean;
  /** Character voices (subtitles always stay available). */
  voices: boolean;
  meters: boolean;
}

const KEY = 'tdsy:settings';
const DEFAULTS: Settings = { textScale: 1, motion: 'system', sound: true, voices: true, meters: true };

export function loadSettings(kv: KV): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(kv.get(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(kv: KV, s: Settings): void {
  kv.set(KEY, JSON.stringify(s));
}

export function reducedMotion(s: Settings): boolean {
  if (s.motion === 'reduced') return true;
  if (s.motion === 'full') return false;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function applySettings(s: Settings): void {
  const root = document.documentElement;
  root.style.setProperty('--text-scale', String(s.textScale));
  root.dataset.motion = reducedMotion(s) ? 'reduced' : 'full';
}
