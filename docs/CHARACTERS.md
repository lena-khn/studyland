# Characters

All characters are original SVG drawn in code, so there are no image files to load. See
[ASSET_LICENSES.md](ASSET_LICENSES.md) for the research behind this choice.

## Companions: `src/assets/critters.tsx`

| Export | Use |
| --- | --- |
| `Critter({ kind, mood, color?, accessory? })` | Raw `<g>`, feet at the origin, about 190 units tall. |
| `CritterArt({ kind, mood, size, … })` | Standalone `<svg>` (viewBox `-96 -262 192 274`). Used for loading screens and pickers. |
| `Companion` / `CompanionPortrait` in `characters.tsx` | Wrappers that keep the older small frames working (rooms, town, focus, onboarding). |

**Species (14):** panda, llama, bunny, cat, capybara, duckling, bear, fox, frog,
hamster, penguin, dog, star, cloud. Each species is one entry in `SPECS` with
its palette and snack, plus its ears, face markings, nose, tail and head item.
The body, eyes, arms and props are shared by all species.

**Moods (16), each with its own animation:**

| Mood | What happens | Where it's used |
| --- | --- | --- |
| idle | breathing, blinking | everywhere by default |
| walk | bouncing step | loading screens |
| wave | waving arm | onboarding greeting |
| happy / cheer | hop, hearts / arms up, sparkles | session complete, achievements |
| focus / read | head tilted, book with page turns | Focus timer (studying/reading) |
| cook / garden / build / paint | pot with steam / watering can and sprout / hammer and planks / palette and easel | Focus timer, matched to the chosen activity |
| eat | munching its species snack | snack time on the Companions page |
| break | holding a mug with steam | short breaks, rooms when the owner is on a break |
| sleep / wake | nodding with Zzz / yawn and stretch | long breaks |
| play | tossing a ball | Companions page |

**Accessories:** `scarf`, `hat` and `bow` are stored in the saved companion
(`accessory`).

## Avatar: `src/assets/characters.tsx`

`Avatar({ cfg, pose, scale?, snack?, facing? })` is built from independent
layers, drawn back to front: bag back, legs and bottoms, shoes, top, arms and
pose prop, head, hair, glasses, hat, accessory. `facing: 'left'` mirrors the
figure for walking in the other direction.

`AvatarConfig` has these optional layer fields: `bottom`, `bottomColor`, `shoes`,
`shoeColor`, `hat`, `hatColor`, `glasses`, `bag`, `bagColor`. Avatars saved
before these fields existed render unchanged, because `wornHat()` and
`wornGlasses()` read the old single `accessory` slot (beanie, glasses) as
layers. No database migration was needed; the avatar is opaque jsonb.

**Poses (15):** stand, walk, wave, cheer, play, read, study, eat, cook, garden,
build, paint, sit, sleep, wake.

## Motion rules

* CSS classes `m-*` and `c-*` in `src/styles/index.css` animate an inner `<g>`
  with `transform-box: fill-box`. The CSS transform would replace an SVG
  `transform` attribute, so they are never put on the same element.
* All loops are slow (2–6 s) and stop under `prefers-reduced-motion` or the
  in-app `.reduce-motion` setting.
* Reactions stay gentle. Companions never look sad or disappointed about a
  missed session. Breaks show rest, and finished sessions show cheering.
