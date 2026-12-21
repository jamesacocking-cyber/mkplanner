// Hand-checked reference data for the Dynacap build planner (dynacap.html). Everything that a
// shop feed or Cipulot's plate maker can tell us is read by tools/update-dynacap.mjs into
// dynacap.json; this file holds what they can't: which EC PCB each universal plate belongs to,
// boards with their own DynaCap kits, and the verdict for James's own boards.
// Checked 20 Dec 2026 (dynacap.io plates, PCBs, DynaPaks and retailers pages; Cipulot's plate maker).

// Cipulot's universal EC PCBs and Omnitype's DynaCap versions of them, by plate-maker family.
// match: finds the PCB in shop listings (product or variant name).
export const PCB_FAMILIES = {
  '60': { label: '60% EC PCB', names: ['Cipulot EC60X SE', 'DynaCap DC60'], match: /\bec\s?-?60\s?x|\bdc\s?-?60\b(?!.*derivative)/i },
  '65': { label: '65% EC PCB', names: ['Cipulot EC65X', 'DynaCap DC65'], match: /\bec\s?-?65\s?x|\bdc\s?-?65\b(?!.*kohaku)|\bdyna\s?65\b/i },
  tkl: { label: 'TKL EC PCB', names: ['Cipulot EC TKL X SE'], match: /\bec\s?-?tkl\s?x/i },
  alice: { label: 'Alice EC PCB', names: ['Cipulot EC Alice X'], match: /\bec\s?-?alice/i },
};

// Boards with their own DynaCap parts (not, or not only, a Cipulot plate file). size: layout for
// the housing count when there's no plate-maker layout. plateMatch / pcbMatch find the shop
// listings. complete: the DynaPak is a whole kit, so there's nothing else to buy.
export const KITS = [
  {
    id: 'jjw-derivative', name: 'JJW Derivative', aliases: ['Derivative'], size: '60%',
    plateMatch: /derivative.*plate/i, pcbMatch: /dc\s?-?60.*derivative/i, integrated: true,
    note: 'Omnitype makes an integrated DynaCap plate kit (housings machined into the plate) and a DC60 PCB for it.',
    source: 'https://dynacap.io/collections/dynacap-plates',
  },
  {
    id: 'singa-kohaku', name: 'Singa Kohaku', aliases: ['Kohaku'], size: '65%',
    plateMatch: /kohaku.*plate/i, pcbMatch: /dc\s?-?65.*kohaku|kohaku.*pcb/i, integrated: true,
    note: 'Omnitype makes an integrated DynaCap plate kit and a DC65 PCB for it.',
    source: 'https://dynacap.io/collections/dynacap-plates',
  },
  {
    id: 'bauer-lite', name: 'Bauer Lite', aliases: ['Omnitype Bauer Lite'], size: '65%',
    plateMatch: /bauer lite.*plate/i, pcbMatch: /bauer lite.*pcb|bauer ec pcb/i, plateMaker: { family: '65', board: 'Bauer_Lite' },
    note: 'Omnitype sells a DynaCap plate for it, and it is on Cipulot\'s 65% plate maker too.',
    source: 'https://dynacap.io/collections/dynacap-plates',
  },
  {
    id: 'heavy-grail', name: 'Heavy Grail', aliases: ['Grail'], size: null,
    plateMatch: /heavy grail.*plate/i, pcbMatch: null,
    note: 'Omnitype made a DynaCap plate for it. Pick the layout size to count housings.',
    source: 'https://dynacap.io/collections/dynacap-plates',
  },
  {
    id: 'cat60', name: 'CAT 60', aliases: ['CAT60', 'Cat 60'], size: '60%', plateMatch: /cat\s?60.*plate/i, pcbMatch: /cat\s?60.*pcb|\bdc\s?-?60\b(?!.*derivative)/i,
    note: 'Omnitype lists the CAT 60 as a DynaCap board; the standard DC60 PCB fits.',
    source: 'https://dynacap.io/products/cat-60',
  },
  { id: 'bauer-65', name: 'Bauer 65', aliases: ['Bauer65'], size: '65%', dynapakMatch: /bauer 65 dynapak/i, note: 'Had its own DynaPak in a group buy that has closed.', source: 'https://dynacap.io/collections/dynapaks' },
  { id: 'enso-e', name: 'Enso-E', aliases: ['Enso E', 'Enso'], size: null, dynapakMatch: /enso.*dynapak/i, complete: true, note: 'Had a complete DynaPak build kit in a group buy that has closed.', source: 'https://dynacap.io/collections/dynapaks' },
  { id: 'wing', name: 'Wing', aliases: [], size: null, dynapakMatch: /wing dynapak/i, pcbMatch: /wing.*pcb/i, note: 'Had its own DynaPak in a group buy that has closed.', source: 'https://dynacap.io/collections/dynapaks' },
  { id: 'tofu60-3', name: 'KBDfans Tofu60 3.0 EC', aliases: ['Tofu60 3.0', 'Tofu60 EC'], size: '60%', plateMatch: /tofu60.*(?:ec|dynacap)/i, pcbMatch: /tofu60.*ec/i, plateMaker: { family: '60', board: 'Tofu60_3_0' }, note: 'KBDfans sells an EC DIY kit, and the Tofu60 3.0 is on Cipulot\'s 60% plate maker.', source: 'https://kbdfans.com/products/tofu60-3-0-ec-diy-kit' },
  { id: 'agar-mini', name: 'KBDfans Agar Mini', aliases: ['Agar Mini'], size: '60%', plateMatch: /agar mini.*dynacap/i, note: 'KBDfans sells a DynaCap barebone kit (plate and PCB included).', source: 'https://kbdfans.com/products/agar-mini-dynacap-barebone-kit' },
  { id: 'ck980c', name: 'CK980C', aliases: ['CK980'], size: '96%', note: 'RNDKBD ran a DynaCap kit group buy (plate and PCB included).', source: 'https://rndkbd.com/products/ck980c-dynacap' },
  { id: 'blue-ridge', name: 'Blue Ridge', aliases: [], size: null, dynapakMatch: /blue ridge/i, note: 'DynaCap lists Blue Ridge DynaPaks at Clever Keebs, CannonKeys, Prototypist and Ktechs.', source: 'https://dynacap.io/retailers' },
  { id: 'lily-r2', name: 'Lily R2', aliases: ['Lily'], size: null, dynapakMatch: /lily/i, note: 'DynaCap lists Lily R2 DynaPaks at NovelKeys, Oblotzky, Geon Works, Type Plus and Daily Clack (Australia).', source: 'https://dynacap.io/retailers' },
];

