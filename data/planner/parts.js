// Stabiliser prices for the build planner (planner.html), in what each shop charges Australians
// (Shopify pages read with ?country=AU). `cur` is the shop's currency; the page shows AUD.
// Checked 28 Dec 2026 (Typeplus x YIKB 29 Dec). James only wants these two. `stock` notes where a set is sold out.
//
// PCB screw-in stabilisers.
//   set:     a bundle with `twoU` 2u stabs plus spacebar wires (covers one spacebar)
//   extra2u: an add-on pack of `twoU` 2u stabs for boards needing more than the set has
//   each:    sold one stabiliser at a time; `amt` per 2u, `spacebar` for the 6.25u or 7u
// With a set but no add-on, extra 2u stabs are covered by buying another set.
export const stabs = [
  {
    // James's preferred stabilisers (2026-12-19).
    id: 'swagkeys-knight-v4', name: 'Swagkeys Knight V4 screw-in', cur: 'AUD', shop: 'RNDKBD (Canada)',
    set: { amt: 21.79, twoU: 4, label: 'set (4 × 2u, 6.25u and 7u wires)' },
    url: 'https://rndkbd.com/products/swagkeys-knight-stabilizers-v4',
    stock: 'On sale at RNDKBD (usually A$28.33), for 1.6 mm PCBs; the 1.2 mm version is sold out. Also in stock at OZO Keyboards (UK) for A$33. Sold out at Divinikey, UniKeys, CannonKeys, Omnitype and Prototypist.',
  },
  {
    // James wants only Knight V4 and YIKB stabilisers (2026-12-29).
    id: 'typeplus-yikb', name: 'Typeplus x YIKB screw-in', cur: 'AUD', shop: 'Keebz N Cables',
    set: { amt: 25, twoU: 4, label: 'set (4 × 2u, 6.25u and 7u wires)' },
    url: 'https://www.keebzncables.com/products/typeplus-x-yikb-screw-in-stabilisers',
    stock: 'In stock at Keebz N Cables, an Australian shop; also in stock at Divinikey for A$29.',
  },
];

// Keys (so switches) and 2u stabilisers for a board size, used until you type the real count.
export const sizes = [
  { match: /\b(40|4[0-9])\s*%|\b40s?\b/i, label: '40%', keys: 47, twoU: 2 },
  { match: /\b(60|6[0-4])\s*%|\b60\b|hhkb/i, label: '60%', keys: 61, twoU: 4 },
  { match: /\b(65|6[5-9])\s*%|\b65\b|\b6[5-8]\b/i, label: '65%', keys: 68, twoU: 4 },
  { match: /\b(75|7[0-9])\s*%|\b75\b/i, label: '75%', keys: 84, twoU: 4 },
  { match: /tkl|tenkeyless|\b80\s*%|\b87\b|\b88\b/i, label: 'TKL', keys: 87, twoU: 4 },
  { match: /\b(96|98|1800)\b|\b9[0-9]\s*%/i, label: '96%', keys: 100, twoU: 6 },
  { match: /full[\s-]?size|\b10[0-9]\b|\b100\s*%|\b122\b/i, label: 'Full size', keys: 104, twoU: 7 },
];

// Quick-add rows in the Extras section (prices left blank for you to fill in).
export const extraPresets = ['Switch lube', 'Switch films', 'Shipping', 'Import GST'];
