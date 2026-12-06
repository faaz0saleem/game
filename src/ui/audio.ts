/**
 * Tiny synthesized sound cues. Every cue also has an on-screen caption, so
 * muted play loses no information.
 */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSound(on: boolean): void {
  enabled = on;
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function thump(at: number, freq: number, dur = 0.12, gain = 0.25) {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, a.currentTime + at);
  o.frequency.exponentialRampToValueAtTime(freq * 0.5, a.currentTime + at + dur);
  g.gain.setValueAtTime(gain, a.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + at + dur);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + at);
  o.stop(a.currentTime + at + dur + 0.02);
}

export const sfx = {
  knock() { thump(0, 140, 0.14, 0.4); thump(0.32, 140, 0.14, 0.4); },
  ring() { for (let i = 0; i < 4; i++) thump(i * 0.12, 880, 0.08, 0.08); },
  tap() { thump(0, 520, 0.05, 0.05); },
  coin() { thump(0, 1320, 0.09, 0.06); thump(0.08, 1760, 0.12, 0.05); },
  pop() { thump(0, 300, 0.2, 0.18); },
};

export function playFx(fx: string | undefined): void {
  if (fx === 'knock') sfx.knock();
  else if (fx === 'ring') sfx.ring();
  else if (fx === 'starPop') setTimeout(() => sfx.pop(), 700);
}