// James's boards (data/boards). verdict: what was found for each, 20 Dec 2026.
export const MY_BOARDS = {
  'pangea-fullsize': {
    name: 'Bowl Pangea full size',
    plate: 'No DynaCap plate file. Cipulot\'s plate maker has the Pangea Mini (60%), not the full size, and nobody sells a DynaCap plate for it.',
    pcb: 'No EC PCB. Bowl only makes MX PCBs for the full size, and Cipulot has no full-size universal EC PCB.',
    near: 'Pangea_Mini',
  },
  neo65: {
    name: 'Qwertykeys Neo65',
    plate: 'No DynaCap plate file. The Neo65 isn\'t on Cipulot\'s 65% plate maker.',
    pcb: 'No EC PCB. Qwertykeys sells hotswap, solder, tri-mode and Sonic HE (Hall effect) PCBs for it, but no EC PCB, and the EC65X isn\'t listed as fitting its case.',
  },
  constellation: {
    name: 'AEBoards Constellation',
    plate: 'No DynaCap plate file, and nobody sells one.',
    pcb: 'No EC PCB. AEBoards\' own EC parts (the Satellite EC upgrade kit) use Naevies, which DynaCap says aren\'t compatible with its parts.',
  },
};

// A plate made from a DXF: rough price to have a 1.5 mm plate laser cut and shipped within
// Australia, by material. Estimates only (no shop publishes a price without a file): you
// overwrite them with your quote. Stainless is James's preference (2026-12-20).
export const PLATE_MATERIALS = [
  { id: 'stainless', label: '304 stainless steel', est: { '60': 85, '65': 90, tkl: 110, alice: 100, other: 95 } },
  { id: 'aluminium', label: '5052 aluminium', est: { '60': 60, '65': 65, tkl: 80, alice: 75, other: 70 } },
  { id: 'brass', label: 'Brass', est: { '60': 120, '65': 130, tkl: 160, alice: 145, other: 140 } },
];
export const PLATE_FAB_ESTIMATE = PLATE_MATERIALS[0].est;

