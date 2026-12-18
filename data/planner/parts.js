// Prices for the build planner (planner.html). Every price here is a starting point the
// page lets you overwrite, so check the shop before buying. "cur" is the currency the shop
// charges in; US dollars are converted to AUD with the rate the switch tracker fetches daily.
// Checked 18 Dec 2026.

// Boards: the three James owns, so the planner treats them as owned unless you untick that.
export const boardPrices = {
  'pangea-fullsize': {
    amt: 340, cur: 'USD', note: 'Milktooth estimate for the Pangea full size',
    url: 'https://milktooth.com/catalog/item/bowl-keyboards-pangea-mini-0304',
  },
  neo65: {
    amt: 99.99, cur: 'USD', note: 'Divinikey: case, weight and tri-mode hotswap PCB; plate sold separately',
    url: 'https://divinikey.com/products/qwertykeys-neo65-case-and-weight',
  },
  constellation: {
    amt: 269, cur: 'USD', note: 'Milktooth estimate for the polycarbonate Constellation',
    url: 'https://milktooth.com/catalog/item/aeboards-constellation-0291-polycarbonate',
  },
};

// PCB screw-in stabilisers (all three boards take them).
//   set:     a bundle with `twoU` 2u stabs plus a 6.25u and a 7u wire (covers one spacebar)
//   extra2u: an add-on pack of `twoU` 2u stabs for boards needing more than the set has
//   each:    sold one stabiliser at a time, any size
// With a set but no add-on, extra 2u stabs are covered by buying another set.
export const stabs = [
  {
    id: 'tx-ap-screw', name: 'TX AP screw-in (Rev 4)', cur: 'USD',
    set: { amt: 11, twoU: 4, label: 'base set (4 × 2u, 6.25u and 7u wires)' },
    extra2u: { amt: 11, twoU: 3, label: '2u set (3 × 2u)' },
    url: 'https://divinikey.com/products/tx-ap-screw-in-stabilizers',
  },
  {
    id: 'durock-v3-screw', name: 'Durock V3 screw-in', cur: 'USD',
    set: { amt: 13.99, twoU: 4, label: 'standard set (4 × 2u, 6.25u, 7u wire)' },
    url: 'https://divinikey.com/products/durock-v3-stabilizers-screw-in',
  },
  {
    id: 'durock-v2-screw', name: 'Durock V2 screw-in', cur: 'USD',
    each: { amt: 3.5, label: 'per stabiliser, any size' },
    url: 'https://divinikey.com/products/durock-v2-stabilizers-screw-in',
  },
];

// Rough group buy prices for GMK kits, used until you type the real price in.
// GMK base kits have run about US$120 to US$150 at Divinikey, CannonKeys and KBDfans in 2026.
export const kitEstimates = [
  { match: /artisan/i, amt: 60 },
  { match: /space|bars/i, amt: 40 },
  { match: /num|40s|forties/i, amt: 55 },
  { match: /novelt/i, amt: 50 },
  { match: /alpha|mods?\b|accent|icon/i, amt: 70 },
  { match: /international|norde|iso|ergo|extension|addition|rama/i, amt: 50 },
  { match: /base|core|all|standard|set/i, amt: 135 },
];
export const kitEstimate = (kit) => kitEstimates.find((e) => e.match.test(kit))?.amt ?? 50;

// Quick-add rows in the Extras section (prices left blank for you to fill in).
export const extraPresets = ['Plate', 'Switch lube', 'Switch films', 'Shipping', 'Import GST'];
