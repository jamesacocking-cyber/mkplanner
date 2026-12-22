# Wallpaper editions

The wallpaper creator's cut-out scenes come in nine styles. Each style has **five versions per month**, and the
five versions of a style are always **five different layouts**: completely different compositions, never recolours
of one another.

| Style | Id | Layouts |
|---|---|---|
| Hyper bloom | `bloom` | storm, macro, aura, field, neon |
| Neo noir micro industrial | `noir` | stage, blueprint, label, cctv, film |
| Hyper individualism | `individual` | clash, zine, bomb, card, portrait |
| Digi-cute | `cute` | desktop, pixel, sheet, chrome, crew |
| Minimalism | `minimal` | gallery, swiss, dark, horizon, ma |
| Neo-brutalism | `brutal` | product, hero, shapes, grid, tape |
| Retro serif | `serif` | magazine, groovy, ad, paperback, monogram |
| Rounded UI / bento | `bento` | light, glass, clay, today, dash |
| Retrofuturism | `retro` | synthwave, atomic, mission, crt, pulp |

## Files

- `data/wallpaper/editions/<YYYY-MM>.json`: `{ edition, title, notes, styles: { bloom: [5], noir: [5], … retro: [5] } }`
- `data/wallpaper/editions/index.json`: `latest` (the edition the page opens on) and `editions` (newest first: `{ id, title }`).
  Older editions stay selectable, so a layout or parameter that an edition uses must keep working.
- `src/scenes/<style>.js`: one module per style, exporting `{ id, name, icon, layouts }`. `src/scenes/kit.js` has the shared
  drawing helpers (shapes, gradients, textures, type, layout), and its header explains how a layout is written.
  `src/scenes/index.js` lists the styles, their shared options and the display fonts (self-hosted in `fonts/display`, OFL).

## Versions

Each version is `{ id, name, blurb, layout, …parameters }`:

- `id`: short kebab-case, unique within the style (the page saves board positions per version id).
- `name`: two or three words. `blurb`: one sentence about the composition.
- `layout`: one of the style's layouts below. No two versions of a style in the same edition may share a layout.
- Parameters: any of that layout's parameters below. Leave one out to use its default. Colours are `#rrggbb`. A style with
  no entry in an edition shows its layouts with their defaults.

The page's own options apply to every version: board size, board tilt, "This version" colours or colours "From my board"
(each colour takes a hue from the board and keeps its own lightness), the decoration amount and Shuffle. Each scene also
sets the title and second line from the page into its design.

### Words people can change

Every word and number a version draws can be changed on the page, under "Words in this version", and the page keeps the
changes per style and version id (`S.texts[style][versionId][label]`). So a layout never draws text straight from a string:

- One piece of text: `a.t(label, default)` returns what was typed, or the default. The label (`'Headline'`, `'Price'`,
  `` `Spec ${i + 1}` ``) is what the page shows beside the box and must be unique within the layout.
- A list (menu items, ticker words, a boot log): `a.list(label, defaults)` returns an array. The page shows it as one box
  with one item per line.
- The page's title and second line are defaults, not the final text: `a.t('Headline', a.title || v.headline)`. Change the
  case after `a.t` (`upper(a.t(…))`) when the design always sets that spot in capitals.
- Call `a.t` only where the text is drawn (inside the branch that draws it), so the page lists only words that are visible.
- A number that drives a shape (a battery ring, a chart, a meter, a stat bar) is read back from the text with `parseFloat`
  and clamped, so the shape follows what was typed.
- Give text a `maxW` (or `fit`) wherever a longer word would run into something, so it shrinks instead.
- Texture stays automatic and isn't listed: ruler ticks and grid references, dimension figures, chart axis numbers,
  barcodes, keycap legends and other marks that only read as pattern.

## Layouts and their parameters

### Hyper bloom (`bloom`, `src/scenes/bloom.js`)

