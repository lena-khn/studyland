# Asset license manifest

| Asset | Source | License |
| --- | --- | --- |
| All house pieces: floors, walls, fences, railings, doors, windows, roofs, stairs (`src/assets/structure.tsx`) | Original, drawn procedurally in SVG for StudyLand | Project-owned |
| ~70 furniture, plant, lighting, rug, wall-décor and garden illustrations (`src/assets/furniture.tsx`) | Original, procedural SVG | Project-owned |
| Companion family, 14 species: panda, llama, bunny, cat, capybara, duckling, bear, fox, frog, hamster, penguin, dog, star, cloud. Includes 16 moods and activity props (`src/assets/critters.tsx`) | Original SVG drawn for StudyLand in 2026-12 (see "Character research" below) | Project-owned |
| Layered human avatar: hair, skin, expressions, tops, bottoms, dresses, shoes, hats, glasses, bags, accessories, 15 poses (`src/assets/characters.tsx`) | Original SVG | Project-owned |
| 19 achievement badges (`src/game/achievements.tsx`) | Original SVG | Project-owned |
| Town civic buildings, cottages, trees, street lights, benches, fountain, bridges, train, beach props (`src/features/town/art.tsx`) and the architectural drawing kit: windows, doors, shingled roofs, dormers, domes, signage pictograms, garlands (`src/features/town/artKit.tsx`) | Original, procedural SVG drawn for StudyLand (no third-party packs used) | Project-owned |
| Town ground: cobbled roads, creek banks, shoreline (`src/features/town/TownWorld.tsx`) | Original SVG | Project-owned |
| Study café: room shell, windows and outdoor views, tables, chairs, counter, pendant and table lamps, table props, light and weather effects (`src/features/studyroom/cafe/CafeArt.tsx`), reaction glyphs (`src/features/studyroom/reactions.tsx`), seated/back-view avatar poses (`src/assets/characters.tsx`) | Original procedural SVG drawn for StudyLand in 2026-12. The supplied café reference image was used only for atmosphere and composition; nothing was traced or copied | Project-owned |
| Llama and panda mascots, reading/cocoa vignettes (`src/world/mascots.tsx`) | Original SVG, drawn to match the owner's onboarding designs | Project-owned |
| Parallax world panorama: meadow, flower garden, forest path, riverside, village, orchard, building plot, skies (`src/world/WorldScene.tsx`) | Original procedural SVG | Project-owned |
| Logo, Study Point coin, XP leaf, app icon (`src/components/brand.tsx`, `public/icon.svg`) | Original SVG | Project-owned |
| Ambient sounds (`src/lib/audio.ts`) | Synthesised live with the Web Audio API; no recordings | Project-owned |
| Nunito Variable font (`@fontsource-variable/nunito`) | Google Fonts via Fontsource | SIL Open Font License 1.1 |
| Lucide icons (`lucide-react`) | lucide.dev | ISC |

| **Rendered world sprites** (`public/sprites/**`, 78 PNGs): 10 civic buildings, 6 home designs, 3 construction stages, 9 tree species, bushes, rocks, lanterns, benches, market stalls, carts, windmill + sails, watermill, the 16-item "Village Garden" catalog collection, and the study café's barista counter, sofa, armchairs, coffee and side tables, bench, bookcases, potted plants, floor lamp, radio, coffee machine and coat rack (`public/sprites/cafe/`) | Rendered in-house by `tools/sprites/render.mjs` from **Kenney "Fantasy Town Kit" 2.0** (https://kenney.nl/assets/fantasy-town-kit), **Kenney "Nature Kit"** (https://kenney.nl/assets/nature-kit) and **Kenney "Furniture Kit"** (https://kenney.nl/assets/furniture-kit), all by Kenney (www.kenney.nl). Buildings are original StudyLand compositions of the kit's modular pieces; all colours are remapped to the StudyLand palette | **CC0 1.0** (public domain dedication). Commercial use, modification and redistribution allowed; attribution not required. We credit Kenney anyway. |

