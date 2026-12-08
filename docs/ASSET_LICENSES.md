# Asset license manifest

Every visual asset that ships in StudyLand is listed here with its source and licence.
Add a row **before** merging any third-party file (model, texture, sound, font, icon set).

| Asset | Where it is used | Source | Licence | Notes |
|---|---|---|---|---|
| My Land world: sky shader, mountains, lake, forests, hills, clouds, foreground grass and flowers, birds, butterflies, pollen, fireflies, rain (`src/features/land/LandSky.tsx`, `LandWorld.tsx`) | My Land | Original, procedural (GLSL and SVG written for StudyLand) | Project's own | No external art; nothing copied from reference sites |
| Floating island underside, grass plot, ground details (`src/engine/LandView.tsx`) | My Land, Build, Town homes | Original, procedural SVG | Project's own | |
| Characters, companions, furniture, buildings (`src/assets`, `src/features/doll`, `src/features/town`) | Whole app | Original SVG | Project's own | |
| Figtree (`@fontsource-variable/figtree`) | UI text | Google Fonts via Fontsource | SIL Open Font License 1.1 | npm dependency |
| Bricolage Grotesque (`@fontsource-variable/bricolage-grotesque`) | Headings, display type, timer numerals | Google Fonts via Fontsource | SIL Open Font License 1.1 | npm dependency |
| Lucide icons (`lucide-react`) | UI icons | lucide.dev | ISC | npm dependency |
| GSAP (`gsap`) | Landing and My Land entrance motion | GreenSock | GSAP Standard "no charge" licence | npm dependency |

## Third-party model and texture libraries (not used yet)

No files from Quaternius, Poly Pizza, Kenney, itch.io, OpenGameArt, Sketchfab or Poly Haven
are in the repository. If any are added, record the exact page URL, author, licence
(CC0 / CC-BY and the attribution text) and the date downloaded in the table above.
CC-BY assets also need the attribution shown in the app's About / credits screen.