- **`storm`, Petal storm**: Flowers in every layer, from soft-focus far away to sharp up close. Parameters: `bg` (3 colours), `bgDir` (diag, vertical or radial), `glows` (number), `petals` (5 colours), `inner` (colour), `shape` (round, pointed, daisy or heart), `counts` (4 numbers), `arrange` (scatter, ring or cascade), `near` (number), `far` (number), `front` (number), `size` (2 numbers), `bokeh` (number), `halo` (colour), `haloAlpha` (number), `bloom` (number), `titleFont` (serif or sans), `text` (colour).
- **`macro`, Macro bloom**: One giant flower filling the screen, petals soft at the edges like a macro lens. Parameters: `bg` (2 colours), `petals` (3 colours), `centre` (colour), `rings` (3 numbers), `dew` (number), `text` (colour).
- **`aura`, Aura glow**: Soft colour auras with heavy grain and a thin halo ring. Not a petal in sight. Parameters: `base` (colour), `colours` (5 colours), `orbs` (number), `ring` (colour), `ink` (colour), `grain` (number), `word` (text).
- **`field`, Flower field**: A flat graphic flower repeat with an arched window for the board. Parameters: `bg` (colour), `flowers` (3 colours), `centre` (colour), `leaf` (colour), `window` (2 colours), `frameCol` (colour), `scale` (number).
- **`neon`, Neon garden**: A night garden drawn in glowing neon lines, with a neon sign word. Parameters: `bg` (2 colours), `colours` (4 colours), `flowers` (number), `word` (text), `sign` (colour).

### Neo noir micro industrial (`noir`, `src/scenes/noir.js`)

- **`stage`, Spotlight stage**: Spotlit board on a gridded floor with rain, callouts and a spec sheet. Parameters: `neon` (colour), `bg` (3 colours), `grid` (drafting, blueprint or none), `cone` (number), `coneColour` (colour), `rain` (number), `reflection` (number), `rim` (number), `callouts` (number), `tags` (4 words), `hazard` (number), `scan` (number), `vignette` (number).
- **`blueprint`, Blueprint**: A technical drawing: blueprint paper, dimensions, a magnified detail and a title block. Parameters: `paper` (colour), `ink` (colour), `zones` (number), `scale` (text), `notes` (4 words).
- **`label`, Spec label**: An industrial product label: ruled cells, spec rows, a warning panel and codes. Parameters: `paper` (colour), `band` (colour), `ink` (colour), `base` (colour), `model` (text), `specs` (6 pairs), `warning` (text).
- **`cctv`, CCTV feed**: Security camera footage: green-grey night vision, tracking boxes and a timestamp. Parameters: `tone` (3 colours), `room` (2 colours), `box` (colour), `cam` (text), `glitch` (number).
- **`film`, Film still**: A letterboxed movie frame: city lights out of focus, rain on the glass, a subtitle. Parameters: `night` (2 colours), `lights` (5 colours), `grade` (colour), `rim` (colour), `line` (text), `subtitle` (colour), `rain` (number).

### Hyper individualism (`individual`, `src/scenes/individual.js`)

- **`clash`, Clash**: Clashing colour fields, giant type, torn notes and scribbles. Parameters: `base` (fields or quadrants), `colours` (6 colours), `ink` (colour), `paper` (colour), `type` (giant or outline), `word` (text), `patterns` (number), `notes` (number), `scribbles` (number), `stars` (number), `tape` (on/off), `arrow` (on/off), `phrases` (6 words), `starWords` (5 words).
- **`zine`, Zine**: A photocopied zine page: ransom-note headline, halftone, staples and one fluoro colour. Parameters: `paper` (colour), `ink` (colour), `spot` (colour), `word` (text), `issue` (text), `note` (text).
- **`bomb`, Sticker bomb**: Edge-to-edge overlapping stickers with the board slapped on top. No headline. Parameters: `bg` (colour), `colours` (8 colours), `ink` (colour), `words` (12 words), `size` (number), `tilt` (degrees the board is turned).
- **`card`, Trading card**: The board as a rare holo collectible card, with stats, an ability and a card number. Parameters: `rays` (2 colours), `card` (colour), `band` (colour), `ink` (colour), `stats` (3 pairs), `ability` (text), `power` (number), `flavour` (text), `number` (text).
- **`portrait`, Self portrait**: Stacked bands of colour, each repeating the name in a different typeface. Parameters: `colours` (7 colours), `words` (5 words), `ink` (colour), `paper` (colour).

### Digi-cute (`cute`, `src/scenes/cute.js`)

