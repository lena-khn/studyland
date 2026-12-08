# Sound credits

**Every timer and notification sound in StudyLand is synthesised in the browser
with the Web Audio API. No recordings or third-party audio files are shipped or
downloaded, so there are no third-party licences to credit.**

The ambient mixer (`src/lib/audio.ts`: rain, café, birds…) was already
procedural; the new cues follow the same approach.

## Why procedural, not downloaded

The brief allowed free, commercially licensed sounds (freesound.org CC0/CC-BY,
Pixabay, Mixkit, Kenney), with a licence check per file. They weren't used:

- this build ran without permission to download files, and every sound would
  have needed its own licence check before it could ship;
- six sound themes × nine cues would have meant about 54 files to source and
  credit, while synthesis gives every theme the same phrases on a different
  instrument, at no download cost;
- synthesised cues can be stopped instantly (Mute all) and never clip.

If recorded sounds are added later, list each one here with its title, author,
source URL, licence (e.g. CC0 1.0, CC BY 4.0, Pixabay Content License) and the
date it was checked. CC-BY files also need the author credited in the app's
About page.

## What's synthesised (`src/lib/sfx.ts`)

| Cue | Character | Notes (semitones above the theme's root) |
| --- | --- | --- |
| Focus start | soft chime | 7, 12 |
| Pause | gentle click | filtered-noise tick and a short sine |
| Resume | subtle confirm | 5, 12, quiet and short |
| Focus complete | completion melody (selectable) | Bloom: 0 4 7 12 16 · Lullaby · Sparkle · Bell tower · Silent |
| Break start | calm | 7 4 0, a fourth lower, slow |
| Break complete | gentle bell (selectable) | Bell tower: 12 7 0 by default |
| Study Points | reward | 12 16 19 24, quick |
| Invitation | friendly ping | 7, 14 |
| Someone joins | soft single note | 9 |

Themes are the instrument the notes are played on:

- **Soft chimes**: sine with a 2.76× partial, long decay
- **Cozy bells**: six inharmonic partials
- **Wooden**: marimba-style sine and 4× partial, very short
- **Nature**: water-drop pluck sliding into a whistled note with vibrato
- **Gentle piano**: triangle and sines through a closing low-pass
- **Minimal**: a pure sine, short

A compressor on the master bus keeps stacked notes from getting harsh.
