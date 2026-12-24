// MTNU profile (designed by Matt3o, made by GMK; double-shot PBT).
//
// No official dimensions are published. What is known from the designer's posts:
// - Spherical top, rounded/sculpted sides, "medium height", roughly Cherry height or a
//   bit taller, between MT3 and DSA.
// - Row set R1-1-2-3-4-4 (F row uses R1 in the first round).
// - Home row (R3) angle is 4° (MT3 is 7°, SA is 0°); other rows are "less steep than Cherry".
// - Footprint ~0.1 mm smaller than MT3; walls ~1.5-1.6 mm.
// - Deep-dish homing keys.
// Heights and tilts below were MEASURED from Matt3o's side-by-side render
// (matt3o.com/mtnu-pre-order-phase-starts-now/images/Profile_Comparison.png), which shows
// Cherry and MTNU R1-R4 at the same scale. The render's Cherry silhouettes fit the KeyV2
// Cherry heights exactly with one linear scale + offset (8.6 px/mm), and that same fit was
// applied to the MTNU silhouettes. Tilts were scaled by the ratio between KeyV2's Cherry
// tilts and the Cherry tilts read off the render. Home-row tilt matches the designer's 4°.
// The top's outline (size, corners, bowed edges) was measured (2026-12-24) from a photo of a
// real WoB set taken straight down, at one key pitch = 19.05 mm; the outline below follows the
// 1u, 1.5u and 2.25u caps in it to about 0.15 mm. Footprint and dish depth are still estimates.
//
// topTiltDeg: KeyV2 convention, positive = front edge higher (top faces away from you).

export default {
  id: 'mtnu',
  name: 'MTNU',
  manufacturer: 'GMK (design by Matt3o)',
  material: 'PBT doubleshot',
  rowAssignment: { F: 'R1', N: 'R1', Q: 'R2', A: 'R3', Z: 'R4', B: 'R4' },
  bottom: { widthMm: 18.25, depthMm: 18.5 },
  top: { widthMm: 12.8, depthMm: 13.4, skewBackMm: 0.5 },
  dish: { type: 'spherical', depthMm: 1.0, homingDepthMm: 1.6 },
  cornerRadiusMm: { bottom: 1.6, top: 2.7 },
  topEdgeRadiusMm: 0.5,
  edgeBowMm: { sides: 0.4, ends: 0.85 }, // how far the middles of the top's edges stand out
  sideBulgeMm: 0.7, // rounded, slightly convex sides
  rows: {
    R1: { heightMm: 8.5, topTiltDeg: -4 },
    R2: { heightMm: 6.5, topTiltDeg: -5 },
    R3: { heightMm: 6.0, topTiltDeg: 4 },
    R4: { heightMm: 6.4, topTiltDeg: 9.5 },
  },
  confidence: 'Row heights and angles measured from the designer\'s comparison render, top shape from a photo; footprint estimated.',
  sources: [
    'https://matt3o.com/a-new-keycap-profile-is-in-the-work/',
    'https://matt3o.com/mtnu-september-update/',
    'https://matt3o.com/mtnu-pre-order-phase-starts-now/',
    'https://gmk.net/en/products/keycaps-keyboards-accessories/mtnu-keycaps',
    'https://github.com/rsheldiii/KeyV2/blob/master/src/key_profiles/mt3.scad (MT3 reference)',
  ],
};
