# Wallpaper editions

The wallpaper creator's four cut-out scene styles (Hyper bloom, Neo noir micro industrial, Hyper
individualism, Digi-cute) each have **five versions per month**. An edition is one JSON file:

- `data/wallpaper/editions/<YYYY-MM>.json`: `{ edition, title, notes, styles: { bloom: [5], noir: [5], individual: [5], cute: [5] } }`
- `data/wallpaper/editions/index.json`: `latest` (the edition the page opens on) and `editions` (newest first: `{ id, title }`).

Each version has `id`, `name` (two or three words), `blurb` (one sentence), and any of its style's
parameters below. Leave a parameter out to use the default. Colours are `#rrggbb`. Code:
`src/wallpaper-scenes.js` (defaults are the `BLOOM`, `NOIR`, `INDIVIDUAL`, `CUTE` objects).

## Hyper bloom (`bloom`)
`bg` [3 colours], `bgDir` diag | vertical | radial, `glows` light pools (0–8), `petals` [colours], `inner` petal centre tint,
`shape` round | pointed | daisy | heart, `counts` [petals per flower], `layout` scatter | ring | cascade | giant | sparse,
`near` sharp flowers, `far` soft background flowers, `front` blurred foreground flowers, `size` [min, max] as a share of the short side,
`bokeh` multiplier, `halo` glow colour behind the board, `haloAlpha`, `bloom` overall glow 0–0.6, `neon` outlined glowing petals,
`titleFont` serif | sans, `text` title colour.

## Neo noir micro industrial (`noir`)
`neon`, `bg` [top, middle, bottom], `floor` perspective floor, `grid` drafting | blueprint | none, `rulers`, `cone` spotlight 0–1.5,
`coneColour`, `rain` 0–2, `reflection` 0–0.4, `rim` neon rim light 0–1, `dims` dimension lines, `specBlock`, `bigTitle` ghosted giant title,
`vertical` vertical type strip, `callouts` count, `tags` callout labels ({id2} {id3} {id4} become random codes), `hazard` tape strips 0–3,
`barcode`, `scan` scanlines 0–0.2, `vignette` 0–1, `streetlight`, `mono` black and white board, `frame` corner brackets.

## Hyper individualism (`individual`)
`base` fields | paper | solid | quadrants | gradient, `colours` [6], `shuffleColours`, `ink`, `paper`, `type` giant | outline | stack | ransom | none,
`word` fallback title, `patterns`, `notes`, `scribbles`, `stars`, `stickers` (sticker bomb), `tape`, `arrow`, `grain` photocopy 0–0.5,
`phrases` (notes), `starWords` (stickers), `boardFx` sticker | hard | both.

## Digi-cute (`cute`)
`bg` [3], `colours` [6 pastels], `pattern` grid | checker | dots | stripes | none, `patternAlpha`, `windows`, `windowNames`, `mainWindow`,
`bubbles`, `holo` iridescent sheen, `blobs`, `crowd` row of blob friends, `pixelLand` pixel sun, clouds and hills, `bows`, `stars`,
`hearts` multiplier, `mascot`, `bubbleText` speech bubble, `outline` sticker edge colour, `shadow`, `ink`.

## Making a new edition
Five clearly different versions per style that follow that month's take on the trend: vary layout, palette and motifs, not
just colours. If a look needs a new motif, add it to `src/wallpaper-scenes.js` as a new parameter with a default that leaves
older editions unchanged. Check every version at 3440 × 1440 and on a phone size before publishing.
