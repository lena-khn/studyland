# StudyLand design system

The world is the product; UI floats over it. These rules keep every screen in
the same universe while letting each one have its own corner of the world.
Art rules (outlines, perspective, palette per asset) live in
[ASSET_STYLE_GUIDE.md](ASSET_STYLE_GUIDE.md).

## Direction (Dec 2026 refinement)

Cute, not childish. Neutral warm surfaces carry the UI so the illustrations and
characters are the most colourful things on screen.

- **Palette:** warm cream `--sl-bg #f5f0e6`, paper `--sl-card #fffcf6`, charcoal-green
  text `#2b3a32`, muted sage accent `--sl-accent #4a7757` (white text 5.1:1).
  Supporting hues (pink, sky, butter, lavender, peach) are dusty and low-chroma.
  Terracotta `--sl-terra #bf6e4b` is rare: live status, invitations, unread badges.
  Honey `--sl-yellow-strong` is for points and achievements only.
- **Type:** Bricolage Grotesque Variable (640–700, tight tracking) for titles and the timer, Figtree Variable
  for UI. `bold`/`extrabold`/`black` are remapped to 620/660/700 app-wide.
- **Radii:** control 0.75rem · tile 0.875rem · card 1.125rem · sheet 1.5rem.
- **Buttons:** flat fills, a hairline inner edge and a small press. No 3D edge.
- **Icons:** lucide, 1.75–2.1 stroke, for navigation and controls. Illustrated
  `NavIcon`s are for art moments only.
- **World grades:** `.sl-world-grade` behind content pages, `.tw-afternoon` and
  friends in Town, pull the procedural art toward a calmer palette.
- **Full-screen worlds** (Town, study café) hide the sidebar and top bar and use
  `WorldNav` / `.sl-glass-bar` floating controls.

## Surfaces

Everything that sits on top of the illustrated world is **solid**. No
translucent white, no backdrop blur. Translucent panels turned muddy grey on the
night sky and made text unreadable.

| Class | Use |
| --- | --- |
| `.sl-surface` | Panels and cards: solid `--sl-card`, hairline ring, soft float shadow, `--sl-r-card` radius. `<Card>` uses it. |
| `.sl-hud` | Small solid chips on scenes: counters, toggles, toolbars, the top HUD. |
| `.sl-ctl` | Round icon-only scene controls (40px). `aria-pressed="true"` gives the selected state. |
| `.sl-caption` | One-line helper text placed directly on the world. It gets a soft solid pill so it reads day or night. |

To tint a surface, mix the colour into the card colour rather than lowering its
opacity: `bg-[color-mix(in_srgb,var(--sl-yellow)_35%,var(--sl-card))]`.

## Tokens (`src/styles/index.css`)

Use the named tokens, not raw hex or arbitrary sizes. `cn()` knows all of them
(see `src/lib/tokens.test.ts`), so `text-ink text-lead` keeps both classes.

- **Accent (selected / primary):** `accent` `#278741` (white text 4.54:1, AA),
  `accent-edge` `#1b6331` (3D button edge), `accent-bright` `#38a853`
  (focus ring, decorative only, never under white text), `accent-soft`
  `#e6f5df` (selected rows), `accent-ink` `#1f5e33` (green text on light),
  `accent-wash` `#eef8ea`. Dark mode re-points the same names.
- **Muted text:** `text-muted` `#647068` (4.9:1 on cream).
- **Radii:** `rounded-full` chips · `rounded-control` 1rem (buttons, inputs) ·
  `rounded-tile` 1.25rem (icon tiles, large buttons) · `rounded-card` 1.5rem ·
  `rounded-sheet` 2rem (dialogs, page-level panels) · `rounded-blob`.
- **Type scale:** `text-label` 13px · `text-small` 15px · `text-lead` 17px ·
  `text-title` 22px · `text-display` 32px · `text-hero` 40px · `text-timer`
  80px. Bricolage Grotesque (display) for headings, numbers and labels on art; Figtree for
  body. Page titles use `.sl-world-title`.
- **Spacing:** 4px grid. Page gutters 12px mobile / 24px desktop; 20px between
  panels.
