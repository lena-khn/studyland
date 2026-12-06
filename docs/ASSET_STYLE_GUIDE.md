# StudyLand asset style guide

Every illustration in StudyLand — house pieces, furniture, characters, town
buildings, UI icons and backdrops — follows these rules so the world reads as
one hand-crafted universe. New assets must follow them; reviews check against
this page.

## 1. Art direction in one sentence

*A sunny storybook garden in miniature:* rounded, chunky shapes; bright but
soft colors; a warm, slightly dark outline that is tinted (never black); one
clean highlight per surface; light from the upper-left; small storytelling
details (a mug on the desk, a sleeping cat, a sprout on the windowsill).

## 2. Camera & grid

| Rule | Value |
| --- | --- |
| Projection | 2:1 dimetric ("isometric"), camera looking from the front-left/front-right corner |
| Tile footprint on screen | 64 × 32 px (`HALF_W = 32`, `HALF_H = 16` in `src/engine/iso.ts`) |
| Logical tile drawing space | 32 × 32 local px (`Top` / `FaceX` / `FaceY` matrices) |
| Wall height | 96 px (`WALL_H`), floor slab 10 px, storey = 106 px |
| Land block (expansion unit) | 2 × 2 tiles |
| Object anchor | back corner of the footprint at floor height (tile `0,0`, `z = 0`) |
| Character anchor | feet at `(0,0)`, standing on the tile centre |

Never draw objects in a different perspective (no front-on furniture in the
world, no top-down plants). Thumbnails reuse the world art, framed.

## 3. Scale

| Thing | Size |
| --- | --- |
| Human avatar standing | ~58 px tall (≈ 0.6 wall height) — chibi, head ≈ 45% of height |
| Companion animals | 22–30 px tall; head ≈ 55% of height |
| Desk / table top | 34–38 px above floor |
| Chair seat | 18–20 px; back 38–44 px |
| Bed | 1×2 tiles, mattress top ≈ 22 px |
| Door | 70 px tall in a 96 px wall; window sill at 34 px |
| Tree (garden) | 1 tile, 90–110 px tall |

## 4. Line, light & shadow

* **Outline:** 1 px at the 64 px tile scale, color = the fill darkened toward
  warm brown (`shade(fill, -0.45)`), 70% opacity. UI icons: 1.6 px, ink
  `#39473e` at 85%. Never pure black, never a uniform grey.
* **Light** comes from the upper-left. Top faces lightest (`shade(+0.22)`),
  the left/front (+y) face is the base color, the right (+x) face is darker
  (`shade(-0.14)`).
* **One highlight** per major surface: a short white stroke or lighter shape at
  ~45–70% opacity along the upper-left edge. No glossy gradients.
* **Contact shadows:** soft ellipses, `#2f4a3a` at 10–14%, directly under
  objects and characters (light is high, so shadows are short and centred).
* **Ambient occlusion:** a faint darker band (8–10%) where walls meet floors.

## 5. Color

Use the product palette (see `src/styles/index.css`). Assets may go one step
more saturated than UI surfaces so the world feels sunny:

| Role | Colors |
| --- | --- |
| Grass | `#9ddc7f` top, `#86cf6c` alt stripe, soil sides `#d9a66f` / `#c08955` |
| Wood | honey `#e0ad7c`, walnut `#b98458`, pale birch `#f1d6b0` |
| Fabrics | pink `#f7a7bf`, mint `#a8dcb6`, sky `#9fd3f0`, butter `#ffd86b`, lilac `#c6b3f2`, peach `#ffbf98` |
| Accents | cherry `#ef6f86`, leaf `#57ad82`, gold `#f2bd4b` |
| Ink (eyes, outlines in UI) | `#39473e` |

Each object uses **at most three hues** plus wood/neutral. Color variants
swap the main fabric/paint hue only.

## 6. Texture

Flat color with *illustrative* texture only: plank seams, stitched cushion
lines, leaf veins, brick courses, wallpaper motifs. Texture strokes are the
outline color at 25–45% opacity. No noise, photos or gradients beyond the
shared sky/backdrop gradients.

## 7. Characters

Full reference: [CHARACTERS.md](CHARACTERS.md).

* Chibi proportions: big round head, small rounded body, stubby limbs.
* **No outlines.** Flat soft fills with one step of shading, made by a slightly
  darker copy of the shape offset down-right. One soft highlight per head.
* Eyes: small glossy dark ovals with two catch-lights. Cheeks are rosy
  `#f79f9c`. Ink is `#3a2b28`, never pure black.
* Every companion shares one skeleton (about 190 units tall, origin at the feet).
  Species differ only in ears, face markings, nose, tail, palette and an
  optional head item, which keeps the family consistent.
