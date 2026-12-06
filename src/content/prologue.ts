import type { ArtCue, Line } from '../engine/types';
import { voicedLine } from '../voice/manifest';

/** A beat spoken by a voice clip: speaker and text come from the manifest. */
const voiced = (id: string, art: ArtCue, extra: Partial<Beat> = {}): Beat => ({ ...voicedLine(id), art, ...extra });

export interface Beat extends Line {
  art: ArtCue;
  /** Full-screen navy date card shown before the beat. */
  card?: { date: string; place: string };
  /** Read-only computer close-up available on this beat. */
  computer?: string;
}

const apt = (over: Partial<ArtCue> = {}): ArtCue => ({
  room: 'apartment', light: 'night2026', shot: 'wide',
  cast: [{ who: 'miles', at: 'couch', adult: true, expr: 'sad', pose: 'sit' }],
  props: ['phone-missed', 'takeout', 'pills', 'rent-notice'],
  ...over,
});

const bed = (over: Partial<ArtCue> = {}): ArtCue => ({
  room: 'bedroom', light: 'morning', shot: 'wide',
  cast: [{ who: 'miles', at: 'bed', expr: 'surprised', pose: 'sit' }],
  props: ['worksheet'],
  ...over,
});

export const PROLOGUE: Beat[] = [
  {
    card: { date: 'Monday, November 30, 2026', place: 'Dayton, Ohio · 9:14 p.m.' },
    speaker: 'narrator',
    text: 'Twenty-four. Rent is due Thursday. My knees complain on the stairs. Dad called at 9:12, and I watched it ring.',
    art: apt(),
  },
  // cue: voicemail-2026
  voiced('intro-dad-voicemail', apt({ shot: 'detail', focus: 'phone' })),
  {
    speaker: 'caption',
    text: 'Voicemail · Dad · 0:12',
    art: apt({ shot: 'detail', focus: 'phone' }),
  },
  {
    speaker: 'miles',
    text: 'Tomorrow. I’ll call him tomorrow.',
    art: apt({ shot: 'reaction', focus: 'miles', cast: [{ who: 'miles', at: 'couch', adult: true, expr: 'sad', pose: 'sit' }] }),
  },
  {
    speaker: 'caption',
    text: '[Two knocks.]',
    art: apt({ light: 'night2026', fx: 'knock', cast: [{ who: 'miles', at: 'couch', adult: true, expr: 'surprised', pose: 'sit' }] }),
  },
  {
    card: { date: 'Friday, December 3, 2010', place: 'Dayton, Ohio · 8:00 a.m.' },
    speaker: 'narrator',
    text: 'Two knocks on my childhood bedroom door.',
    art: bed({ fx: 'knock' }),
  },
  {
    // silence: the mirror reaction
    speaker: 'narrator',
    text: 'The mirror has an eight-year-old in it. Gap tooth. Cowlick. My hand jerks back like the glass is hot.',
    art: bed({ shot: 'reaction', focus: 'mirror', cast: [{ who: 'miles', at: 'mirror', expr: 'scared', pose: 'recoil', facing: 'right' }] }),
  },
  // cue: mirror
  voiced('intro-miles-year', bed({ shot: 'reaction', focus: 'mirror', cast: [{ who: 'miles', at: 'mirror', expr: 'worried', pose: 'idle', facing: 'right' }] })),
  // cue: doorway
  voiced('intro-mom-morning', bed({
    shot: 'reaction', focus: 'mom',
    cast: [
      { who: 'miles', at: 'center', expr: 'worried', pose: 'idle', facing: 'right' },
      { who: 'mom', at: 'doorway', expr: 'smile', pose: 'lean', facing: 'left' },
    ],
  })),
  // cue: recognition
  voiced('intro-miles-pencil', bed({
    shot: 'reaction', focus: 'mom',
    cast: [
      { who: 'miles', at: 'center', expr: 'soft', pose: 'idle', facing: 'right' },
      { who: 'mom', at: 'doorway', expr: 'smile', pose: 'lean', facing: 'left' },
    ],
  })),
  // cue: stay-home
  {
    ...voicedLine('intro-miles-homework'),
    art: bed({
      cast: [
        { who: 'miles', at: 'center', expr: 'worried', pose: 'idle', facing: 'right' },
        { who: 'mom', at: 'doorway', expr: 'neutral', pose: 'lean', facing: 'left' },
      ],
    }),
  },
  // cue: friday-smile
  {
    ...voicedLine('intro-mom-friday'),
    art: bed({
      shot: 'reaction', focus: 'mom',
      cast: [
        { who: 'miles', at: 'center', expr: 'worried', pose: 'idle', facing: 'right' },
        { who: 'mom', at: 'doorway', expr: 'smile', pose: 'lean', facing: 'left' },
      ],
    }),
  },
  {
    speaker: 'narrator',
    // silence: Mom notices his hands
    text: 'Then she sees my hands. They’re shaking. Her smile goes careful.',
    art: bed({
      shot: 'reaction', focus: 'mom',
      cast: [
        { who: 'miles', at: 'center', expr: 'scared', pose: 'idle', facing: 'right' },
        { who: 'mom', at: 'doorway', expr: 'worried', pose: 'lean', facing: 'left' },
      ],
    }),
  },
  // cue: sees-shaking-hands
  {
    ...voicedLine('intro-mom-check'),
    art: bed({
      cast: [
        { who: 'miles', at: 'center', expr: 'worried', pose: 'idle', facing: 'right' },
        { who: 'mom', at: 'doorway', expr: 'soft', pose: 'lean', facing: 'left' },
      ],
    }),
  },
  {
    speaker: 'narrator',
    text: 'Downstairs the family computer is already on. Dad is at the far end of the table with coffee and invoices.',
    computer: 'pc-morning',
    art: {
      room: 'kitchen', light: 'morning', shot: 'wide',
      cast: [
        { who: 'dad', at: 'table-far', expr: 'neutral', pose: 'hold', facing: 'left' },
        { who: 'miles', at: 'pc', expr: 'thinking', pose: 'type', facing: 'right' },
      ],
      props: ['mug', 'invoices'],
    },
  },
  {
    speaker: 'narrator',
    text: 'Yesterday’s Bitcoin close, Thursday, December 2: $0.2550.',
    computer: 'pc-morning',
    art: {
      room: 'kitchen', light: 'morning', shot: 'detail', focus: 'monitor',
      cast: [
        { who: 'dad', at: 'table-far', expr: 'neutral', pose: 'hold', facing: 'left' },
        { who: 'miles', at: 'pc', expr: 'thinking', pose: 'type', facing: 'right' },
      ],
      props: ['mug', 'invoices'],
    },
  },
  // cue: previous-close (inner voice, mouth still)
  voiced('intro-miles-quarter', {
    room: 'kitchen', light: 'morning', shot: 'reaction', focus: 'miles',
    cast: [
      { who: 'dad', at: 'table-far', expr: 'neutral', pose: 'hold', facing: 'left' },
      { who: 'miles', at: 'pc', expr: 'thinking', pose: 'type', facing: 'right' },
    ],
    props: ['mug', 'invoices'],
  }, { computer: 'pc-morning' }),
  {
    speaker: 'narrator',
    text: 'Back upstairs I tip out the coffee can on my desk. A five. Ones. I count them twice.',
    art: bed({ cast: [{ who: 'miles', at: 'desk', expr: 'thinking', pose: 'hold', facing: 'left' }], props: ['worksheet', 'cash'] }),
  },
  // cue: cash-count
  voiced('intro-miles-ten', bed({ shot: 'reaction', focus: 'miles', cast: [{ who: 'miles', at: 'desk', expr: 'neutral', pose: 'hold', facing: 'left' }], props: ['worksheet', 'cash'] })),
  {
    speaker: 'miles',
    thought: true,
    text: 'And I remember what happens next.',
    art: bed({ shot: 'reaction', focus: 'miles', cast: [{ who: 'miles', at: 'desk', expr: 'thinking', pose: 'hold', facing: 'left' }], props: ['worksheet', 'cash'] }),
  },
];
