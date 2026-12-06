# StudyLand design system

The world is the product; UI floats over it. These rules keep every screen in
the same universe while letting each one have its own corner of the world.
Art rules (outlines, perspective, palette per asset) live in
[ASSET_STYLE_GUIDE.md](ASSET_STYLE_GUIDE.md).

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

- **Colour:** `--sl-*` variables, exposed to Tailwind as `bg-card`, `text-ink`,
  `text-muted`, `bg-mint`, `bg-butter`, etc. The selected/active state is green
  `#38a853` with an inset `#22733a` edge. Soft selected rows use `#e6f5df` with
  `#1f5e33` text.
- **Radii:** chip `999px` · control `--sl-r-control` (1rem) · card `--sl-r-card`
  (1.5rem) · sheet/dialog/large panel `--sl-r-sheet` (2rem).
- **Spacing:** 4px grid. Page gutters are 12px on mobile and 24px on desktop.
  Gaps between panels are 20px.
- **Type:** Fredoka (display) for headings, timers and labels on art. Nunito
  for body text. Page titles use `.sl-world-title` (coral with a white outline)
  and stay left-aligned inside headers.
- **Motion:** quick 150ms (hover/press) · base 240ms (tabs, toggles) · gentle
  420ms (dialogs, panels) · scene 1.2s (camera, day/night). The easings are
  `--sl-ease-out` and `--sl-ease-spring`. Ambient loops are slow (4–40s).
  Nothing bounces forever.

## Components (`src/components/ui`)

- **Button:** chunky 3D edge that presses down. `primary` is green, `secondary`
  is white, `soft` is a quiet tint, `sun` is butter, `danger` is rose. Labels
  never wrap.
- **Inputs:** 2px line border. On focus they get a green border plus a 4px soft
  green halo, not an outline box. `Select` draws its own chevron.
- **Tabs:** solid HUD pill. The active tab is solid green.
- **PageHeader:** no container. The white-outlined title is painted straight on
  the world, with an icon tile and **one** short subtitle on a small solid
  caption. An optional mascot cameo peeks over the top edge of the *first panel
  below* (its body is clipped so it reads as standing behind it). Don't put
  paragraphs in it.
- **Modal:** solid cream sheet with a fade-in backdrop and a rise-in sheet. The
  entrance is skipped under Reduce motion.
- **EmptyState:** a solid panel with an illustration, a title, one sentence and
  at most one action.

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
- **Focus** is the exception: no sidebar, no HUD, no bottom bar — one quiet
  "My Land" link, one ring, one big timer, one primary action. Extras shrink to
  Sounds + Fullscreen while a session runs and fade until reached for. By day
  it's a cream room; at night it's a dim room lit by a warm lamp glow (a nested
  `.dark` scope — `.dark` re-points Tailwind's `--color-*` tokens so this works).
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