No scraped images or paid assets are included. Third-party art is limited to the CC0 Kenney kits above; the raw kits are **not** committed (they're re-downloadable from the URLs above), only our rendered, recoloured sprites. The reference images supplied during design were used **only as art direction** (palette, isometric cutaway composition, mood). No part of them was traced or copied.

**Replacing art later:** register hand-made PNG/WebP/SVG files in `IMAGE_OVERRIDES` in `src/assets/registry.tsx`, and add a row here for each new asset with its source and license.

## 3D doll family (2026-12)

| Asset | Source | License |
| --- | --- | --- |
| 3D avatar dolls: head sculpt, 8 hair sculpts, 4 eye styles, 6 mouths, ears, blush, dress/top/hoodie/sweater/cardigan/overalls/pajama bodies, trousers/shorts/skirts, 4 shoe styles, 5 hats, 3 glasses, headphones, bow, flower, sprout, scarf, 3 bags (`src/features/doll/geom.ts`, `parts.ts`, `Doll.tsx`) | Original. Every part is generated in code (sculpted surface functions, lathes, tapered tubes, face-projected patches); no model files | Project-owned |
| Shared rig, 16 poses and 8 expressions (`src/features/doll/rig.ts`) | Original procedural animation, written for chibi proportions | Project-owned |
| 3D companions: panda, llama, bunny, cat, bear, capybara, duck, frog, fox, hamster (+ dog, penguin) (`src/features/doll/Critter.tsx`) | Original, generated in code in the same style as the dolls | Project-owned |
| Held and table props: pencil, mug, book, watering can, pan, hammer, laptop, notebook (`src/features/doll/props3d.tsx`) | Original, generated in code | Project-owned |
| Studio lighting environment | three.js `RoomEnvironment`, generated at runtime (no HDR download) | MIT (three.js) |
| `three`, `@react-three/fiber`, `@react-three/drei` | npm | MIT |

The owner's 3D vinyl-doll reference image set the proportions, materials and face layout. It was used as art direction only; no part of it is in the repo. Blender isn't installed on the build machine. Sketchfab, Fab, Mixamo and the Unity Asset Store need an account login to download, so the owner chose original characters built in code: one consistent style, no license risk, and one shared skeleton for every outfit. No third-party model or animation files were downloaded.

## Character research (2026-12)

Before drawing the companion family and the avatar wardrobe, we checked these sources for free assets licensed for commercial use. **Nothing was downloaded and no third-party file is in the repo.**

| Source looked at | What it offers | Why it wasn't used |
| --- | --- | --- |
| itch.io: "BITTI" and "Kawaii Cute Pets" packs | Cute animal sprites | Paid, and the listings say the art is AI-assisted. The brief rules out inconsistent AI art. |
| itch.io: "Snug" | One hand-drawn animated creature | Paid ($5). It is a single species, so it couldn't cover a family of 10+. |
| itch.io: paper-doll / modular character kits | Layered human sprites | The free ones we found are pixel art, which the brief excludes. |
| Kenney.nl (CC0) | Animal and character packs | Geometric, block-style animals with no capybara, llama or hamster. They don't match the art direction. |
| OpenGameArt | Mixed licenses and styles | No consistent kawaii family that covers the required species. |
| Craftpix (free section) | 2D characters | Free items are human RPG/platformer sprites, not cute animals. Their license also restricts redistribution of the source files. |
| Rive community (CC BY) | Animated characters | Different creators in different styles, and each file needs separate attribution. Not one family. |
| LottieFiles (Lottie Simple License) | Animated animals | Same problem: mixed styles, single animations rather than modular characters. |
| Storyset / Freepik / SVGRepo | Flat illustrations and icons | Attribution required (Freepik/Storyset), and the terms limit redistribution inside an app bundle. They are icons or scenes, not animatable characters. |

Since no free, commercially licensed source covered the brief in one consistent style, the characters were drawn from scratch, as the brief allows. The reference apps (Finch, Usagi Shima, Cats & Soup, Pocket Love, Tsuki's Odyssey) informed only the general art direction: rounded bodies, small limbs and expressive faces. No character, shape or palette was copied from them.

**Possible paid upgrades.** These are not purchased and need the owner's approval: "Snug" ($5, one creature) and "Kawaii Cute Pets" (AI-assisted). Neither covers the full species list.

## World asset research (2026-12)

Goal: Township-level environment polish without copying any game's art. Requirements: free for commercial use, one consistent style across buildings, nature, props and decor, and a projection we can match to the 64×32 px engine grid.

| Source | Checked | Verdict |
| --- | --- | --- |
| **Kenney.nl** — Fantasy Town Kit (160 models), Nature Kit (330), Furniture Kit, City Kit Suburban | Pages, previews and `License.txt` inspected; two kits downloaded | **Used.** CC0, one consistent stylised low-poly style, modular walls/roofs/doors/windows (ideal for original buildings and construction stages), OBJ files with flat palette colours that we can recolour. The Furniture Kit is used for the study café's free-standing decor and upholstered seating (barista counter, sofa, armchairs, bookcases, plants, lamps), recoloured to the café palette; tables, wooden chairs and stools stay SVG because they need per-seat layering around the person sitting on them. |
| Quaternius.com (Medieval Village MegaKit, Stylized Nature MegaKit, Ultimate House Interior) | Pack list inspected | Not used *yet*: CC0 and good quality, but a different (textured, more detailed) style — mixing it with Kenney would violate "one art direction". A good candidate if the world is ever re-rendered in that style wholesale. |
| Poly Haven | Known catalogue | CC0, but photoreal textures/HDRIs/models — excluded by the "no realistic" rule. |
| poly.pizza | Known catalogue | Mixed CC0 / CC-BY per model by many authors → inconsistent styles and per-model attribution. |
| itch.io free isometric / cozy tags, OpenGameArt, CraftPix freebies, GameArt2D, GameDevMarket free section, CGTrader free, Sketchfab | Prior research (see "Character research") + known licences | Mostly pixel art, mixed licences (CC-BY-SA, non-commercial, "no redistribution of source files") or single packs that cover only a slice of the brief in one style. |
| Freepik, SVGRepo, Rive community, LottieFiles | Prior research | Attribution/redistribution terms per asset, flat-illustration or single-animation assets — not modular game art. |

**Why render instead of using 2D packs:** no free 2D isometric pack covers buildings, nature, props and decor in one style at our grid. Rendering CC0 3D kits with one fixed camera, light and palette (the brief's §4 approach, done with a dependency-free Node rasteriser because Blender isn't installed) gives consistent perspective, lighting, shadows and scale by construction.

**Re-rendering:** download the two kits from the URLs above into a folder outside the repo (one sub-folder per kit, unzipped to `x/`), then run `node tools/sprites/render.mjs <that-folder> [name-filter]`. See `tools/sprites/README.md`.
