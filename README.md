# Ten Dollars, Sixteen Years

An offline, single-player, portrait mobile life sim. Miles wakes up eight years
old in Dayton, Ohio, on **Friday, December 3, 2010**, with $10, no bank account
and sixteen years of memories. The first playable covers that Friday: the
prologue and decisions **0001–0010** of a planned 1,000.

The game is TypeScript + Vite with a DOM UI and inline SVG art. It has no
server and needs no network after its first load.

## Run it

```bash
npm install
```

```bash
npm run dev
```

To try it on a phone on the same Wi-Fi, use `npm run dev:phone` and open the
printed network address.

## Build and play offline

```bash
npm run build
```

```bash
npm run preview
```

`npm run build` typechecks and writes `dist/`, which works from any path
because the base is `./`. The build also emits `sw.js`, a service worker that
precaches every built file, voice clips included, so the game plays offline
after one visit. `npm run preview:phone` serves the build to your LAN.

`npm run build:single` writes `dist-single/ten-dollars-sixteen-years.html`, a
single self-contained file (about 2 MiB) with every image, font and voice clip
inlined. It runs from `file://` and needs no service worker.

## Tests

| Command | What it checks |
|---|---|
| `npm test` | All unit tests (vitest). |
| `npm run validate` | Content lint, all 59,049 first-Friday paths, and the 1,000-decision plan. |
| `npm run typecheck` | TypeScript, no emit. |
| `npm run playtest` | Drives the production build in mobile Chromium (see below). |

The suites cover:

- **Money:** exact cents and sats, with floors rather than rounding.
- **Market:** a daily BTC close appears only after its UTC day ends.
- **Commit guard:** each decision commits once (double taps, stale ids, wrong
  phase, double Buy).
- **Saves:** versioned envelopes, a separate replay save, corrupt-save recovery.
- **Voice map:** checked against the manifest (see Voices).

### Mobile playtest

```bash
npm run build && npm run preview
```

```bash
npm run playtest
```

Run the two commands in separate shells. `BASE` overrides the URL; the default
is `http://localhost:4173/`. The playtest emulates a 390×844 touch phone and
also checks 360×800 and 320×568 at the largest text size. It writes
screenshots and `report.json` to `playtest-output/`, which is gitignored.
Playwright is loaded from the project or from `/opt/node-tools`.

## Voices

`voice-addon/` holds the First Friday voice pack:

- **`voice-lines.json`:** 55 lines, 9 opening cues, 49 choice rows and 6
  conditional replies.
- **`clips/`:** the MP3s.
- **`VOICE-PROMPT.md`:** the integration brief.

### How lines are wired

| File | Role |
|---|---|
| `src/voice/manifest.ts` | Loads the manifest. `voicedLine(id)` builds a story line whose text is the clip's subtitle, word for word. |
| `src/voice/clips.ts` | Resolves each clip path relative to the manifest. Vite then bundles it under a content-hashed name, so it works at the root, in a subdirectory, in a portal build, and inside the offline cache. |
| `src/voice/map.ts` | Ties each manifest choice row and reply to `slot/variant/option` keys. `tests/voice.test.ts` checks that each linked outcome contains exactly its lines, that quiet rows are silent, and that every reply sits only where its condition can occur. |
| `src/content/*.ts` | Voiced lines go inline with `v(id)`. A reply is part of the outcome that earns it (for example, Mom's "approved" reply lives in the approved bank outcome), so it can only play when that result actually happened. |

### Playback (`src/voice/player.ts`)

- **What plays:** a tap on a choice commits the decision once, saves, and
  then plays the voiced lines of the resolved result: Miles's line, then any
  reply.
- **Audio has no game effect.** It never touches game state, so replaying,
  skipping or failing can't buy anything or change trust a second time.
- **One line at a time.** A generation token cancels every pending callback
  when playback stops.
- **What stops audio:** Continue, Back, ⏭ skip, mute, hiding the app, an
  unrequested pause (a call, unplugged headphones), and the
  `postMessage({ tdsy: 'pause' | 'mute' | 'unmute' })` portal hook.
- **Replay:** ↻ replays only the current line, with no follow-on reply.
- **Missing or blocked clip:** the subtitle stays up and the story continues.
- **After a reload:** the result returns silently, with a ▶ Replay button.
- **Mouth movement:** follows real `playing` and `ended` events. Thoughts use
  the inner voice, and the mouth stays still.
- **Settings:** a **Voices** toggle on the title screen and in Settings is
  saved between sessions. Subtitles are always shown.

### Replacing a take

To replace a take, swap that line's MP3 and keep its id. The file's hashed
name changes, so the service-worker cache version changes too, and returning
players get the new take.

## Market data

See [`data/README.md`](data/README.md). `data/BTC-daily.csv` holds one UTC day
per row. Story time is `America/New_York`.

## Layout

| Path | Contents |
|---|---|
| `src/engine/` | The pure game rules: state, conditions, money, market, time, saves, plan. |
| `src/content/` | The declarative story: prologue and chapter 1. Each slot has variants, each variant three options, each option conditional outcomes. |
| `src/ui/` | The app shell, screens, stage camera and SVG characters and rooms. |
| `src/voice/` | The voice manifest, clip resolver, choice map and player. |
| `tests/` | The vitest suites. |
| `scripts/` | The playtest, the single-file build and the icon generator. |
