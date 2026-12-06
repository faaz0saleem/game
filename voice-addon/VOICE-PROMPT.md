# Add character voices to the current game

Continue the game in this repository. Add spoken dialogue to the existing prologue, choice and result screens. The player still chooses by tapping. The selected version of Miles speaks the authored line aloud while matching subtitles appear. Use the actual game engine and scene IDs already in the project.

## Use the supplied First Friday audio

The folder beside this prompt contains voice-lines.json and clips/. The MP3 files are locally synthesized temporary performances for a playable prototype. Import them as game assets. During import, resolve clip paths relative to the manifest so they work at the app root, in a subdirectory and in the web portal build. The manifest has four parts.

| Field | How to use it |
|---|---|
| lines | Each stable line ID maps to its speaker, voice, exact subtitle, MP3 path and approximate duration. Use actual playback events to move the character’s mouth. Thoughts use the adult inner voice with the character’s mouth still. |
| opening | Play each line at its named existing story beat. Let the two knocks, the mirror reaction and Mom noticing his hands have some silence. The nine cues belong to different moments. |
| choices | Maps the 49 authored opening option entries to their slot, variant, readable choice label and selected line IDs. Connect these to the project’s stable option IDs once during integration. Empty line arrays mark quiet actions. Some rows apply to both variants of the same scene. |
| replies | These six extra reactions have explicit conditions. Select one only when the corresponding result actually occurred. Use the engine’s resolved result and flag values. |

If the current build uses different wording for an equivalent action, map by meaning. Keep the displayed subtitle verbatim with the clip. For a genuinely different spoken line, give it a new ID and keep displaying its own dialogue until it has its own take. Extend new chapters with the same scheme; add teen and adult speaking voices when Miles reaches those ages.

## Playback behavior

1. In the existing Start or Resume interaction, allow the player to enable sound. Give the game a persistent **Voices** toggle and keep subtitles available. Use original audio files for production delivery so phone, web and store builds can play the same performance with no speech service at runtime.
2. Start each selected line from its existing dialogue beat. Show the speaker name and subtitle immediately. A deliberate choice of “Tell Dad about 2026” plays “Dad, yesterday I was twenty-four. I know how that sounds.” The four-word hunch beneath the button stays in the choice UI.
3. Allow one line at a time. **Continue** must work instantly during speech. **Replay line** plays only the current audio. Mute, navigation, skipping, moving the app to the background and platform pause must stop or suspend audio and any subsequent queued reply. Respect existing portal mute and pause signals when integrated. Clear stale audio callbacks so a skipped conversation cannot start speaking on the next screen.
4. Commit the story decision once through its existing reducer or save path. Audio callbacks control presentation only. If a clip is absent or playback is blocked, keep its subtitle visible and the story usable. After reload, restore the existing result silently, with an explicit Replay button. [Browser playback behavior](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play)
5. Ship the first chapter’s audio with the first playable build and include it in the app’s existing offline cache. Load later chapters in small packs. Finishing or replaying speech must never be a prerequisite for opening analytics, advancing the story or earning a stat change.

## Verify before handing the game back

- Tap each of the three first moves from a fresh save and confirm each plays its own line. Check the quiet star-map action too.
- Try the approved and declined bank routes. Only the actual parent's matching response should play. Skip during the first line of a two-line exchange and confirm the later reply stays silent.
- Try mute, unmute, replay, a missing clip, offline resume after a first load, and a reload on the purchase receipt. Verify one purchase and one trust change wherever the original rules award them.
- Inspect the mobile layout with captions and large text. Run the existing build and relevant tests and report the scenes you wired and the devices or browsers you actually checked.

## Replacing the temporary cast

To upgrade a line, record a new performance of its subtitle, or render a voice cleared for use in your game, then replace that line’s MP3. Keep the stable ID and update the asset-cache version so existing players get the new take. Store the original recording master outside the shipped game. These temp voices were rendered with Carnegie Mellon University’s Flite speech synthesizer using FFmpeg. [Flite](https://github.com/festvox/flite) · [FFmpeg voice synthesis documentation](https://ffmpeg.org/ffmpeg-filters.html#flite)
