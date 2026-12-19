// Stabiliser prices for the build planner (planner.html). Shops charge in US dollars; the page
// shows everything in AUD, converted with the rate the switch tracker fetches. Checked 19 Dec 2026.
//
// PCB screw-in stabilisers.
//   set:     a bundle with `twoU` 2u stabs plus spacebar wires (covers one spacebar)
//   extra2u: an add-on pack of `twoU` 2u stabs for boards needing more than the set has
//   each:    sold one stabiliser at a time, any size
// With a set but no add-on, extra 2u stabs are covered by buying another set.
export const stabs = [
  {
    // James's preferred stabilisers (2026-12-19).
    id: 'swagkeys-knight-v4', name: 'Swagkeys Knight V4 screw-in', cur: 'USD',
    set: { amt: 15, twoU: 4, label: 'set (4 × 2u, 6.25u and 7u wires)' },
    url: 'https://divinikey.com/products/swagkeys-knight-stabilizers',
  },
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
