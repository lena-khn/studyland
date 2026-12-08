# World sprite renderer

Turns CC0 low-poly OBJ kits into transparent 2:1 dimetric PNG sprites that
match StudyLand's engine grid and lighting. No dependencies beyond Node.

```
node tools/sprites/render.mjs <raw-kits-dir> [name-filter]
```

* `<raw-kits-dir>` contains `fantasy-town-kit/x/…`, `nature-kit/x/…` and `furniture-kit/x/…`
  (the unzipped Kenney downloads — see `docs/ASSET_LICENSES.md`). Keep it
  **outside** the repo; only rendered sprites are committed.
* Output: `public/sprites/<name>.png` and `src/assets/sprites/manifest.json`
  (size + grid anchor per sprite). A filter re-renders only matching scenes.

| File | Purpose |
| --- | --- |
| `scenes.mjs` | Every sprite as a scene: building designs (`house()`, `tower()`), homes, construction stages, trees, props, catalog items. |
| `render.mjs` | OBJ/MTL loader, orthographic rasteriser (z-buffer, 3× supersampling), lighting, cast shadows, trimming, manifest. |
| `palette.mjs` | Maps kit colours to StudyLand palette families; per-scene `tint` overrides. |
| `png.mjs` | Minimal PNG decode/encode (node:zlib). |

Adding a sprite: add a scene, render it, then draw it with
`<Sprite name="…" x y />` (`src/assets/sprites`). For a catalog item also add
it to `src/engine/catalog.ts`, `src/assets/spriteItems.tsx` and a new additive
Supabase migration.