- **`desktop`, Desktop**: A pastel desktop of cute pop-up windows, bubbles and a chomping mascot. Parameters: `bg` (3 colours), `colours` (6 colours), `pattern` (grid or none), `patternAlpha` (number), `windows` (number), `bubbles` (number), `critters` (number), `mascot` (on/off), `bubbleText` (text), `windowNames` (4 words), `ink` (colour).
- **`pixel`, Pixel world**: An 8-bit landscape with the board floating like a found treasure and an RPG text box. Parameters: `sky` (2 colours), `hills` (2 colours), `sun` (colour), `flowers` (3 colours), `ink` (colour), `line` (text).
- **`sheet`, Sticker sheet**: A kiss-cut sticker sheet on a cutting mat, with the board as the biggest sticker. Parameters: `mat` (colour), `sheet` (colour), `colours` (6 colours), `ink` (colour), `words` (6 words), `header` (text).
- **`chrome`, Y2K chrome**: Holographic gradients, liquid chrome blobs and bubbly chrome lettering. Parameters: `holo` (5 colours), `tint` (colour), `word` (text), `ink` (colour), `blobs` (number).
- **`crew`, Kawaii crew**: A gang of little friends peeking over and holding up the board. Parameters: `bg` (colour), `dot` (colour), `colours` (6 colours), `ink` (colour), `says` (3 words), `friends` (number).

### Minimalism (`minimal`, `src/scenes/minimal.js`)

- **`gallery`, Gallery wall**: The board alone on a warm white wall under a picture light, with a museum label. Parameters: `wall` (colour), `ink` (colour), `medium` (text), `credit` (text), `room` (text).
- **`swiss`, Swiss grid**: A strict column grid, one red circle, huge lowercase type and tidy small print. Parameters: `paper` (colour), `ink` (colour), `accent` (colour), `word` (text), `number` (text), `lines` (4 words), `grid` (on/off).
- **`dark`, Mono dark**: Near black, a soft overhead light, a hairline horizon and a whispered caption. Parameters: `bg` (colour), `light` (colour), `ink` (colour), `caption` (text).
- **`horizon`, Colour field**: Two flat colour fields meet at a soft horizon; the board throws a long shadow. Parameters: `wall` (colour), `floor` (colour), `ink` (colour), `note` (text).
- **`ma`, Ma**: Empty space on washi paper: a red sun, the board small and low, vertical type and a seal. Parameters: `paper` (colour), `sun` (colour), `ink` (colour), `word` (text), `seal` (text).

### Neo-brutalism (`brutal`, `src/scenes/brutal.js`)

- **`product`, Product card**: The board as a chunky shop listing: chips, rating, price tag and a big button. Parameters: `bg` (colour), `colours` (5 colours), `ink` (colour), `chips` (3 words), `blurb2` (text), `price` (text), `cta` (text).
- **`hero`, Website hero**: A landing page: nav bar, huge headline, buttons, the board in a block and a marquee. Parameters: `bg` (colour), `colours` (4 colours), `ink` (colour), `logo` (text), `links` (4 words), `headline` (2 words), `para` (text), `marquee` (4 words).
- **`shapes`, Shapes playground**: Big flat shapes with thick outlines and hard shadows tumbling round the board. Parameters: `bg` (colour), `colours` (6 colours), `ink` (colour).
- **`grid`, Grid poster**: A poster ruled into thick-bordered cells: big numbers, signs, swatches and the board. Parameters: `colours` (7 colours), `ink` (colour), `number` (text), `word` (text), `side` (text), `para` (text).
- **`tape`, Ticker tape**: Crossing bands of loud repeated words, some behind the board and some across it. Parameters: `bg` (colour), `colours` (5 colours), `ink` (colour), `words` (5 words).

### Retro serif (`serif`, `src/scenes/serif.js`)

- **`magazine`, Magazine cover**: An editorial cover: a huge serif masthead the board overlaps, cover lines and a barcode. Parameters: `bg` (2 colours), `mast` (colour), `accent` (colour), `masthead` (text), `issue` (text), `lines` (3 pairs), `price` (text).
- **`groovy`, Groovy sunset**: Seventies rainbow arcs, wonky soft serif lettering with a drop shade, and daisies. Parameters: `bg` (colour), `arcs` (5 colours), `letter` (colour), `shade` (colour), `word` (text), `daisies` (number).
- **`ad`, Letterpress ad**: A vintage print advertisement: ornate rules, the board inked like an engraving, a coupon. Parameters: `paper` (colour), `ink` (colour), `spot` (colour), `kicker` (text), `headline` (text), `tagline` (text), `copy` (text), `burst` (text).
- **`paperback`, Paperback**: A worn vintage book cover: title label, ornaments, a price roundel and creased edges. Parameters: `cover` (colour), `label` (colour), `ink` (colour), `author` (text), `title` (text), `kind` (text), `price` (text), `series` (text).
- **`monogram`, Monogram**: One giant gilded initial on a rich ground, flourishes round it and the board across its foot. Parameters: `bg` (colour), `gold` (4 colours), `letter` (text), `est` (text), `collection` (text).

