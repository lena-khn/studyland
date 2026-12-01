# Asset license manifest

| Asset | Source | License |
| --- | --- | --- |
| All house pieces: floors, walls, fences, railings, doors, windows, roofs, stairs (`src/assets/structure.tsx`) | Original, drawn procedurally in SVG for StudyLand | Project-owned |
| ~70 furniture, plant, lighting, rug, wall-décor and garden illustrations (`src/assets/furniture.tsx`) | Original, procedural SVG | Project-owned |
| Avatars and 6 companions: cat, bunny, penguin, bear, star, cloud (`src/assets/characters.tsx`) | Original SVG | Project-owned |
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
