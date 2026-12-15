# mkplanner

A personal web page for previewing new GMK keycap sets on my own keyboards in 3D.

**Boards:** Bowl Keyboards Pangea full size (Glacier), Qwertykeys Neo65 (black), AEBoards Constellation (polycarbonate).
**Profiles:** GMK Cherry, MTNU.

## Plan

1. **Reference data** (done): accurate layouts, case details and keycap profile shapes, in `data/`.
2. **3D viewer** (done): a Three.js page to pick a board and profile and rotate a stylised model.
3. **Keycap sets from images**: add a set from its Geekhack / communikeys.xyz render images, map its kits to each board's keys and flag gaps.
4. **Save and compare** sets.

## Data

- `data/boards/*.js` – one file per keyboard: every key's position and size in units (1u = 19.05 mm), its row, layout options (split backspace, frame type, etc.), case angle, height and materials, and the sources used.
- `data/profiles/*.js` – keycap profile shapes: row heights, top tilt, top size and dish.
- `src/caseShapes.js` – how each case is built: a CAD model, or a procedural "loft" through rings that describe its side profile (chamfers, slabs, recessed bases), plus frame windows and materials.
- `data/lib/layout.js` – helpers to resolve a board's keys for a set of options and describe the cap each key needs (e.g. `1.75u R4`).

Run `npm test` to check every layout for every option combination (no overlaps, keys inside the board, rows mapped in every profile). `npm run preview` also prints an ASCII picture of each board and the caps it needs.

### Confidence

| Data | Source | Confidence |
| --- | --- | --- |
| Pangea layout | Official hotswap and solder layout diagrams | High |
| Neo65 layout | Official hotswap layout diagram, measured in pixels | High |
| Constellation layout | QMK firmware definition + AEBoards photos | High |
| Case angles, Neo65 footprint, Pangea front height | Vendor spec pages | High |
| Constellation case | AEBoards' own CAD (render STEP files), converted to `models/constellation.json` | High |
| Pangea Glacier case | Owner's reference photos (top, ¾, side, bottom) + Bowl renders | Medium |
| Neo65 case | Official footprint + Qwertykeys renders of the side profile | Medium-high |
| GMK Cherry profile | KeyV2 model based on a GMK set | Good |
| MTNU profile | Designer's notes, numbers estimated | Estimate, tune visually |

## Running the viewer

It's a static page with no build step (three.js is vendored in `vendor/three`). ES modules need a web server, so from the repo folder run e.g. `python3 -m http.server` and open http://localhost:8000.

URL parameters: `board` (`pangea-fullsize`, `neo65`, `constellation`), `profile` (`gmk-cherry`, `mtnu`), `colourway`, `legends=0`, `view` (`angled`, `top`, `front`, `side`).

`tools/profiles.html` shows GMK Cherry and MTNU R4–R1 side by side for checking profile shapes. `node tools/shot.mjs <outdir> <query>...` renders screenshots headlessly (needs Playwright).
