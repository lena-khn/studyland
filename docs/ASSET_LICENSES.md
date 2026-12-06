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
| Llama and panda mascots, reading/cocoa vignettes (`src/world/mascots.tsx`) | Original SVG, drawn to match the owner's onboarding designs | Project-owned |
| Parallax world panorama: meadow, flower garden, forest path, riverside, village, orchard, building plot, skies (`src/world/WorldScene.tsx`) | Original procedural SVG | Project-owned |
| Logo, Study Point coin, XP leaf, app icon (`src/components/brand.tsx`, `public/icon.svg`) | Original SVG | Project-owned |
| Ambient sounds (`src/lib/audio.ts`) | Synthesised live with the Web Audio API; no recordings | Project-owned |
| Nunito Variable font (`@fontsource-variable/nunito`) | Google Fonts via Fontsource | SIL Open Font License 1.1 |
| Lucide icons (`lucide-react`) | lucide.dev | ISC |

No third-party game art, scraped images or paid assets are included. The reference images supplied during design were used **only as art direction** (palette, isometric cutaway composition, mood). No part of them was traced or copied.

**Replacing art later:** register hand-made PNG/WebP/SVG files in `IMAGE_OVERRIDES` in `src/assets/registry.tsx`, and add a row here for each new asset with its source and license.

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
