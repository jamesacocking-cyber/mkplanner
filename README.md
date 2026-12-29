# mkplanner

Personal keyboard tools. `index.html` is the hub that links them:

- **3D keycap viewer** (`viewer.html`): preview GMK keycap sets on my own keyboards in 3D.
- **Wallpaper creator** (`wallpaper.html`): make desktop and phone wallpapers from photos of my boards. See [Wallpaper creator](#wallpaper-creator).
- **Tactile switches** (`switches.html`): every tactile switch at six shops, the new ones first, with specs, prices in AUD, stock and sound tests to compare. See [New Tactile Switches](#new-tactile-switches-switch-tracker).
- **EC builder** (`ec.html`, was `dynacap.html`): pick DynaCap or MetaPulse, then for one of my boards or any board I search for, whether there's a plate file for that system, how many housings it needs, which EC PCB fits and where it's in stock, and the cost of the parts, plate and PCB in AUD. See [EC builder](#ec-builder).
- **Keyboard news** (`news.html`): news, reviews and commentary outside of group buys, with what's relevant to me first. See [Keyboard news](#keyboard-news).
- **Group buy tracker** (`groupbuys.html`): open and upcoming group buys (and interest checks) for GMK CYL, GMK MTNU and DCS keycap sets and TKL and 60% keyboards from Geekhack, Communikeys, Alexotos, KeyAtlas, GMK and vendor stores, with estimated closing times in Sydney, prices in AUD, where to buy, the organiser's latest update and a calendar of opening and closing days you can subscribe to on your phone. See [Group buy tracker](#group-buy-tracker).
- **Typing test** (`typing.html`): timed, word-count, quote, letter-practice and no-mistakes tests with scores for speed and accuracy, personal bests, a comparison of my keyboards and a map of slow and missed keys. See [Typing test](#typing-test).
- **Typing games** (`games.html`): a page with a card for each of the games below.
- **Typing racer** (`typing-racer.html`): a retro arcade racing game driven by typing, with a pace car and a ghost of the best run on each of my keyboards. See [Typing racer](#typing-racer).
- **Typing shooter** (`typing-shooter.html`): Bottom Out, a retro first-person shooter played by typing, with three floors, a boss on each and an endless night shift. See [Typing shooter](#typing-shooter).
- **Typing RPG** (`typing-rpg.html`): an old school role-playing game where typing is your weapon, with extra practice on my weakest keys. See [Typing RPG](#typing-rpg).
- **Typing monsters** (`typing-monsters.html`): Wildcaps, a monster-catching game in the same pixel style, with 25 monsters of six elements to catch, train and battle by typing. See [Typing monsters](#typing-monsters).

**Boards:** Bowl Keyboards Pangea full size (Glacier), Qwertykeys Neo65 (black), AEBoards Constellation (polycarbonate).
**Profiles:** GMK (Cherry), MTNU, Keykobo (Cherry), PBS (Penguin Belly Slide), Signature Plastics DCS.
**Sets** (`data/sets/`, one file each):

- GMK CYL Prussian Alert (GTour, 2026): Base, Cyrillic Alphas and Alertless kits, in its RAL colours.
- GMK CYL Analog Dreams R3 (PWade3): Latin Base kit with mint, yellow or pink Esc and Enter.
- GMK CYL Dualshot R2 (GarrettSucks, 2021): Katakana Base kit, with the Accent kit's mods, arrows or both as an add-on.
- GMK CYL Tiramisu (JohnYYZ, 2021): Base kit, with the Novelties kit as an add-on (its pictures redrawn).
- GMK MTNU Classic Beige and MTNU WoB (black): Grand Base kits, with or without one of the seven coloured alert rows from the Everything Alert kit (not out yet).
- GMK CYL Striker R2 (Zambumon, 2021): Core kit, with hiragana.
- GMK CYL Windbreaker (pwade3): Base and Numpad kits.
- Keykobo Ohm (Jr.Mars): Circuit Base and Numbers kits, with green or dark accent keys, or the Ω Esc and waveform Enter; and the Semi-Transparent kit's see-through number row, arrows and Esc and Enter (darker or lighter). That kit's Home, Page Up and Delete are number-row caps, so where a board has them in the second row they stand a little taller.

The 528-set GMK library (`data/sets/gmk.js`) is now only used by the build planner.

## Plan

1. **Reference data** (done): accurate layouts, case details and keycap profile shapes, in `data/`.
2. **3D viewer** (done): pick a board, set, scene, desk mat and lighting; rotate the model; render a path-traced photo.
3. **Keycap sets from images**: map each set's kits to each board's keys and flag gaps (the base kit colours are in already).
4. **Save and compare** sets.

## Using the viewer

The controls are in four tabs: **Keycaps**, **Keyboard**, **Scene** and **Details** (the set's notes and links, every kit, and the caps the board needs). The views, Photo and Save sit on the 3D view.

- **Keyboard** and, for the Constellation, **accent and plate colours** (brass, red, navy blue, green, lilac, matched to the shop's photos; plates default to black anodised on every board).
- **Keycap set**: one of the nine sets above, each with its own kit pickers. There is no profile picker: each set is drawn in its own profile, set by `profile` in its file under `data/sets/`. For Prussian Alert, pick the alphas (Base kit or Cyrillic Alphas kit) and the number row (the Base kit's blue alert keys or the Alertless kit). **To buy for this board** lists the kits the build uses, with prices; Details has every kit.
- **Scene**: a seamless studio backdrop, or one of four minimalist home offices (light oak, walnut and plaster, white, evening dark oak) with a timber or painted desk, a window, a monitor that is switched on, a working desk lamp, a mouse and a few objects. Each office picks a matching lighting preset, which you can change.
- **Desk mat**: 900 × 450 mm, matte cloth with a stitched edge, in six pastels and nine muted corporate tones (greys, greige, taupe, steel blue, navy, deep green, charcoal, black).
- **Lighting**: studio softboxes (light or dark backdrop), daylight window, warm desk lamp, soft overcast, night with RGB accents, golden hour.
- **Views**: Angled, Top, Front, Side, and Bottom (turns the board over, like a product shot of the underside, to show e.g. the Neo65's chroma weight).
- **Photo** path-traces the scene for real soft shadows, reflections and light through the polycarbonate. It refines for up to 1000 samples; moving the view starts again. **Save** downloads a PNG of the current view.
- **Dark mode / Light mode** switches the page theme (remembered); with a studio scene the backdrop follows it.
- On a phone the tabs run along the bottom and only the open tab scrolls, so the 3D view stays in sight. Held sideways, the view and the controls sit side by side.
- **The build is remembered** in the browser (`mkplanner-viewer-build`), with finishes kept for each board and kits for each set, and the page link always holds the whole build, so it can be bookmarked or sent (`src/viewerBuild.js`). Opening a link doesn't replace the remembered build until something is changed.

URL parameters: `board` (`pangea-fullsize`, `neo65`, `constellation`), `set` (`prussian-alert`, `analog-dreams-r3`, `dualshot-r2`, `tiramisu`, `mtnu-classic-beige`, `mtnu-wob`, `striker-r2`, `windbreaker`, `ohm`), the set's kit picks (Prussian Alert `alphas` and `alerts`, Analog Dreams `accent`, Dualshot `addon`, Tiramisu `novelties`, both MTNU sets' `alert`, Ohm `numrow` and `ohmkeys`), `scene` (`studio`, `oak`, `walnut`, `white`, `evening`), `mat` (`none`, `pink`, `peach`, `butter`, `mint`, `blue`, `lavender`), `light` (a preset id), `base` (Pangea, `stock` or a Cerakote code), `accent` / `plate` (Constellation; a kit pick with the same name as a finish is written `kit-accent`), `legends=0`, `view` (`angled`, `top`, `front`, `side`, `bottom`), `theme` (`light`, `dark`), `photo=1`.

## Data

- `data/boards/*.js` – one file per keyboard: every key's position and size in units (1u = 19.05 mm), its row, case angle, height and materials, finish choices, and the sources used. Each board is modelled in the owner's configuration only (Pangea: WK, numpad on the left, 2u Backspace, stepped Caps Lock, ANSI Enter, 2.75u right Shift, 2u numpad +, Enter and 0).
- `data/profiles/*.js` – keycap profile shapes: row heights, top tilt, top size and outline, dish and edge roll.
- `data/sets/*.js` – one file per set in the viewer: its colours, kits and options, and what each key gets (`capFor`: cap and legend colours, kit, legend). `data/sets/index.js` lists the fields. `words.js` has the wording GMK's sets share, `kana.js` the JIS kana of every key.
- `data/sets/gmk.js` – generated by `tools/import-gmk-sets.mjs` from the set pages' colour tables (GMK, RAL and Pantone codes) and, where a set has no codes, colours sampled from its base kit picture by `tools/sample-kit-colours.py`.
- `src/caseShapes.js` – how each case is built: a CAD model, or a procedural "loft" through rings that describe its side profile, plus frame windows, finishes and the Neo65's underside. The Pangea's bottom case, with its coved belly, stainless wedge weight and feet, is built by `src/scoopedBase.js` from the measurements given there. Top frames are cut from sheet by `src/flatParts.js`; the Pangea has two, a polished steel ring and the anodised aluminium inside it. Its semi-frosted walls show the switches, stabilisers, plate and PCB that `src/internals.js` puts under the keycaps.
- `data/lib/layout.js` – helpers to resolve a board's keys and describe the cap each key needs (e.g. `1.75u R4 stepped`).

Run `npm test` to check every layout (no overlaps, keys inside the board, rows mapped in every profile) and every keycap set, with each of its options, on every board. `npm run preview` also prints an ASCII picture of each board and the caps it needs.

### Confidence

| Data | Source | Confidence |
| --- | --- | --- |
| Pangea layout | Official hotswap and solder layout diagrams | High |
| Neo65 layout | Official hotswap layout diagram, measured in pixels | High |
| Constellation layout | QMK firmware definition + AEBoards photos | High |
| Case angles, Neo65 footprint, Pangea front height | Vendor spec pages | High |
| Constellation case | AEBoards' own CAD (render STEP files), converted to `models/constellation.json` | High |
| Pangea Glacier case | Measured from Bowl's exploded and underside renders (scaled by the switch plate's 19.05 mm grid), checked against the owner's side and bottom photos; the finish of each part from the owner's and Bowl's photos | Medium-high |
| Neo65 case and chroma weight | Official size (310.35 × 107.8 mm, 17 mm front height, 8°); slab, belly facets and bezels measured from Qwertykeys' side, top and bottom renders | Medium-high |
| GMK Cherry profile | KeyV2 model based on a GMK set | Good |
| DCS profile | KeyV2 model from SP's specifications | Good |
| MTNU profile | Row heights and tilts from the designer's comparison render; the top's outline measured on a straight-down photo of a real WoB set; footprint and dish depth estimated | Medium |
| Keykobo profile | Assumed to be GMK's Cherry shape | Assumed |
| PBS profile | Height from CannonKeys' comparison image; top and dish estimated | Estimate |
| Stepped Caps Lock step height | Estimated from photos (45% of the cap height) | Estimate |
| Prussian Alert colours and kitting | RAL codes; Base and Cyrillic kit renders. Alertless kit estimated (render not seen) | Good / approximate |
| Dualshot R2, MTNU Classic Beige and WoB colours | GMK's published colour codes; MTNU's black and white sampled from the kit images | Good |
| MTNU alert row colours | Matched to a picture of the Everything Alert kit; no values are published for its codes | Approximate |
| Tiramisu colours | Cream from its RAL code; brown and caramel estimated from the kit renders | Good / approximate |
| Striker R2, Windbreaker and Ohm colours | Estimated from the kit images and photos (no published codes) | Approximate |
| Kitting and legends of those seven sets | Official kit images; Tiramisu's novelties are redrawn, vendor logo keys left out | High |

## Rendering

- Static page that runs from source with no build step. When the site is published, `tools/pack-site.mjs` (`npm run pack`, through `.github/actions/pack`) makes the copy that goes live in `_site`, with the 3D viewer's modules packed into three files; if that fails, the viewer goes live unpacked.
- While the view is dragged or zoomed by hand, the ambient occlusion pass is left out (it is most of a frame's cost) and drawn again when the view rests.
- Pages keep `class="filling"` on their contents until their script has filled them, so they appear in place instead of moving about. A new page needs its script to take the class off.
- Vendored: three.js r187 (`vendor/three`), three-mesh-bvh 0.9.18 and three-gpu-pathtracer 0.0.28 (the last WebGL release; later ones need WebGPU), loaded only when Photo mode is first used.
- Legends use OpenCherry (`fonts/`, MIT), an open recreation of the Cherry doubleshot font GMK uses, laid out like GMK's standard sets: sizes, positions and symbol shapes are measured from the official Prussian Alert and Analog Dreams R3 kit renders (mm values at the top of `src/legends.js`). Bold Helvetica-style words (a set's `face: 'bold'`) and Cyrillic use Arimo (`fonts/`, OFL). Kana use Noto Sans JP (`fonts/`, OFL, only the kana), sized per set. MTNU's own lettering (`src/mtnuLegends.js`) isn't public: it is National Park (`fonts/`, OFL), the closest open font, with the letters and symbols that differ drawn from a photo of a real set. Ohm's maths symbols (`src/mathSymbols.js`) and the novelties (`src/legendArt.js`, own drawings of the kits' subjects) are strokes. A set's `legendStyle` picks its lettering, and only the fonts it needs load. All cap colours and legends are drawn into one atlas texture, so every cap shares one material. Only see-through caps (`src/seeThrough.js`) have another: each is the plastic, partly transparent, over a second mesh inside it whose slots show through.
- Scene surfaces (`src/sceneTextures.js`) are generated in the browser: timber cut from simulated growth rings, plaster, cloth weave, the wallpaper on the monitor. Relief uses normal maps because Photo mode does not read bump maps. In a home office, Photo mode focuses on the board with a small lens aperture.
- Lighting presets (`src/lighting.js`) are baked into HDR environments. The live view adds a shadow-casting light for part of the key light and ambient occlusion; Photo mode uses the whole environment. In a home office `fitToRoom` adapts the preset: the lamp or monitor on the desk can take over the key light (`fixture`), low sun comes through the window and is cut by its frame (`sunlit`), and the screen, bulb and window view keep a brightness relative to white paper. Part of the light's colour cast is balanced out, like a camera (`wb`). Exposure is automatic, so a white card facing up renders white.
- The Pangea's polished frame gets live reflections of the keycaps: `src/mirror.js` draws the board once more, as seen in the frame, at half size. Its frosted walls blur what is behind them by a size in millimetres (`blurMm` in `src/caseShapes.js`), measured on the owner's side photo. Photo mode traces both for real. In both, the light has soft lighter and darker strips for the polished steel to reflect, because in an even white studio a mirror looks like white plastic.
- The path tracer only supports one material per mesh, so every mesh is built that way.

ES modules need a web server: from the repo folder run e.g. `python3 -m http.server` and open http://localhost:8000.

`tools/profiles.html` shows profiles side by side. `node tools/shot.mjs <outdir> <query>...` renders screenshots headlessly (needs Playwright; `SHOT_DEVICE="iPhone 14"` emulates a phone).

## Page layout

The list and builder pages and the typing test share one layout, in `src/page.css` and `src/page.js` (the 3D viewer has its own of the same kind, and the home page and the games theirs):

- A title row (`.pg-head`) with the counts and when the data was last checked, then search, filters and views on one line (`.pg-bar`). Phones keep the filters behind a **Filter** button that says how many are on.
- Lists are compact rows (`.pg-row`) whose name is the button, and the whole row is its click area. The arrow keys move through them.
- From 1,280 px wide the chosen row's details have a column beside the list. Below that `panel()` shows the same details in a `<dialog>`: a sheet from the bottom on phones (up to 899 px, like the menu), which the back button, a tap outside or pulling it down closes.
- Pages with several parts to them split into tabs (`tabs()`): the EC builder, wallpapers and the typing test.
- The method and sources are folded at the foot of the page (`.pg-about`).

A page loads `page.css` after `skin.css` and `nav.css`, then its own stylesheet.

## New Tactile Switches (switch tracker)

`tools/update-tactile-switches.mjs` reads six shops and saves one entry per shop listing in `data/switches/tactile.json`:

| Shop | Where | Read from | Charges Australians in |
| --- | --- | --- | --- |
| UniKeys | unikeyboards.com | Shopify feeds `/collections/tactile-switches` and `keyboard-switches` | AUD |
| Keebz N Cables | keebzncables.com | Shopify `/products.json` (whole catalogue) | AUD |
| Cafege | cafege.com.au | Shopify `/products.json` | AUD |
| SwitchKeys | switchkeys.com.au | Shopify `/products.json` | AUD |
| Ktechs | ktechs.store (Singapore) | Shopify `/products.json` | SGD |
| Milktooth | milktooth.com | product sitemap, then each product page (not Shopify) | USD (as a US visitor sees it) |

Shopify shops can charge each country its own price, and GitHub's computers are in the US one day and Canada the next, so all three trackers (this one, the EC builder and the group buy tracker) add `country=AU` to the feeds they read. A feed doesn't name its currency, so it's read from a product's own record (`tools/shopify.mjs`); if the two disagree on the price, the shop counts as unread.

For each tactile switch it pulls specs out of the description (forces, travel, stem, housings, spring, pins; weight variants such as "42g / 55g" become the bottom-out force), the pack size (from the title, the options or the description), writes a short overview, then reads the product page for its star rating (JSON-LD, Judge.me or Loox), YouTube reviews and sound tests, and **stock**: an exact count where the page prints one ("Only 4 left", "23 in stock", or `inventory_quantity` in the page's product JSON), otherwise in stock, low, pre-order, backorder or sold out. Each listing keeps a short `stockLog` of changes so the page can show stock going down. Some shops give the pack size only on the product page (Ktechs' "1 Qty = 10 switches"), so it is read there when the feed doesn't say. A listing with no pack size anywhere has no price per switch: the planner says so instead of counting the pack as one switch. Milktooth pages that aren't tactile switches are remembered in `skip.milktooth`, so later runs only re-read the tactiles and new products. A shop that can't be read keeps its previous listings (the page marks it with ⚠). It also matches UniKeys' own switch review blog posts, and gets USD and SGD → AUD rates (ECB via frankfurter.dev, kept until one moves 0.5%).

**Brands left out**: Gateron, Gazzew, Invyr, Cherry, Wuque Studio (WS) and Outemu (`EXCLUDED_BRANDS` in `src/switch-groups.js`). A listing counts as theirs when its name starts with the brand or names it in a collab ("Sillyworks x Gateron"), or when the name names no other maker and the brand is in the name or the shop's maker field (Ktechs lists Cherry's "Ergo Clear" with no brand in the name). The update drops them and doesn't mark them delisted, and the tracker, the build planner and the hub leave them out as well. To bring a brand back, take its words out of `EXCLUDED`.

`src/switch-groups.js` puts the same switch at different shops on one row (by the distinctive words of its name, ignoring makers and collab partners, with plurals counted as the same word: "Hollow Tip" and "Hollow Tips"). Keebz N Cables' own label F-ROW counts as the shop, not a maker, so its F-ROW Hollow Tips joins BSUN's. Names a shop words its own way, checked by hand, are in `SAME_SWITCH` (Keebz N Cables' "Golden Apple V2 PEI", Ktechs' "Akko Lavender Pro V3"); add a pair there when a switch shows up twice and is shared by the tracker, the build planner (cheapest shop) and the hub. "New" means the earliest shop published it in the last 45 days (Milktooth gives no date, so the day the tracker first saw it, after its first check).

The page (`src/switches.js`, in the shared [page layout](#page-layout)) is a list with one switch to a row: photo, bottom-out force and travel, the cheapest price per switch, how many shops have it, its rating and a ▶ button for its sound test. The column headings sort it. It's in up to four groups:

- **New**: listed in the last 45 days, whatever the weight. A coloured dot marks my weights.
- **At your weights**: the rest at the chosen bottom-out weights, in Milktooth's wording (`src/weights.js`): medium, medium-heavy and heavy unless others are picked.
- **At other weights**: only while searching, so a search always looks through every switch.
- **Delisted**: only with "Delisted too" on.

The details have the shops with their price, stock and how it moved, the specs, what the listing says and the videos. Shops can be left out under "All 6 shops".

**Sound tests** live on the tracker too: ▶ on a row, or a button in the details, puts a switch's videos (from the shop listings, plus hand-picked ones in `data/switches/videos.json`, matched by switch name) on a bench of up to four YouTube players at the top of the page (`src/sound-bench.js`). One plays at a time, keys 1–4 play a slot and 0 pauses, "Keep the time" starts the next video where the last one was, and the bench is saved in the page link (`?v=`). "Has a sound test" filters the list. The old `sounds.html` only redirects here.

`.github/workflows/tactile-switches.yml` runs it every 3 hours, on every push to the default branch, and on demand (Actions → Tactile switches → Run workflow). It commits the data when something changed and, if GitHub Pages is set to deploy from GitHub Actions, publishes the site.

`npm run switches` runs it locally (needs access to the shops; `--only knc,cafege` reads just those); `npm test` checks the parsers against `tools/fixtures/unikeys-products.json` and samples in `tools/test-switches.mjs`.

## Group buy tracker

`groupbuys.html` covers only **GMK keycaps (CYL and MTNU), DCS keycaps, and TKL (including 80%) and 60% keyboards**. Everything else is dropped when the data is fetched.

The page lists only **group buys that are open or about to open, and interest checks**. It leaves out:

- pre-orders (also ones with a closing date), extras and in-stock listings;
- buys that have closed, are in production, are shipping, are complete or were cancelled;
- Geekhack threads whose stage can't be told, once they are more than 30 days old.

`onTracker(item)` in `src/groupbuys-lib.js` is that rule; the data file still holds everything that was read, with each item's `kind` (`GB`, `IC`, `Pre-order`, `Extras`, `In stock`) and stage, so other pages (the build planner) can use the same rule.

Sources:

- Geekhack's [Group Buys and Preorders](https://geekhack.org/index.php?board=70.0) board: dates, kits, vendors and the stage from each thread, plus the organiser's newest post.
- [Communikeys](https://communikeys.xyz/group-buys): its group buys (GMK CYL, GMK MTNU and SP DCS only).
- [Alexotos' group buy tracker](https://alexotos.com/group-buy-tracker), from the data file it publishes on GitHub (`alexotos/group-buy-radar`).
- [KeyAtlas](https://keyatlas.io/projects?status=GROUP_BUY): the first three pages of its group buy list (its `/api/` is off limits in robots.txt, so the page is read, 10 s apart as it asks).
- [GMK's shop](https://www.gmk.net/shop/en/group-buys/): it has no product feed, so the group buy category pages are read for names, prices and links, then the pages of the ten newest sets (by GMK number) for the "Group buy: … " dates, the "Available from" ETA and whether they can still be ordered. 1.5 s between pages.
- Vendor stores' product feeds (group buy and pre-order products only): Keebz N Cables, SwitchKeys, SoupKeys, Toro Studio, Bowl Keyboards, Omnitype, NovelKeys, Sneakbox, Mode Designs, Merisi Works, jjw, Oblotzky Industries, KBDfans, Qwertykeys, Swagkeys, Geon, KLC, Machina, Nuxros, Thocc Exchange, zFrontier (its group buy and pre-order collections, as its full feed is 3.8 MB), iLumkb and qwertyqop.
- The pages of the other shops that a listed buy links to, for their price and closing date (about 15 a day, a second apart; `readShopPages()`).
- Not readable: Keyspensory (it sells pre-orders and in-stock boards rather than group buys, and its catalogue is only at an `/api/` address its robots.txt asks bots to stay out of), Show Labs (turns away automated requests), KeycapLendar (an app whose data needs a sign-in), Reddit (refuses GitHub's servers). Their group buys still appear when one of the other sources lists them.

A shop listing is a pre-order when its title says so (or only its tags do and nothing says group buy); in-stock listings are skipped. For a set several sources list, the stage and kind come from the first source in this order: Alexotos, KeyAtlas, the shops, GMK.

Each TKL and 60% board also gets a `parts` list for the build planner: `{ type: 'kit' | 'plate' | 'pcb' | 'other', name, price, currency, source, shop, region, url, available, inKit }`, from the kits in its group buy post or tracker (`source: 'kits'`), the plate and PCB choices on a shop's kit page (`inKit: true`, priced as the extra over the kit's cheapest price; `source: 'page'` when the page of a shop with no feed gave them) and the plates, PCBs and spares a shop sells on their own. `layout` is `'TKL'` or `'60%'`; use `statusNow()` from `src/groupbuys-lib.js` for the current stage and `toAUD()` with the file's `fx` for prices in AUD.

The same set from several sources becomes one entry (matched on profile, name and round), and each shop's listing goes in its **Where to buy** list with its price in AUD, Oceania shops first. A shop that can't be read on a day keeps its previous listing.

### Prices

A tracker copies the price it saw, often in US dollars for a set's cheapest add-on, so a shop's own price for Australians replaces it wherever the shop's feed or page can be read.

- **Keycaps**: a shop's price is its base kit's (`base: true` on the listing), as the add-on kits cost less.
- **Boards**: a shop's price is its cheapest version of the board, leaving out what it sells on the same page that isn't a board (a mouse pad, screws, a "case only"). That can still be part of a board: Swagkeys sells the Ko-Onibi's top case alone, and the Class60 V2 kit has no plate or PCB. So the build planner's hand-checked prices (`data/planner/board-prices.json`) are copied onto their entries as `item.checked`: the cheapest complete kit of the shops checked, or a kit with the cheapest of each part it leaves out added.
- A shop charging much less than the hand-checked kit (under 85%), or on an unchecked board less than half the middle one of at least three shops' prices, is marked `part: true`: "**\***" in **Where to buy**, after the shops selling whole boards. A stand-in price (under 20%) is dropped.
- `priceOf(item, fx)` in `src/groupbuys-lib.js` is the price a row, the price sort and the calendar show, with the shop it's from: the hand-checked one, otherwise a shop's base kit or whole board (an Oceania shop's if one sells it, otherwise the cheapest), otherwise the group buy post's or tracker's own kit list.

### Closing times

Sources give a closing date and hardly ever a time, so `src/groupbuys-lib.js` estimates when that is in Sydney: each shop's closing date is taken to end at midnight where the shop is. `REGION_ZONES` gives the time zones for a shop's region. For a region with several (the US, Canada, Australia, South East Asia) the time shown is where the day ends first, so it isn't later than the real one.

- A shop's own closing date is used when its feed or page gives one within 45 days of the buy's (a date further off is for another round).
- `closing(item)` is the time a row shows, with its shop: an Oceania shop's if one sells it, otherwise that of the shop the buy links to, otherwise the first to close. Once that shop has closed it's the last one still open. `closings(item)` has every shop's, for **Where to buy**.
- `closesOn(item)` is the day that falls on in Sydney, which the home page and the build planner use too.
- `statusNow(item)` counts a buy as closed once its closing date has ended at every shop, counting the zone where it ends last. A shop whose region isn't known counts as being on the US west coast.
- The daily update fills in the region of shops that a source names without one (`fillRegions()`).

### The page

- A list in four groups: open now, opening soon, interest checks, and buys whose stage isn't clear. Each row has a picture, the time left with a bar for how much of the buy has gone, the price in AUD (see [Prices](#prices)) and the Oceania shop if there is one. Buttons for GMK CYL, GMK MTNU, DCS, TKL and 60%; sort by closing time, latest activity, newest or price.
- The chosen row's details sit beside the list, or in a sheet from the bottom on phones and narrow windows (see [Page layout](#page-layout)): the stage, the dates as the shops give them, the estimated closing time in Sydney, the price with the original one, where to buy with every shop's price and closing time, every kit, the ETA and the organiser's newest post. Its buttons open the shop, add the buy to a calendar, start a build with that board in the build planner (`planner.html?board=<id>`), or show the set in the 3D viewer when that has it.
- **☆** follows a set and **★ Following** shows only those. Follows are saved in the browser.
- **Calendar** (next to List) shows the opening day and estimated closing time of every listed buy month by month, with the same search, kind and following filters; on phones it's a list of those days. Tap a buy to open its details. Buys with no dates yet are listed underneath.
- **+ Calendar** in the details adds that buy's opening day and closing time to a phone or computer calendar (an `.ics` file with reminders, or Google Calendar). **Subscribe** in the calendar view adds the whole list to a phone's calendar as a feed that keeps itself up to date.

The daily update also writes the calendar files (`src/groupbuys-calendar.js`): `data/groupbuys/groupbuys.ics`, a feed of every listed buy to subscribe to, and one file per buy in `data/groupbuys/calendar/`, named in the buy's `ics` field. Closing entries are at the estimated closing time, with every shop's time in the notes; opening entries, and closings at the end of a Sydney day, are for the whole day. The reminders are at 9 am the day before a buy closes and 9 am the day it opens. A file only changes when its buy does, or when the shop whose closing time it has closes.

`.github/workflows/groupbuys.yml` runs `tools/update-groupbuys.mjs` every morning (7:37 am Sydney in summer). It reads Geekhack's feeds for threads with new posts (at most 40 threads a run), Communikeys, Alexotos, KeyAtlas, each store and GMK's pages, then merges them. Anything it can't read keeps its previous value. `npm run groupbuys -- --offline` re-derives names, profiles, sizes and 3D viewer matches without fetching.

`tools/test-groupbuys.mjs` (part of `npm test`) checks the parsing and merging against real pages and feeds saved in `tools/fixtures/groupbuys`.

## Keyboard news

`news.html` gathers keyboard news, reviews, commentary and forum discussion, and leaves out group buys, interest checks, pre-orders, raffles and sales (a group buy in trouble still counts as news).

- **Sources** (`SOURCES` in `src/news-lib.js`): the feeds of KBD.news, Alexotos, ThereminGoat, proto[Typist], matt3o, Snacks & Clacks, Tom's Hardware, PC Gamer, TechRadar, Hackaday, Green Keys, Keyboard Treehouse, the Good Keyboard Friends podcast and Keyboard Newswire (a roundup with some Reddit threads in it; Reddit itself has no feeds any more), the KeebTalk and Geekhack forums, Keebpedia's news page, and Hacker News stories with over 40 points. Only the headline, a short extract, the picture's address and the link are saved.
- **What is left out**: sites that post far more than I'd read (`forYou`) only get in with stories that are "For you". A forum thread has to touch on one of the topics, and a question has to be "For you". The Action's log lists everything it left out, with its points.
- **For you**: each story gets points for the topics it mentions (`TOPICS`: my boards, EC, tactiles, GMK/MTNU/DCS, security, shops and industry, makers, TKL and 60%…), in full for the title and half for the extract, and loses some for magnetic gaming boards, artisans, low profile and split boards. Three points or more is "For you". **Read first** is the most relevant of the last three weeks, newer ones favoured.
- **The page** (in the shared [page layout](#page-layout)): the most relevant story large with two more beside it, then the rest as headline rows, newest first, with the source, day and topic under each. Topics are on one line, which phones swipe through. Searching, picking a topic or **Everything** shows rows only.
- **Longer reads**, beside the news (under it on phones): hand-picked in `data/news/picks.json`, each with why it's relevant.
- "New" marks stories gathered since the last visit (saved in this browser).

`.github/workflows/news.yml` runs `tools/update-news.mjs` twice a day and keeps four months of stories. A site that can't be read keeps its earlier stories and is named in the footer. `node tools/test-news.mjs` checks the logic.

## Wallpaper creator

`wallpaper.html` (code in `src/wallpaper.js`) turns photos of my keyboards into wallpapers. It all runs in the browser: photos are kept on the device (IndexedDB) and never uploaded, and the settings are remembered (localStorage).

The picture fills the window, with its screen size, file type, Download and Fix outline on it. The settings are in four tabs (Photos, Style, Colour, Text) beside it, or under it on a phone. `fitView()` makes the picture as big as it goes without running under the buttons, and in small windows also decides whether they stand beside it or above it.

- **Photos**: add, drop or paste them; tap the ones to use and move one to the front. *Try with sample renders* loads three renders from the 3D viewer (`src/img/wallpaper-samples/`).
- **Screens**: the page opens at the size of the screen it's on, until another size is picked. Listed are ultrawide 3440 × 1440 and 2560 × 1080, 32:9 5120 × 1440, 4K, QHD, 5K, MacBook Pro 14", recent iPhones, Pixel Pro XL, Galaxy S25 Ultra and 1080 × 2400 Android phones; any other phone gets its own size added, and there is a custom size. Phone sizes can show a lock screen clock in the preview (it isn't in the file).
- **Cut-out scenes**: each ticked photo (up to four) is deep etched in the browser: whole boards, half boards and close-ups. The model is ISNet, as packed by IMG.LY for their [background remover](https://github.com/imgly/background-removal-js) (AGPL; 88 MB, or 44 MB on a phone, downloaded once from their CDN and cached). It runs on ONNX Runtime (`vendor/onnxruntime/`, MIT). At any one picture size it can miss a part of a board, so it looks at the photo at two or three sizes, and once more with the desk carried on past the photo's edges, which close-ups need. `src/cutout-mask.js` joins its answers into one keyboard-shaped outline, and `src/cutout-edge.js` pulls that onto the photo's own edge and cuts along it. Each step runs in a worker of its own (`src/cutout-worker.js`), so its memory is free again straight after; a phone short of memory gets a smaller look. The cut-out is saved with the photo, and a tilted photo is straightened automatically. `node tools/test-cutout.mjs` checks the steps around the model on drawn boards.
  **Fix outline** is for a photo where the automatic outline isn't right (or there is none): drag its points onto the board's edge, click or tap the line to add one, double-click one to remove it, scroll or pinch to zoom in. *4 corners* starts again with a point at each corner, and *Automatic* goes back to the automatic outline. A line that was moved is straight and slides onto the board's edge in the photo, if that's close by; *Snap to the board's edge* turns that off, and *Round corners* sets how round its corners are. The outline is saved with the photo, and the automatic one never replaces it by itself. It works without the model. `src/outline-path.js` is the geometry and `src/outline-editor.js` the window.
  The boards are then set into a generated scene in one of nine styles, each with five completely different layouts (code in `src/scenes/`, one module per style):
  - *Hyper bloom*: petal storm, macro bloom, aura glow, flower field, neon garden.
  - *Neo noir micro industrial*: spotlight stage, blueprint, spec label, CCTV feed, film still.
  - *Hyper individualism*: clash, zine, sticker bomb, trading card, self portrait.
  - *Digi-cute*: kawaii desktop, pixel world, sticker sheet, Y2K chrome, kawaii crew.
  - *Minimalism*: gallery wall, Swiss grid, mono dark, colour field, ma.
  - *Neo-brutalism*: product card, website hero, shapes playground, grid poster, ticker tape.
  - *Retro serif*: magazine cover, groovy sunset, letterpress ad, paperback, monogram.
  - *Rounded UI / bento*: bento grid, frosted glass, clay toys, app of the day, dashboard.
  - *Retrofuturism*: synthwave sunset, atomic age, mission control, green screen, pulp cover.
  Each style comes in **five versions per monthly edition** (`data/wallpaper/editions/<YYYY-MM>.json`, listed in `index.json`; older editions stay selectable), and the five versions of a style are always five different layouts. See [docs/wallpaper-editions.md](docs/wallpaper-editions.md). A scheduled run designs the next month's edition on the 1st, adding at least one new layout per style, and opens a pull request.
  Every scene has board size and tilt, a decoration amount, Shuffle for a new layout, and (under *Colour*) version colours or colours from the board. The selected board has corner handles to resize it and a round handle to turn it (desktop and touch), and each board keeps its own place, size and turn in every version. The title and second line are set into the design. Drag a board to move it, scroll or pinch to resize, Shift + scroll to tilt.
  **Words in this version**: every word and number a scene draws (headlines, prices, specs, menu items, chart figures, boot logs…) has its own box under *Text*. Changes show live, are kept per version, and ↺ or *Reset* brings back the version's own words. Numbers that drive a shape (battery, meters, stat bars, the dashboard charts) follow what's typed. Rulers, grid marks, barcodes and other texture stay automatic.
  **Sharpen small photos with AI** (on by default): a board whose cut-out is under 2,000 px across (1,400 on a phone) is redrawn 4× bigger (to 4,000 px at most, 2,800 on a phone) with Real-ESRGAN's compact general model ([xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) `realesr-general-x4v3`, BSD-3-Clause) running on the graphics card through TensorFlow.js (WebGL, Apache-2.0). The model is 2.4 MB (`vendor/upscaler/`, converted to float16; see its README), the work happens once per photo and the result is saved with it, and nothing is uploaded. Very small photos come out much sharper, though tiny legends can be guessed rather than read.
- **Photo styles**: Full bleed, Floating (photo on a blurred, glowing or plain backdrop), Collage (all ticked photos, laid out to suit their shapes), Prints (scattered instant-camera prints, shuffle for a new arrangement), Keycap mosaic, Halftone, Palette card (photo and its colour swatches with hex codes).
- **Colour**: a palette is pulled from the first photo; pick its accent. Grades (vivid, faded film, warm, cool, black and white, duotone), vignette and grain.
- **Text**: title and second line in Helvetica, the GMK legend font (OpenCherry) or monospace.
- Drag the preview to move a photo inside its frame; scroll or pinch to zoom. **Download** saves a PNG or JPEG at full size. On an iPhone or iPad *Save* opens the share sheet, which is how a picture gets into Photos there; Android phones save it straight away and have a separate *Share…* button.

## Build planner

`planner.html` (`src/planner.js`, `src/planner.css`) adds up what a build costs in AUD: a board, switches, stabilisers and extras. No keycaps.

- **Boards** are cards for the keyboard group buys that are open or opening (never pre-orders), closing soonest first, with the price of a complete kit. The plates, PCBs and other parts a kit makes you choose are chips under them. Prices come from `data/planner/board-prices.json`, checked by hand; a board that isn't in it yet shows what its shops list, with a warning. Any other board can be added with typed prices.
- **Switches** are the in-stock tactiles from the switch tracker, heaviest bottom-out first, at the cheapest shop. Whole packs are counted for the keys plus spares. The search looks past the weight filter.
- **Stabilisers** and their AUD prices are in `data/planner/parts.js`.
- **The parts list** and its total stay beside the choices from 1,280 px wide. Below that the total is in a bar at the bottom of the window, and its button opens the list in a sheet. Ticking a part off counts it as bought.
- **Builds** are saved in this browser (`mkplanner-builds`). **Copy link** puts the whole build after the address (`#b=`), and opening one adds it as a copy. `planner.html?board=<id>` opens the build with that board, or starts one: the group buy page uses it.

## EC builder

`ec.html` plans an electro-capacitive conversion with DynaCap or MetaPulse parts (`dynacap.html` redirects here). DynaCap housings clip into 1.5 mm plates with DynaCap-style cutouts; MetaPulse housings are OEM-style (Topre-type) and need 1.2 mm plates, so MetaPulse uses Cipulot's General OEM-style plate files and MetaKeebs' own GH60, Snake60 and Toro60 plates. Pick one of my boards or search any board (Cipulot's plate-maker boards, DynaCap kits, boards on the group buy tracker, or a name you type).

- **The page** gives four answers for the board (plate, EC PCB, domes, housings), each the tab of the panel under them. The parts list and its total stay in view beside them (see [Page layout](#page-layout)) and name what can't be bought yet.
- **Plate file**: Cipulot's EC plate maker ([Cipulot/cipulot_ec-plate-maker](https://github.com/Cipulot/cipulot_ec-plate-maker), CC BY-NC-SA 4.0) has DynaCap-style DXF plates for about 50 boards on its universal 60%, 65%, TKL and Alice EC PCBs. The page picks the layout options, links the DXF straight from Cipulot's repo and draws a preview. Boards with their own DynaCap plates (integrated plate kits, DynaPaks) are listed from the shops.
- **Housings**: one 1u housing per key under 2u plus the middle of each spacebar, a 2u housing per 2u–2.75u key, a stabiliser pair and wire per spacebar; a slider, dome and spring per key. From the board's layout file, the plate options, or a standard size (editable).
- **EC PCB** and **cost**: listings with stock from the DynaCap retailers and shops that sell Cipulot's PCBs; each part comes from the cheapest Australian shop with stock, else the cheapest anywhere (`bestOf()`, which prices the dome cards too). **AU shops first** turns the first half of that off. Plates cut from a DXF use an editable estimate. Shipping and GST are not included.

`tools/update-dynacap.mjs` writes `data/dynacap/dynacap.json` (Action `dynacap.yml`, every 6 hours): Cipulot's plate maker (read from its app.js with regular expressions, never run), the Shopify feeds of Keebz N Cables, Daily Clack, DynaCap/Omnitype, Clever Keebs, CannonKeys, Ktechs, Prototypist, Oblotzky, Geon, Deskhero and KBDfans, and ECB exchange rates. Hand-checked facts (PCB families, board kits, the verdict for my boards) are in `data/dynacap/reference.js`. `node tools/test-dynacap.mjs` checks the logic.

## Typing test

`typing.html` (page code in `src/typing.js`, word making and scoring in `src/typing-lib.js`) takes after [Monkeytype](https://monkeytype.com/) and [keybr](https://www.keybr.com/). It all runs in the browser.

- **Time** (15 to 120 seconds) and **Words** (10 to 100): random words from a list, with optional punctuation and numbers.
- **Quote**: a passage from a book, short (up to 120 characters), medium (up to 300) or long.
- **Letters**: starts with six letters and adds one whenever every letter so far reaches the target speed at 90% accuracy. Most words contain the weakest letter; while there are few letters, made-up words fill in. Figures from every other test count too, so letters you already know join at once.
- **No mistakes**: goes on until the first wrong key; the score is how many keys came before it.

**The page** (in the shared [page layout](#page-layout)) has the test's settings on one line, then the test, then the scores in four tabs: Progress, Your keys, Keyboards and Recent. What goes with the open tab sits beside the tabs: which scores to show, or how to colour the keys. The page remembers the tab, and a link such as `typing.html#keys` opens one.

**Scoring.** *Speed* is the characters in correctly typed words, with their spaces, divided by five, per minute. *Raw* counts everything left standing. *Accuracy* is right key presses out of all of them, corrected or not. *Consistency* maps how much the speed varies from second to second onto 0 to 100. A run isn't kept when its words had been seen before, when typing stopped for more than 10 seconds, or when more than half the keys were wrong.

**Scores and keys.** Each score carries the keyboard picked above the test, so speeds on the Pangea, Neo65 and Constellation can be compared. The key map draws that board from `data/boards` and colours each key by its recent speed (about its last 30 timed presses) or accuracy (about its last 50). Everything is in this browser's localStorage: `mkplanner-typing` (settings), `mkplanner-typing-results` (the last 3,000 scores) and `mkplanner-typing-keys`.

**Words.** `data/typing/words.js` has two hand-made lists, a wider one from [SCOWL](http://wordlist.aspell.net/) (licence in `data/typing/SCOWL-LICENSE.txt`) and one of keyboard terms, all in Australian spelling. `data/typing/quotes.js` has passages from Austen, Carroll, Melville, Milton and Shakespeare, cut from Project Gutenberg texts.

`node tools/test-typing.mjs` (part of `npm test`) checks the word making, scoring, records and per-key figures.

## Typing racer

`typing-racer.html` is the first of the typing games. The games are listed once, in `GAMES` in `src/nav.js`: one with `ready: true` gets a link under "Typing games" in the site menu and a card on `games.html` (`src/games.js`), with its picture from `src/img/games/<id>.png`. The card also says how far you've got, from what the game has saved: that line is the `about` of its entry in `PARTS` in `src/games-backup-lib.js`. Every game has a *Full screen* button (`src/fullscreen.js`), which stays hidden in a browser that can't do it.

- **Driving.** One right key is one key's length of road. The first slip in a word skids the car, and the next three right keys only steady it. Thirty clean keys in a row fire the nitro, worth three more. Going back to fix a slip is optional, and letters typed again don't pay twice.
- **Tracks.** Sunset Coast (200 keys, common words), Neon City (260, keyboard talk), Keycap Canyon (300, capitals and punctuation) and Snow Pass (360, harder words). The words change every race; the road doesn't.
- **Rivals.** A pace car at a set speed, or at the average of the last ten typing tests, and a ghost of the best run on each keyboard, so the Pangea can race the Neo65. Up to four at once.
- **Code.** `src/racer-lib.js` has the rules, times and ghosts (checked by `tools/test-typing-racer.mjs`, part of `npm test`), `src/racer.js` the page, `src/racer-scene.js` the road, `src/racer-sprites.js` the pixel art and `src/racer-sound.js` the sounds. Everything is drawn and played in code: the cars are small voxel models rendered from 64 sides, so there are no image or sound files.
- **Saved** in this browser's localStorage: `mkplanner-racer` (settings) and `mkplanner-racer-ghosts` (the best run on each track with each keyboard). Key presses also go into `mkplanner-typing-keys`, the typing test's key map; race times don't mix with the typing test's scores.

### Backing up progress

The bottom of `games.html` downloads the games' progress as one file and restores it, in this browser or another (`src/games-backup.js`, with the file's rules in `src/games-backup-lib.js`). A backup holds every localStorage key that starts with `mkplanner-racer`, `mkplanner-shooter` or `mkplanner-typing`, so it takes in the typing test's scores and key map too, and a new game is covered if its keys start with `mkplanner-typing-<id>`. Give the game a line in `PARTS` there to say how far along it is. Restoring replaces what's there, a part at a time, and can be undone until the page is closed. `tools/test-typing-backup.mjs` checks it.

## Typing shooter

`typing-shooter.html` is Bottom Out, one of the typing games listed in `GAMES` in `src/nav.js`. Creatures made of keyboard parts come at you carrying words, and typing a word shoots its creature.

- **Pace.** The one difficulty setting is a typing speed, 10 to 120 wpm. Every creature gets long enough to type everything on the screen at that speed, plus a moment to spot it. It starts at about three quarters of the average of the last ten typing tests, or at 30 wpm without any.
- **Typing.** The first letter picks the creature whose word starts with it, and no two on the screen start alike. A letter in a yellow box is a shot coming at you, and can be hit halfway through a word. Backspace lets go of a word. The word on a mug of coffee heals, and the one on a drum blows up everything but a boss.
- **Floors.** Stores, Moulding hall and Test lab are plans in `src/shooter/levels.js`: rooms, doors, a path you're walked along, and stops with a list of who turns up. The Night shift is one room that never ends, and each wave adds 12% of the starting pace.
- **Points.** Ten a letter and 15 a shot knocked down, times a multiplier that grows every 20 right letters in a row, up to 8. A finished floor adds up to 1,000 for accuracy and 500 for health.
- **Code.** `src/shooter/game.js` is the game itself and knows nothing of the page, with its rules in `rules.js`. `engine.js` draws the rooms a column at a time into a small 256-colour picture, without WebGL. `textures.js` and `sprites.js` work out all the art in code (the creatures are little 3D models, lit and turned into pixels by `sculpt.js`), and `sound.js` makes the noises and tunes, so there are no image or sound files. `src/typing-shooter.js` is the page.
- **Saved** in this browser's localStorage: `mkplanner-shooter` (settings), `mkplanner-shooter-runs` (scores) and `mkplanner-shooter-checkpoint` (a three-floor run, saved each time a floor is cleared so it can be carried on later, and removed when the run ends). Letters typed inside words also go into `mkplanner-typing-keys`, the typing test's key map.

`node tools/test-typing-shooter.mjs` (part of `npm test`) walks every floor and has a pretend typist play them all: it must win at the pace that's set and lose at 40% of it. Add `-v` to see how each game went.

## Typing RPG

`typing-rpg.html`, *Legends of Thockmoor*: an old school role-playing game played by typing. You are an Escape keycap winning back the letters stolen from the Great Board, over five maps with a boss at the end of each but the first.

- **Code.** `src/typing-rpg-lib.js` has the rules (typing, damage, levels, words) and touches no page, `src/typing-rpg-world.js` the maps (as text, with a key at the top), people, foes and lines, `src/typing-rpg-art.js` all the pixel art, drawn by code on the little grid in `src/pixel-pad.js`, `src/typing-rpg-sound.js` the sounds, and `src/typing-rpg.js` the game itself.
- **Fights.** Each move shows words; typing them does the move. There is no clock on your turn. Speed is judged against the player's own running average (it starts from their latest typing test scores), so fights are as hard at 25 wpm as at 110. No slips is a critical hit. A foe's words must be typed before the bar runs out, and a clean block takes no damage.
- **Focus** uses words full of the player's weakest letters, from the typing test's key figures (`mkplanner-typing-keys`). Keys typed in fights are added to those figures, but nothing is added to the typing test's scores.
- **Keyboards.** The Pangea hits harder, the Neo65 gives more MP and time to block, the Constellation lands bigger criticals.
- **Saving.** One game, in localStorage under `mkplanner-typing-rpg`, saved after every fight, conversation and change of map.

`tools/test-typing-rpg.mjs` (part of `npm test`) checks that every map can be walked and is guarded by its boss, then has pretend typists of four kinds fight every foe and boss; add `--fights` to print how each boss went when changing the balance.

## Typing monsters

`typing-monsters.html`, *Wildcaps*: catch wild monsters in blank keycaps, train a team of four, and win the legends of six keepers to challenge the champion, over seven maps. It takes about an hour at 55 wpm. The monsters, their names and their art are all original.

- **Elements.** Six in a ring: fire, frost, leaf, spark, water, stone. Each does 40% more to the next two and about 30% less to the two before it, so none is best. Every monster also has a move of a second element, which reaches something its own can't.
- **Monsters.** Twelve families of two, and the Qwertyrant. Health, attack, guard and speed multiply to the same number for every one of them, so a monster that's better at one thing is worse at another. Grown ones get 7% more health, attack and guard.
- **Battles.** Turns go by speed. A quick move earns a charge and the others spend them; the heavy one does something extra (burns, slows, drains and so on) if it's typed without a slip. Typing is judged against the player's own running pace, as in the RPG. The other side's words are typed against a bar, to take up to 40% off a hit.
- **Catching.** Three words, each against its own bar. The more worn out the monster, the longer the bars last. There is no luck in it.
- **Code.** `src/typing-monsters-lib.js` has the rules and the monsters and touches no page, `src/typing-monsters-world.js` the maps, people and what lives where, `src/typing-monsters-art.js` the monsters' art, and `src/typing-monsters.js` the game itself. Typing rules, maps' and people's art and the sounds come from the RPG's files.
- **Saving.** One game, in localStorage under `mkplanner-typing-monsters`, saved after every battle, conversation and change of map, and when the page is closed on the map (`mkplanner-typing-monsters-sound` is the sound switch). A save is checked as it's read, since it can come from a backup file. Keys typed in battles go into `mkplanner-typing-keys`, the typing test's key map.

`node tools/test-typing-monsters.mjs` (part of `npm test`) checks the elements, monsters and maps, has every monster fight every other to see that none wins too often, and has pretend typists of four kinds play the whole game with each starter. Add `--battles` to print the win rates and how each keeper went; look at them before changing any numbers.