// Who can help with a DynaCap plate (checked 20 Dec 2026). design: people who draw the plate
// file; cut: laser cutters that take a DXF. Stainless: DynaCap housings clip into 1.5 mm plates
// (1.2 mm with DynaCap gaskets), and the cutouts need a tight tolerance, so ask for 1.5 mm
// 304 stainless with the cut lines as drawn (no kerf allowance added) and deburred edges.
export const PLATE_HELP = {
  design: [
    { name: 'Cipulot\'s EC Plate Maker', where: 'Free, online', url: 'https://github.com/Cipulot/cipulot_ec-plate-maker',
      what: 'Ready DynaCap-style DXFs for about 50 boards on Cipulot\'s universal EC PCBs. Start here: if your board is listed, no design is needed.' },
    { name: 'Hade (via Keebz N Cables\' Discord)', where: 'Australia', url: 'https://www.keebzncables.com/products/cipulot-ec-pcbs-and-daughterboards',
      what: 'Keebz N Cables says custom DynaCap/EC plates can be requested from Hade on their Discord. The closest option for a board that isn\'t on the plate maker.' },
    { name: 'Cipulot (Luca Sevá)', where: 'Italy, by email or Discord', url: 'https://cipulot.squarespace.com',
      what: 'Designs EC PCBs and the plate makers. Commissions for EC PCB design; ask about a plate for a board he doesn\'t list. cipulot@gmail.com, Discord "cipulot".' },
    { name: 'Mechboards design and production', where: 'UK', url: 'https://mechboards.co.uk/pages/design-production-services',
      what: 'CAD design of custom cases and plates, plus laser cutting. Email help@mechboards.co.uk with the board and the DynaCap plate spec.' },
    { name: 'DIY from Cipulot\'s spec', where: 'Free', url: 'https://raw.githubusercontent.com/Cipulot/ec60x-plate-maker/main/EC_Plate_Specifications.pdf',
      what: 'Cipulot\'s EC plate specification gives the DynaCap cutouts. Redraw your case\'s MX plate (from the maker\'s files or a measured plate) with those cutouts.' },
  ],
  cut: [
    { name: 'Lasercorp', where: 'Sydney (North Richmond, NSW)', url: 'https://www.lasercorp.com.au/', stainless: true,
      what: 'Instant price from a DXF (1:1, millimetres). 304 stainless up to 12 mm, no minimum order, ships Australia-wide. Offers tapping (and deburring) as an extra-cost add-on.' },
    { name: 'O\'Brien Engineering', where: 'Sydney (Silverwater, NSW)', url: 'https://obrieneng.com.au/', stainless: true,
      what: 'Upload a DXF for an instant quote, pick the material, thickness and finish. Tapping isn't listed: ask. (02) 9648 0488.' },
    { name: 'Ferracut', where: 'Melbourne (Dandenong, VIC)', url: 'https://ferracut.com.au/', stainless: true,
      what: 'Instant price from a DXF or DWG in under 30 seconds, stainless up to 12 mm, dispatched within 5 business days, ships Australia-wide. Tapping isn\'t listed: ask (store@magaholdings.com.au).' },
    { name: 'JLCCNC sheet metal', where: 'China, ships to Australia', url: 'https://jlccnc.com/sheet-metal-fabrication', stainless: true,
      what: '201 and 304 stainless in 1.5 mm, made in 2–5 business days. Likely cheaper than local cutters for one plate, but allow for shipping time. Deburred as standard; tapping isn\'t listed, so ask.' },
    { name: 'Kerf', where: 'Melbourne', url: 'https://kerf.au/laser-cutting', stainless: false,
      what: 'Instant DXF pricing, but its stainless starts at 3 mm (too thick for DynaCap), and new orders are paused until mid January. Fine for aluminium.' },
    { name: 'Pantheon Keys', where: 'Singapore', url: 'https://pantheonkeys.com/products/custom-keyboard-plate-cutting-service', stainless: false,
      what: 'A keyboard plate cutting service (aluminium SGD 49, brass SGD 64, plastics, carbon fibre). No stainless steel.' },
  ],
};

// Shops in Australia first, then by how cheap shipping to Sydney usually is.
export const SHOP_ORDER = ['keebzncables', 'dailyclack', 'ktechs', 'metakeebs', 'dynacap', 'cleverkeebs', 'cannonkeys', 'divinikey', 'unikeys', 'kbdfans', 'geon', 'prototypist', 'oblotzky', 'monacokeys', 'deskhero'];