- **Motion:** quick 150ms (hover/press) · base 240ms · gentle 420ms (dialogs) ·
  scene 1.2s. Easings `--ease-out-soft`, `--ease-spring`. Ambient loops are
  slow (4–40s). Nothing bounces forever.

## Reference grammar (Dec 2026, phase 2)

The UI borrows its *control language* from ponpon-mania.com (studied in the
browser; its artwork is not stored in this repo). We take the
grammar, not the content: no characters, art, copy or colours are copied.

- **Ink + cream.** Controls are drawn in ink (`--sl-ink` #1d2320) on warm
  cream. The one primary action is a solid ink pill with cream text.
- **The selection mark.** Selected tabs and nav items wear a 1.5px ink outline
  pill tilted −2…−3° (`.sl-select-mark`), which slides between items with
  `SPRING.settle`. It replaces green fills for "current" everywhere.
- **Heavy lowercase labels.** Buttons, tabs, nav and tooltips use Bricolage
  Grotesque at ~720 weight, lowercase (`.sl-label`; `Button keepCase` opts
  out for names). Body copy stays in Figtree, sentence case.
- **Pop accents.** `--sl-pop-orange/peri/pink/tomato/lime` are flat colour
  fields for stickers, tags and highlights only — never body text, never
  gradients. Sage stays the brand accent; the world art stays the most
  colourful thing on screen.
- **No glass.** `.sl-glass-bar` is solid paper now; nothing uses backdrop blur.
- **Focus ring** is a 2.5px ink outline with 3px offset (sage was < 3:1 on
  cream).

## One brand: the landing's hand, everywhere (Dec 2026, phase 3)

**Audit (landing vs app vs Together, side by side).** The landing drew its world
with a comic *ink pass*: every illustrated shape had a solid `#1d2a24`
contour, titles were ink with a honey (`#ffd23f`) drop, panels were cream paper
with an ink edge and a hard offset shadow, and CTAs were ink-bordered with an
ink drop. None of that reached the app: its art used a faded grey-green line at
85% opacity (or none), panels used soft blurred shadows and hairlines,
selection was a green fill, titles had a soft white glow, onboarding used a
glossy green gradient button on borderless white glass, and Together's commons
art used a faint brown line. Same characters, two different hands.

**The fix is one shared grammar** (all in `src/styles/index.css`, so every page
inherits it):

| piece | what it is | where it's used |
| --- | --- | --- |
| `--sl-outline`, `--sl-line` (2px) | the ink contour | every surface, HUD chip, scene control, glass bar, room frame |
| `--sl-drop` 3·4px / `--sl-drop-sm` 2·3px | hard offset ink shadow (no blur) | the same; buttons grow it on hover and land on it when pressed |
| `--sl-honey` | the highlight colour | title drop, `.sl-mark`, selected tiles/tools/nav (with an ink ring), focus halo in onboarding |
| `svg.sl-inked` (`.sl-inked-fine` = 1.5px) | the landing's ink pass, global | mascots, empty states, page-header cameos, commons, onboarding, world backdrop *features* (not tiled terrain: it would draw seams) |
| `.sl-display` + `.sl-mark` | ink display type with honey drop; one honey-swept word | section headings and editorial titles |
| `.sl-eyebrow` / `.sl-eyebrow-n` | tracked uppercase label with an ink disc | page openers (mirrors the landing's chapter markers) |
| `.sl-sticker` | ink-outlined paper label with a small drop | status tags on room art, invitation stamp |
| `.sl-press` | lift-and-tilt hover, press lands on its shadow | interactive paper cards |
| `.sl-world-title` | ink + honey drop with a cream contour by day; cream + ink contour + ink drop at night (the landing's `.lw-title`) | every `PageHeader` |

Tokens moved to the landing's values: paper `--sl-card #fff8ec`, text
`--sl-text #22312a`, ink `--sl-ink #1d2a24`. Illustration line constants in
`components/illustrations.tsx` and `features/community/art.tsx` are solid ink.

**Rules.** One contour per object: an inked surface's children are *wells*
(`.sl-well`, tinted, no line), never more boxes. Honey is a highlight, never a
fill for body text. Green stays for meaning (owned, success, the onboarding
CTA that continues the landing's green CTA), not for "selected". Dark mode
re-points `--sl-outline` to near-black and mutes honey.

**Intensity by place.** Landing and onboarding: full comic contrast. Together:
editorial paper, muted commons palette, inked art. Content pages (Planner,
Progress, Badges, Shop, Storage, Settings): inked panels over a finer-inked
world. My Land / Town: only the floating controls change; the isometric scene
keeps its own lighting. Focus is untouched by this phase (calm by design and
being reworked separately).

## Brand identity: one logo, one public site (Dec 2026)

**Logo.** There is exactly one: Bao the panda's face in an ink disc, with the
lowercase **studyland** wordmark in Bricolage (semibold, tight tracking). It is
the landing page's logo; the old floating-island cottage mark is retired.

| piece | component | notes |
| --- | --- | --- |
| full logo | `<Logo />` (`src/components/brand.tsx`) | `size` sm/md/lg, `compact` = icon only, `tone="paper"` for dark surfaces, `face` for the blink/grin |
| icon only | `<LogoMark />` | ink disc; gets a paper ring on dark surfaces and in dark mode (`.sl-logo-ring`) |
| site header logo | `<SiteLogoLink />` (`src/components/site/SiteChrome.tsx`) | blinks every ~4 s, grins and tilts on hover |
| favicon, PWA & Apple icons, social preview | `public/icon.svg`, `icon-192/512.png`, `apple-touch-icon.png`, `og-image.png` | generated from the same art by `node tools/brand/build.mjs` (uses the installed Edge/Chrome) |
| auth emails | `supabase/templates/*.html` | paste into Supabase → Authentication → Email templates |

Never redraw the panda, recolour the disc, set the wordmark in capitals or
"StudyLand" camel-case as a logo (the *name* in running text stays
"StudyLand"), or put the logo in a boxed badge. Clear space: half the disc on
every side.

**Public site chrome.** Every public page uses `SiteShell` (landing-style
header with lowercase links and the ink "start" pill, cream paper, the
panda-and-llama footer). The landing renders the same `SiteFooter` with its own
`lw-ink` pass. The previous boxed nav with bright `#58cc02` buttons and the
dark slab footer are gone.

**Legal & info pages** (`src/pages/public/LegalPage.tsx`: privacy, terms,
subscription & cancellation, refunds, guidelines, about & contact) share one
editorial layout: `.sl-eyebrow` + `.sl-display` title, a one-line summary, the
"template" notice as the page's single honey sticky note, a plush panda on a
little hill, a sticker switcher between documents, a sticky "on this page"
list, numbered sections with discs in the green scale, a 44rem reading column
at 17px / 1.75. Policy wording is the operator's and is never edited for
design; the subscription page reuses paragraphs from the terms and refund
policy verbatim. `/contact` redirects to `/about#contact`.

## Motion (`src/lib/motion.ts` ↔ `--sl-dur-*` / `--sl-ease-*`)

| token | value | use |
| --- | --- | --- |
| `DUR.quick` | 150ms | hover, press, colour |
| `DUR.base` | 240ms | veils, small fades |
| `DUR.gentle` | 420ms | panels arriving |
| `DUR.scene` | 1200ms | day/night, scene changes |
| `SPRING.snappy` | 520/38 | switches, toggles, press feedback |
| `SPRING.soft` | 340/30 | popovers, menus, sheets |
| `SPRING.bouncy` | 420/16 | rewards, coins, companions only |
| `SPRING.settle` | 400/34 | layoutId marks, reordering |

Choreography: a press answers within 150ms; arrivals rise 6–12px with
`SPRING.soft` and leave faster than they arrive; only rewards and characters
overshoot; lists stagger 40ms, capped at 320ms total. Every variant in
`motion.ts` (`float`, `sheet`, `veil`, `pop`, `rise`) has an opacity-only twin
used when `useReducedMotion()` is true (settings toggle or OS preference).

## Components (`src/components/ui`)

Every component and state is on the dev gallery at **`/dev/ui`** (DEV builds
only), including the evening-garden dark scope.

- **Button:** `primary` ink pill · `secondary` ink-outlined pill · `ghost`
  outline appears on hover / `aria-pressed` · `leaf` sage · `sun` honey with
  ink outline · `soft` quiet tint (pressed = ink) · `danger` tomato. Hover lifts
  1px with a −1° tilt, press squashes to 96%. Sizes `sm` 36 · `md` 44 · `lg`
  52 · `icon` 44px. `loading` keeps width, shows bouncing `Dots`, sets
  `aria-busy` and stays full-colour. Disabled = 40% + desaturated.
- **Inputs** (`Input`, `Textarea`, `Select`, `SearchField`): cream wells with
  a soft ink hairline; hover darkens it; focus draws the full ink outline plus a
  faint halo; `aria-invalid` turns it tomato. `Field` wires `aria-describedby`
  to its hint/error (second render-prop argument). `SearchField` has a clear
  button and clears on Escape.
- **Toggle:** ink track when on; the knob springs across (`SPRING.snappy`) and
  stretches while pressed. Supports `disabled`.
- **Checkbox:** wraps a real checkbox; ink fill, the tick draws itself.
- **Slider** (`.sl-range`): ink fill to the thumb, cream thumb with ink ring
  that grows on hover and squashes on drag.
- **Tabs:** heavy lowercase words + the sliding tilted selection mark. Roving
  tabindex; ←/→/↑/↓/Home/End move selection.
- **Pill:** rounded-full tags; tones neutral · sage · butter · pink · lav ·
  danger · `ink` (live) · `orange` · `peri`.
- **Popover / Menu / ContextMenu / Tooltip** (`ui/overlay.tsx`): one surface
  (cream paper, hairline, soft drop) that grows from its trigger. Escape closes
  and returns focus; outside click closes. Menu items invert to ink on
  hover/focus (tomato for `danger`), ↑/↓/Home/End move, dividers via
  `divider`. ContextMenu opens at the pointer, or with Shift+F10 / the menu key,
  and stays on screen. Tooltip is a small ink label: 350ms rest on hover,
  instant on keyboard focus, never essential information.
- **Toolbar:** the floating ink bar (`Toolbar`, `Toolbar.Button`,
  `Toolbar.Divider`) with roving focus and pressed tools in cream.
- **Currency:** coin + tabular amount; `delta` shows signed green/tomato change
  with a full spoken label.
- **Notice:** inline info/success/warn/danger block, optional action.
- **Skeleton:** shimmering placeholder; still under Reduce motion. **Kbd** for
  shortcut hints. **Dots** for inline loading.
- **PageHeader:** no container. The white-outlined title is painted straight on
  the world, with an icon tile and **one** short subtitle on a small solid
  caption. An optional mascot cameo peeks over the top edge of the *first panel
  below*. On phones the actions drop to their own row.
- **Modal:** cream sheet; rises on phones, settles in place on larger screens,
  leaves faster than it arrives (`sheet`/`veil` variants). Focus trap, Escape,
  focus returns to the trigger, page scroll is locked while open.
- **EmptyState:** a solid panel with an illustration, a title, one sentence and
  at most one action.
- **Navigation:** sidebar and settings links use the same tilted selection
  mark (shared `layoutId`, so it travels between groups); the phone tab bar
  marks the current place with a tilted ink chip.

- **Task dialog:** progressive disclosure (Hick's law). Title, deadline and a
  three-way priority switch up front; notes, subject, estimate, repeat and
  steps live behind "More details" (opens automatically when editing a task
  that already uses them).
- **Shelf pattern** (`.sl-shop-wall` + `.sl-shelves`): Shop, Badges and Storage
  show items standing on planks instead of a card per item. Swatches appear on
  hover/focus (always visible on touch).

## Layout

- **Shell:** a solid sidebar with **five primary places** (My Land, Focus, Town,
  Together, Shop: big tinted icon tiles, display type, a sliding active pill),
  a quieter secondary list (Planner, Progress, Badges, Storage: small, muted, no
  tiles) and Settings at the foot. Build lives inside My Land; Study Rooms and
  Messages live inside Together. It collapses to an icon rail at ≤1100px. Phones
  get My Land · Focus · Town · Together · More. A floating HUD sits top right
  (level ring + XP, points, theme, notifications, avatar).
- **Scene pages** (My Land, Build, Town) are full-bleed. Floating UI is grouped
  by corner: identity and view at top left, camera at the right edge, primary
  actions in a bottom-centre dock. Secondary scene controls (fullscreen, time of
  day, weather, share) sit behind a "more" button.
  `HouseScene.frameInset` keeps the land clear of docks.
- **Content pages** are capped at 1180px and centred. Each route pans the world
  to its own zone (village, garden, orchard, riverside, plot).
- **Focus** is a full-screen place, not a page (`src/features/focus/scene`).
  See *Focus scenes* below.
- **Shop** is a shop, not a grid of cards: awning, a panda shopkeeper on the
  counter, striped wallpaper and continuous shelves (`.sl-shelves` draws one
  plank per fixed-height grid row) with paper price tags on strings.
- **Badges** reuse the shelf: collected badges glow on a trophy shelf; the rest
  sit in one region sorted closest-first, each wrapped in its own progress ring.

## Peak moments

- **Meet your companion** (onboarding): the chosen buddy is the hero, springing
  in at full size; tiles below are just for switching.
- **Session complete:** a one-time celebration (sunburst, single hop, one
  confetti puff, rewards popping in sequence) that ties points back to the next
  thing on your land. The suggested next step is always a break. No streaks,
  no guilt, no "don't stop now".
- **Petting your companion** on My Land: tap it for a hop and a few hearts.
  Purely affectionate — no reward attached.
- All `motion` animations go through one `MotionConfig` that honours both the OS
  setting and the in-app Reduce motion toggle.
- **Points arrive, not appear:** the HUD balance counts up (800ms ease-out)
  with a floating "+N" chip; the reward toast stars your companion.
  Both are instant under Reduce motion.
- **Build mode is full-screen:** the sidebar hides on `/app/build` so the land
  is the only focal point.
- **Progress** has one hero (today's plant + minutes), three supporting
  numbers and a one-line footnote, replacing eight equal tiles.
- **Stand-alone screens** (auth, 404, maintenance) sit inside the world using
  `<WorldBackdrop>`.

## Class merging

`cn()` runs `tailwind-merge`, configured with StudyLand's token names, so a
later class reliably overrides an earlier one (`<Select className="w-auto">`
beats the default `w-full`). Before this, conflicting utilities were resolved by
CSS source order, which was effectively random.

## Accessibility

- The focus ring lives in `@layer base`, so utilities can override it.
- The Reduce motion setting pauses ambient loops and **skips** entrance
  animations, so nothing stays frozen at opacity 0.
- Small text on the world always gets a solid backing (`.sl-caption`, `.sl-hud`).

## Focus scenes (Dec 2026)

The Focus timer is the reference for the app's art and motion direction.

- **Composition, back to front:** painted SVG backdrop split into parallax
  layers (sky · clouds · far · mid · near) → the 3D companion and its work
  (`Diorama`, react-three-fiber, transparent canvas) → foreground framing →
  the clock → a three-button dock. No cards, no stats on screen.
- **Nine places, one per activity:** four rooms (study, kitchen, bakery,
  parlour) and five outdoor spots (oak, garden, overlook, clearing, lake).
  The space behind the clock (roughly the middle third, top half) is kept
  clear in every place: suns, windows, frames and lamps sit to the sides.
- **Palette:** one `ScenePalette` per day phase (`scene/palette.ts`), built on
  atmospheric perspective — further layers are lighter, bluer and lower in
  contrast. Greens are sage, skies are dusty. The flowers, lamp light and sun
  are the only saturated notes. The same palette drives the 3D light rig.
- **The scene is the progress bar:** each activity grows its piece with the
  session (seeds → blooms, batter → cake, blank canvas → landscape, planks →
  birdhouse with a guest). New pieces arrive with `<Pop>` (spring scale with
  squash & stretch). A 3px hairline under the clock is the only explicit bar.
- **Clock type:** `.sl-clock` — Bricolage Grotesque 300, opsz 96, tabular,
  −0.045em tracking, `clamp(6.2rem, 15vw, 12.5rem)`. Digits change with a short
  rise-and-settle (≈300ms, 3px blur); titles ("Well done", mode names) arrive
  letter by letter with a slight skew (`TitleCard`).
- **Motion budget:** one rAF loop (`usePointerSpring`) writes `--px/--py` for
  parallax and feeds the companion's gaze; clouds `[data-repel]` drift away
  from the cursor and spring back. While focusing, parallax drops to 45% and
  the interface fades after 3.5 still seconds. Ambient loops are 5–120s.
  Focus ↔ break is a colour veil with the mode's name and an iris that opens
  on the new scene. Completion: three hops, the finished piece sparkles, a
  single fall of paper petals, then the summary dialog (3.4s later).
- **Companion:** `Critter` gained a `work` mood (head bowed, paws taking turns)
  and an optional `gaze` ref. Tap it (or use the hidden "Pet" button) for a
  hop and a heart — affection only, no reward.
- **Chrome:** `.fx-bar` (solid, scene-tinted, 12px radius), `.fx-icon`,
  `.fx-panel` (popovers, 18px radius). Mode switching is quiet uppercase words
  with a sliding dot, not a segmented pill. The primary action is the only
  filled, dark element on screen.
- **Reduce motion / low power:** `.fx-still` freezes every ambient loop, the
  pointer spring stops, digits swap instantly and the veil is skipped.
  `isLowPower()` (≤4 cores, ≤4GB, Save-Data) renders at dpr 1 without shadow
  maps.
- **Keys:** Space start/pause · F end · R reset · H hide interface · Esc show.

## My Land & Town: one world (Dec 2026)

My Land, Build mode and the Town map draw the same house with the same engine
(`engine/HouseScene`) and now also stand on the same ground:

- `HouseScene setting="lot"` (My Land, Build) — the player's lot in town
  (`features/land/TownLot.tsx`): Town's grass and cobble patterns, a lighter
  mown lawn for the owned blocks (like "your plot" on the Town map), hedges at
  the back and sides, a white picket fence and gate on the street side, a
  sidewalk with lanterns and a bench, the street, and the neighbours' gardens —
  all built from the Town components (`Tree`, `Bush`, `FlowerPatch`,
  `StreetLight`, `Mailbox`, `ParkBench`) and their pre-rendered sprites. One
  block of open verge on every side is where land expansion is offered.
- `setting="flat"` (Town map plot) — just the lawn under the house.
- `setting="island"` (default) — the old floating plot, kept for the landing
  page and legacy previews only.
- Light: the lot uses Town's grade classes (`tw-grade tw-<phase>`), so a house
  is lit the same at the same hour in both places.
- Construction feedback (HouseScene, any interactive scene): new pieces get a
  one-shot `sl-build-in` (objects: drop + squash + dust puff), `sl-wall-in`
  (rise from the floor), `sl-roof-in` (settle), `sl-floor-in` (fade up). The
  selected object lifts (`sl-lifted`) over a breathing ring. All off with
  Reduce motion.
- HUD: one glass system (`sl-glass-bar`). My Land keeps the camera on the right
  edge and everything else behind "More"; Inside/Outside, floors and walls live
  in the bottom land dock next to Build / Grow land / Paint.

## Together: the commons (Dec 2026)

- Opens on `features/community/Commons.tsx`: an original illustration of the
  town commons with **your own avatar and companion** at a long study table and
  empty chairs — no stand-in people. Layered parallax and springy details use the
  landing page's pointer field (`data-fx`), the title rises out of a mask
  (`RisingTitle`) and the picture opens with an elliptical reveal.
- The page is one cream paper sheet over the sky; sections are typographic
  (display headings, no boxed cards); section nav is a pill with a spring
  indicator.
- Rooms home order: invitations → Live now (one featured room large, the rest as
  tiles; previews draw the real people in the room from `rooms.people`) →
  "Pull up a chair" (start a session / invite a friend / join by link) → friends
  around → your / open / public rooms → around the commons.
- Every room is the one shared study café (`/app/study/:id`). "Invite a friend"
  sends real server invitations right after the room is created; arriving with
  `?invite=1` opens the room's Invite dialog.
