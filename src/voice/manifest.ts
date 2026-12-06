/**
 * Voice manifest for chapter 1 ("First Friday"). Pure data: safe for the
 * engine, content and tests. Clip URLs are resolved separately (clips.ts),
 * because only the browser build needs real asset paths.
 */
import manifest from '../../voice-addon/voice-lines.json';
import type { Line, PersonId } from '../engine/types';

export type VoiceKind = 'child' | 'inner' | 'mom' | 'dad' | string;

export interface VoiceLine {
  id: string;
  speaker: string;
  voice: VoiceKind;
  subtitle: string;
  /** Path relative to the manifest file. */
  file: string;
  durationMs: number;
}

interface RawManifest {
  version: number;
  locale: string;
  scene: string;
  lines: Record<string, Omit<VoiceLine, 'id'>>;
  opening: { cue: string; lineId: string }[];
  choices: { slot: string; variant: string; choiceLabel: string; lineIds: string[] }[];
  replies: { slot: string; choiceLabel: string; when: string; lineId: string }[];
}

const RAW = manifest as RawManifest;

/** Where the manifest lives, so `file` entries resolve relative to it. */
export const MANIFEST_PATH = 'voice-addon/voice-lines.json';
export const VOICE_PACK_VERSION = RAW.version;

export const VOICE_LINES: Record<string, VoiceLine> = Object.fromEntries(
  Object.entries(RAW.lines).map(([id, l]) => [id, { id, ...l }]),
);
export const OPENING_CUES = RAW.opening;
export const CHOICE_ROWS = RAW.choices;
export const REPLY_ROWS = RAW.replies;

export function voiceLine(id: string): VoiceLine {
  const l = VOICE_LINES[id];
  if (!l) throw new Error(`Unknown voice line ${id}`);
  return l;
}

const PERSON: Record<string, PersonId> = { Miles: 'miles', Mom: 'mom', Dad: 'dad', Tess: 'tess', 'Mrs. Vega': 'vega' };

/** The person whose figure this line belongs to ("Miles (thought)" → miles). */
export function voicePerson(l: VoiceLine): PersonId {
  const base = l.speaker.replace(/\s*\(thought\)\s*$/, '');
  const who = PERSON[base];
  if (!who) throw new Error(`Voice line ${l.id}: unknown speaker ${l.speaker}`);
  return who;
}

/** An authored line whose text is the clip's subtitle, verbatim. */
export function voicedLine(id: string, when?: Line['when']): Line {
  const l = voiceLine(id);
  return { speaker: voicePerson(l), text: l.subtitle, voice: id, thought: l.voice === 'inner' || undefined, when };
}
