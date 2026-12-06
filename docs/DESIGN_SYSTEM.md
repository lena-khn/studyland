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
  80px. Fredoka (display) for headings, numbers and labels on art; Nunito for
  body. Page titles use `.sl-world-title`.
- **Spacing:** 4px grid. Page gutters 12px mobile / 24px desktop; 20px between
  panels.
- **Motion:** quick 150ms (hover/press) · base 240ms · gentle 420ms (dialogs) ·
  scene 1.2s. Easings `--ease-out-soft`, `--ease-spring`. Ambient loops are
  slow (4–40s). Nothing bounces forever.

## Components (`src/components/ui`)

- **Button:** chunky 3D edge (`accent-edge`) that lifts 1px on hover and
  presses 3px down on click. `primary` green, `secondary` white, `soft` quiet
  tint, `sun` butter, `danger` rose. Sizes `sm` 36px · `md` 44px · `lg` 56px ·
  `icon` 44px (all touch-safe). `loading` keeps the width, shows a spinner and
  sets `aria-busy`. Disabled = 45% opacity + desaturated. Labels never wrap.
- **Inputs:** 2px line border. On focus they get a green border plus a 4px soft
  green halo, not an outline box. `Select` draws its own chevron.
- **Tabs:** solid HUD pill. The active tab is solid green.
- **PageHeader:** no container. The white-outlined title is painted straight on
  the world, with an icon tile and **one** short subtitle on a small solid
  caption. An optional mascot cameo peeks over the top edge of the *first panel
  below* (its body is clipped so it reads as standing behind it). Don't put
  paragraphs in it. On phones the actions drop to their own row; the title
  block never shrinks below 18rem on larger screens.
- **Modal:** solid cream sheet with a fade-in backdrop and a rise-in sheet. The
  entrance is skipped under Reduce motion.
- **EmptyState:** a solid panel with an illustration, a title, one sentence and
  at most one action.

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
