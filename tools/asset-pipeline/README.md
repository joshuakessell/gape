# Asset pipeline

Turns raw generated 3D models into the small, content-hashed GLB files the game loads, and keeps a generated
index of them that the client reads. The raw models never enter this repo.

## What it does

`convert` reads `assets.json` (one row per model) and, for each row, takes the raw GLB from a folder you point it at:

1. Welds vertices and simplifies the mesh to the row's triangle target (attribute-aware, so UVs and shading survive).
2. Bakes the yaw fix, anchors the model, scales it so its larger horizontal extent is 1 and puts its base at y = 0.
3. Resizes the base colour texture, brightens dark ones (never changes hue), sets its saturation (the row's `saturation`, default 1.15) and encodes it as WebP.
4. Compresses with meshopt (quantised) and writes `apps/client/public/models/<id>.<sha8>.glb`; the 8 hex are the
   start of the file's SHA-256, so a changed file always has a new name and can be cached forever.
5. Writes `apps/client/src/content/modelIndex.json`: one entry per row with the archetype it serves, sizes,
   triangles, brightness and the bounding box. The game reads the archetype-to-model mapping only from this index.

Runs are incremental: a row whose raw file, row and pipeline version are unchanged is skipped. Files in
`public/models` that no index entry references are deleted, except files of a row that is in `assets.json` but has
no entry (never lost to a partial run). `--only` edits the existing index, so it stops if the index file is missing.

## Budgets

| Class  | Default triangles | Ceiling | Default texture | Largest file |
| ------ | ----------------- | ------- | --------------- | ------------ |
| small  | 300               | 600     | 256 px          | 48 KB        |
| medium | 700               | 1,200   | 256 px          | 80 KB        |
| large  | 1,400             | 2,500   | 512 px          | 160 KB       |
| huge   | 2,200             | 4,000   | 512 px          | 200 KB       |
| tower  | 3,200             | 6,000   | 512 px          | 256 KB       |

Across the whole set: at most 8 MB in total and a mean under 100 KB per model. A row may set `tris` (up to the
ceiling) and `tex` (128, 256 or 512). Textures must have a mean brightness (luma) from 0.30 to 0.85 unless the
row carries a `lumaException`.

Brightening only scales the channels up (it never changes hue or desaturates), repeating until the encoded
texture reaches the floor or the 1.6 gain cap. If a texture is too loud for its prop, set the row's
`saturation` (the loudest red, blue and pink props use 0.6 to 0.9; the fire hydrant and traffic cone keep
the default). The six car textures are beige and grey in the raw models (saturation 0.04 to 0.06, gain 1), so
the cars read as one family because the source says so, not because of the pipeline; give a car row a
different source or tint it in the game if more variety is wanted.

## Prerequisites

- Node 22 and `pnpm install` from the repo root.
- `pnpm build` once, so the client can load the shared package; `report` needs it.

## Add a new generated asset

1. **Generate** the model with Tripo3D, outside this repo (the API key is the `TRIPO3D_API_KEY` environment
   variable of whatever script you use; never put it in this repo). One mesh, one base colour texture.
2. **Drop the raw GLB** into any scratch folder, for example `~/raw-models/park-bench-2.glb`. Do not copy it into the repo.
3. **Add a row** to `tools/asset-pipeline/assets.json`:

   ```json
   { "id": "park-bench-2", "src": "park-bench-2.glb", "archetype": "bench", "class": "medium", "yaw": 0 }
   ```

   - `id`: lowercase letters, digits and dashes; names the output file.
   - `src`: the raw file name inside the scratch folder (a plain name, no folders).
   - `archetype`: the game archetype this model is drawn for (an id in `apps/client/src/content/manifest.ts`).
   - `class`: `small`, `medium`, `large`, `huge` or `tower`; use the highest class among the archetypes it serves.
   - `yaw`: 0, 90, 180 or 270 degrees baked in, so the model's long side lines up with the hull (see Orientation).
   - Optional: `tris` and `tex` (budget overrides), `fit` (`contain`, the default, keeps the model inside the
     archetype's hull box; `height` matches only the hull height, for slender props that may overhang),
     `anchor` (`bbox`, the default, centres the footprint; `base` centres on the bottom 6 percent, for a lamp
     whose arm sticks out), `alsoFor` (extra archetypes that reuse the file), `doubleSided` (draw both faces),
     `lumaException` (a reason a dark texture may stay dark) and `saturation` (0 to 2, default 1.15; lower it for
     a texture whose generated colour is too loud for the prop, for example 0.12 turns a bright red rock into
     grey stone).

   The order of rows is the order of variants: for an archetype with several models, the seeded variant picks
   by position in this list, so inserting a row in the middle changes which prop draws which model.
4. **Convert**: `pnpm --filter @gape/asset-pipeline convert -- --src ~/raw-models --only park-bench-2`
   (leave out `--only` to convert everything that changed; a selected row needs its raw file).
5. **Check**: `pnpm --filter @gape/asset-pipeline check` prints `ok <n> models`, or one line per problem
   (hash does not match the name, missing or orphan file, over a triangle or size ceiling, too dark).
   It needs no raw files, and the same checks run in CI through the tests.
6. **Report**: `pnpm --filter @gape/asset-pipeline report` prints one line per model (triangles against the
   target, size, brightness, gain, simplify error, width to depth), then the readability warnings: a model
   whose fit fill is under 0.75 sits loose in its box, and one whose colour has a contrast under 1.3 with
   the ground it stands on may blend in. Both are warnings, never failures.
7. **Commit** `tools/asset-pipeline/assets.json`, `apps/client/public/models` and
   `apps/client/src/content/modelIndex.json` together.

For a new model of an existing archetype nothing else is needed: the game reads the index. For a new
archetype also add a row to `apps/client/src/content/manifest.ts`, a placement rule appended at the end of
`PROP_RULES` in `apps/client/src/content/city.ts` (appending keeps the seeded city unchanged) and the zones it
may stand in to `apps/client/src/__tests__/cityContent.test.ts`.

## Orientation

Models are fitted along their larger horizontal side, and the hull of a car or bus is longer along x than z.
The report adds `yaw?` to a model that is deeper than it is wide (depth above 1.15 times width): try `yaw` 90
or 270 and convert that row again. The pipeline cannot tell a model's front from its back; judge that by eye
in the city. Square and round hulls (bins, trees, buildings) do not care which way the model lies.

## Troubleshooting

- **Triangle target not reached**: a thin or detailed model may stop short of the target; the report flags
  more than 5 percent over. Raise `tris` (up to the ceiling) or accept the ceiling check only.
- **Too dark** (`texture luma ... is below 0.3 at the gain cap`): the texture is dark even after the 1.6
  brightening cap. Add a `lumaException` with a one-line reason, or regenerate the model.
- **Slender props** (lamps, signs, masts): use `"fit": "height"`, and `"anchor": "base"` when an arm or sign
  plate pulls the footprint off the pole. They overhang in the air above their collider; this is intended.
- **Simplify error above 0.1**: the model lost visible shape. Raise `tris` or use a cleaner source.
- **Variety**: row order decides which variant draws which model (see step 3).

## See it in the city

`pnpm dev:client`, then open the URL Vite prints, on your computer or on a phone over the LAN. Models you
converted are drawn in place of the primitive for their archetype.
