/**
 * Voice playback. Presentation only: nothing here touches GameState, so
 * replaying, skipping or failing to play can never commit, buy or change a
 * stat. One line plays at a time; a generation token invalidates every
 * pending callback the moment playback is stopped, so a skipped exchange can
 * never start speaking on the next screen.
 */
import type { Line, PersonId } from '../engine/types';
import { clipUrl } from './clips';
import { voiceLine, voicePerson } from './manifest';

export interface VoiceCue {
  id: string;
  speaker: string;
  who: PersonId;
  subtitle: string;
  url: string | null;
  durationMs: number;
  thought: boolean;
}

export type VoiceStatus = 'loading' | 'playing' | 'ended' | 'stopped' | 'blocked' | 'missing';

export interface VoiceHooks {
  /** A line is starting: show speaker + subtitle immediately. */
  line(cue: VoiceCue, index: number, total: number): void;
  /** Mouth animation follows real playback events (never for thoughts). */
  speaking(who: PersonId | null): void;
  status(s: VoiceStatus, cue: VoiceCue | null): void;
}

export function cuesFor(lines: Line[]): VoiceCue[] {
  return lines.filter((l) => l.voice).map((l) => {
    const v = voiceLine(l.voice!);
    return { id: v.id, speaker: v.speaker, who: voicePerson(v), subtitle: v.subtitle, url: clipUrl(v.file), durationMs: v.durationMs, thought: v.voice === 'inner' };
  });
}

/** 0.05 s of silence as a WAV, used to unlock audio inside a user gesture. */
function silentWavUrl(): string {
  const n = 1200, buf = new ArrayBuffer(44 + n * 2), d = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) d.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 24000, true); d.setUint32(28, 48000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
  w(36, 'data'); d.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/**
 * Decode an inlined clip (single-file build) without fetch(), which a page's
 * content security policy may forbid for data: URLs even where media allows them.
 */
function dataUrlBlob(url: string): Blob | null {
  const comma = url.indexOf(',');
  if (comma < 0) return null;
  const head = url.slice(5, comma);
  const type = head.split(';')[0] || 'audio/mpeg';
  const body = url.slice(comma + 1);
  if (!head.endsWith(';base64')) return new Blob([decodeURIComponent(body)], { type });
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export class VoicePlayer {
  private audio: HTMLAudioElement | null = null;
  private gen = 0;
  private timers: number[] = [];
  private blobs = new Map<string, Promise<string | null>>();
  private queue: VoiceCue[] = [];
  private unlocked = false;
  current: VoiceCue | null = null;
  status: VoiceStatus = 'stopped';
  /** Every line actually started, for tests and diagnostics. */
  readonly log: string[] = [];

  constructor(private hooks: VoiceHooks, public muted = false) {}

  private el(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'auto';
    }
    return this.audio;
  }

  /** Call synchronously inside a tap so later programmatic play() is allowed (iOS/Safari). */
  unlock(): void {
    if (this.unlocked || this.muted) return;
    const a = this.el();
    try {
      const silent = silentWavUrl();
      a.src = silent;
      const p = a.play();
      // Only pause the silence itself; a real line may already have taken over the element.
      if (p) p.then(() => { if (a.src === silent) a.pause(); }).catch(() => undefined);
      this.unlocked = true;
    } catch { /* not fatal: lines stay subtitled */ }
  }

  /** Warm the cache for clips the next tap may need. */
  prefetch(cues: VoiceCue[]): void {
    for (const c of cues) if (c.url) void this.load(c.url);
  }

  private load(url: string): Promise<string | null> {
    let p = this.blobs.get(url);
    if (!p) {
      // fetch → blob: served from the offline cache as one whole response,
      // so playback never depends on HTTP range support.
      p = (url.startsWith('data:') ? Promise.resolve(dataUrlBlob(url))
        : fetch(url).then((r) => (r.ok ? r.blob() : null)))
        .then((b) => (b && b.size ? URL.createObjectURL(b) : null)).catch(() => null);
      this.blobs.set(url, p);
      void p.then((v) => { if (!v) this.blobs.delete(url); });
    }
    return p;
  }

  /** Play a sequence (selected line, then its reply). Stops anything already playing. */
  play(cues: VoiceCue[]): void {
    this.stop();
    if (this.muted || !cues.length) return;
    this.queue = cues;
    void this.playAt(0, true);
  }

  /** Replay only the current line; queued replies are not resumed. */
  replay(): void {
    const cue = this.current ?? this.queue[0];
    if (!cue) return;
    const keep = this.queue;
    this.stop();
    if (this.muted) return;
    this.queue = keep;
    void this.playAt(Math.max(0, keep.indexOf(cue)), false);
  }

  /** Stop audio and drop every queued line and pending callback. */
  stop(): void {
    this.gen++;
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
    if (this.audio) {
      this.audio.onplaying = this.audio.onpause = this.audio.onended = this.audio.onerror = this.audio.onwaiting = null;
      try { this.audio.pause(); } catch { /* ignore */ }
    }
    this.queue = [];

    this.current = null;
    this.hooks.speaking(null);
    this.setStatus('stopped', null);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (m) this.stop();
  }

  private setStatus(s: VoiceStatus, cue: VoiceCue | null) {
    this.status = s;
    this.hooks.status(s, cue);
  }

  private later(g: number, ms: number, fn: () => void) {
    const t = window.setTimeout(() => { if (g === this.gen) fn(); }, ms);
    this.timers.push(t);
  }

  private next(g: number, i: number, chain: boolean) {
    if (g !== this.gen) return;
    if (chain && i + 1 < this.queue.length) this.later(g, 280, () => void this.playAt(i + 1, true));
    else this.setStatus('ended', this.current);
  }

  private async playAt(i: number, chain: boolean): Promise<void> {
    const g = this.gen;
    const cue = this.queue[i];
    if (!cue) return;

    this.current = cue;
    this.log.push(cue.id);
    this.hooks.line(cue, i, this.queue.length);
    this.setStatus('loading', cue);
    const src = cue.url ? await this.load(cue.url) : null;
    if (g !== this.gen) return; // skipped or navigated while loading
    if (!src) {
      // Missing clip: the subtitle stays up for the line's length, then the story goes on.
      this.setStatus('missing', cue);
      this.later(g, cue.durationMs, () => this.next(g, i, chain));
      return;
    }
    const a = this.el();
    a.onplaying = () => { if (g === this.gen) { this.hooks.speaking(cue.thought ? null : cue.who); this.setStatus('playing', cue); } };
    a.onwaiting = () => { if (g === this.gen) this.hooks.speaking(null); };
    a.onended = () => { if (g === this.gen) { this.hooks.speaking(null); this.next(g, i, chain); } };
    a.onerror = () => {
      if (g !== this.gen) return;
      this.hooks.speaking(null);
      this.setStatus('missing', cue);
      this.later(g, cue.durationMs, () => this.next(g, i, chain));
    };
    // A pause we didn't ask for (call, headphones out, OS media pause): stop the whole exchange.
    a.onpause = () => { if (g === this.gen && !a.ended) this.stop(); };
    a.src = src;
    try {
      await a.play();
    } catch (err) {
      if (g !== this.gen) return;
      this.hooks.speaking(null);
      // Autoplay blocked or decode failure: keep the subtitle, wait for Replay.
      this.setStatus((err as DOMException)?.name === 'NotAllowedError' ? 'blocked' : 'missing', cue);
    }
  }
}