* Companion moods: `idle happy focus break sleep cheer walk wake eat read wave
  play cook garden build paint`. Avatar poses: `stand walk wave cheer play read
  study eat cook garden build paint sit sleep wake`.
* Animation uses lightweight CSS transforms on SVG groups, with no sprite
  sheets. If raster sprite sheets are added later, use 64 × 64 px frames at
  8 fps, with feet on the bottom-centre pixel and one WebP atlas per character.

## 8. Animation

Subtle and slow: sway 3–6 s, bob 3 s, breathe 3.6 s, blink every ~4.5 s,
creatures 11–40 s loops. Everything flying carries `.sl-ambient` (hidden
during focus sessions). All loops stop under reduced motion.

## 8b. Rendered world sprites

The town's buildings, homes, nature and props, plus the "Village Garden"
catalog items, are **pre-rendered sprites** (`public/sprites/**`), produced by
`tools/sprites/render.mjs` from CC0 Kenney kits. They follow the same rules as
the SVG art by construction:

| Rule | How the renderer enforces it |
| --- | --- |
| Projection | 2:1 dimetric orthographic camera; 1 tile = 64×32 px at 1×, heights 39.2 px per tile-unit (true foreshortening). Garden items use `vscale: 1.2` to sit with the taller house-engine furniture. |
| Light | One directional light from the upper-left/front: top faces lightest, +y (left-front) face base, +x (right-front) face ≈ 20% darker; soft sky fill; ground-contact AO. |
| Shadows | Every sprite casts a soft, blurred ground shadow (`#2f4a3a`, 20–26%) in the same direction. Never mirror a sprite to vary it — that would flip its shadow. |
| Colour | Every source colour is mapped to a StudyLand family (roof, wall, wood, stone, leaf…) in `tools/sprites/palette.mjs`; scenes choose per-building roof/wall tints. Gradients from the kit atlas are kept to ±4% lightness so nothing looks plastic. |
| Resolution | Rendered at 2× (3× supersampled) and drawn at 1×, so they stay crisp on retina and when zoomed. |
| Anchor | The manifest (`src/assets/sprites/manifest.json`) stores each sprite's size and the screen position of grid point (0,0,0) — the footprint's back corner, the same anchor as procedural furniture. Use `<Sprite name x y />`. |
| Animation | Animate on an inner `<g>` (`className` prop) — never on the element carrying the SVG `transform`. In-plane motion (windmill sails) uses `<FaceSprite>`, a flat render projected onto the wall plane so rotation stays in perspective. |

Buildings are original StudyLand compositions (no copied game buildings):
each civic building and home is designed in `tools/sprites/scenes.mjs` from
the kit's modular walls, doors, windows, roofs and props.

### Roads & terrain (town)

* Roads, lanes, footpaths and boardwalks are smooth Catmull-Rom curves in
  `src/features/town/roads.ts` (grid units). Draw them with `topPath()`; keep
  every creek crossing on a bridge row (`AVENUES`). Roads are visual only:
  walkability still comes from `tileKind` in `pathing.ts`.
* Ranks: cobbled road (kerb plus soft grass halo) > gravel lane > stepping-stone
  footpath > plank boardwalk. Junctions get a round cobbled apron.
* Scenery placement uses `roadClearance()`, and street lamps come from
  `lampSpots()` (alternating kerb sides), so nothing sits on a curve.
* Townsfolk walk the same curves with CSS `offset-path` (`screenPath()`), set on
  an inner `<g>`.
* Terrain variety is seeded (`seeded(20261206)`): grass patches, meadows,
  corner mounds, a meandering creek inside its channel with pebbles and reeds,
  and a wavy shoreline.

## 9. Naming & files

* Catalog ids: `kebab-case`, category prefix for structure (`floor-*`,
  `wall-*`, `roof-*`, `path-*`, `door-*`, `window-*`).
* Procedural renderers live in `src/assets/{structure,furniture,characters}.tsx`,
  keyed by catalog id.
* Raster/hand-drawn replacements go in `public/assets/<category>/<id>.webp`
  (or `.svg`) and are registered in `IMAGE_OVERRIDES`
  (`src/assets/registry.tsx`) with their anchor point — the game logic never
  changes when art is swapped.
* Every third-party file gets a row in `docs/ASSET_LICENSES.md` **before** it
  is committed.

## 10. Quality checklist (per asset)

- [ ] Correct projection and anchor; sits on the grid without floating.
- [ ] Outline tinted from the fill, 1 px; one highlight; contact shadow.
- [ ] ≤ 3 hues + wood/neutral; reads clearly at 64 px thumbnail size.
- [ ] Silhouette is recognisable in solid black.
- [ ] Has at least one small storytelling detail.
- [ ] Looks right in both rotations and every color variant.