### Rounded UI / bento (`bento`, `src/scenes/bento.js`)

- **`light`, Bento grid**: The board as the hero tile of a bento grid, with tiles for its name, keys, switches, colours and sound. Parameters: `bg` (colour), `tile` (colour), `ink` (colour), `hero` (colour), `colours` (4 colours), `kind` (text), `keys` (text), `switch` (text), `travel` (text), `sound` (text), `tag` (text).
- **`glass`, Frosted glass**: Vivid colour orbs behind frosted glass: the board on a big pane, with music, battery and typing widgets. Parameters: `bg` (colour), `orbs` (4 colours), `good` (colour), `label` (text), `subline` (text), `station` (text), `track` (text), `artist` (text), `battery` (number), `wpm` (number).
- **`clay`, Clay toys**: Claymorphism: the board on a puffy clay card among squishy toggles, sliders, bubbles, hearts and a donut. Parameters: `bg` (colour), `colours` (5 colours), `ink` (colour), `word` (text).
- **`today`, App of the day**: An app store “Today” page: the date, a big story card with the board, an app strip and a list of typing essentials. Parameters: `bg` (colour), `card` (2 colours), `ink` (colour), `link` (colour), `eyebrow` (text), `headline` (text), `app` (text), `tagline` (text), `listTitle` (text), `listSub` (text), `list` (4 pairs), `icons` (4 words), `iconCols` (4 colours).
- **`dash`, Dashboard**: A dark dashboard of rounded widgets: the board connected, a typing speed chart, a key heatmap and a usage donut. Parameters: `bg` (colour), `panel` (colour), `ink` (colour), `colours` (3 colours), `heat` (colour), `good` (colour), `greeting` (text), `heading` (text), `subline` (text), `wpm` (number), `battery` (number).

### Retrofuturism (`retro`, `src/scenes/retro.js`)

- **`synthwave`, Synthwave sunset**: An outrun sunset: a striped sun, neon mountains, a glowing grid floor and a chrome title. Parameters: `sky` (3 colours), `sun` (3 colours), `grid` (colour), `floor` (colour), `word` (text), `script` (text).
- **`atomic`, Atomic age**: 1950s Googie optimism: boomerangs, starbursts and atoms on cream, with a slanted sign pointing at the board. Parameters: `paper` (colour), `colours` (4 colours), `ink` (colour), `word` (text), `line2` (text), `tag` (text).
- **`mission`, Mission control**: A 1960s space mission: the board in orbit over a blue planet, with telemetry callouts, orbit lines and a mission patch. Parameters: `space` (2 colours), `planet` (3 colours), `ink` (colour), `accent` (colour), `code` (text), `mission` (text), `clock` (text), `telemetry` (4 pairs), `callouts` (3 pairs).
- **`crt`, Green screen**: An old phosphor terminal: the board in glowing green, a boot log, a box-drawn window, scanlines and glass glare. Parameters: `tone` (4 colours), `os` (text), `year` (text), `prompt` (text), `window` (text), `lines` (4 words), `meters` (3 pairs), `keys` (4 words).
- **`pulp`, Pulp cover**: A 1950s pulp sci-fi cover: dramatic sky and rays, a ringed planet, a rocket and an extruded headline, on aged paper. Parameters: `sky` (3 colours), `colours` (4 colours), `paper` (colour), `mag` (text), `headline` (text), `price` (text), `issue` (text), `credits` (text).

## Making a new edition

1. Copy last month's file to `data/wallpaper/editions/<YYYY-MM>.json` and add it to the top of `index.json` as `latest`.
2. For every style, pick five different layouts. Every month each style gets **at least one new layout**: a composition it
   has never had before, written as a new entry in the style's `layouts` (with `name`, `blurb`, `defaults`, an optional
   `frame` and `draw`), so the style keeps growing. The other versions get new colours, words and motifs through their
   parameters, so nothing repeats last month's version exactly.
3. A layout has to work on any screen shape: ultrawide (21:9 and 32:9), 16:9 and phones. On a phone, keep text and busy
   detail below the lock screen clock (`clockLine(a)`, the top 27%). Size things with `u` (a thousandth of the short side).
4. Every word and number in a new layout goes through `a.t` or `a.list` (see "Words people can change" above).
5. Render every version at 3440 × 1440, 1920 × 1080 and a phone size such as 1320 × 2868, look at each one, and fix
   anything that overlaps the board, runs off screen or is hard to read before opening the pull request.
