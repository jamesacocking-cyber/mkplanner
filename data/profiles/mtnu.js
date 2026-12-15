// MTNU profile (designed by Matt3o, made by GMK; double-shot PBT).
//
// No official dimensions are published. What is known from the designer's posts:
// - Spherical top, rounded/sculpted sides, "medium height", roughly Cherry height or a
//   bit taller, between MT3 and DSA.
// - Row set R1-1-2-3-4-4 (F row uses R1 in the first round).
// - Home row (R3) angle is 4° (MT3 is 7°, SA is 0°); other rows are "less steep than Cherry".
// - Footprint ~0.1 mm smaller than MT3; walls ~1.5-1.6 mm.
// - Deep-dish homing keys.
// Values below are ESTIMATES built from those notes, scaling KeyV2's MT3 angles by 4/6 and
// taking heights slightly above GMK Cherry. Tune them in the viewer (step 2) against
// matt3o.com/mtnu-pre-order-phase-starts-now/images/Profile_Comparison.png.
//
// topTiltDeg: KeyV2 convention, positive = front edge higher (top faces away from you).

export default {
  id: 'mtnu',
  name: 'MTNU',
  manufacturer: 'GMK (design by Matt3o)',
  material: 'PBT doubleshot',
  rowAssignment: { F: 'R1', N: 'R1', Q: 'R2', A: 'R3', Z: 'R4', B: 'R4' },
  bottom: { widthMm: 18.25, depthMm: 18.5 },
  top: { widthMm: 13.4, depthMm: 13.6, skewBackMm: 0.5 },
  dish: { type: 'spherical', depthMm: 1.0, homingDepthMm: 1.6 },
  cornerRadiusMm: 1.2,
  sideSculpting: 'rounded',
  rows: {
    R1: { heightMm: 10.0, topTiltDeg: -4 },
    R2: { heightMm: 8.2, topTiltDeg: -4 },
    R3: { heightMm: 7.6, topTiltDeg: 4 },
    R4: { heightMm: 8.2, topTiltDeg: 8 },
  },
  confidence: 'Estimated: shape notes from the designer, numbers to be tuned visually.',
  sources: [
    'https://matt3o.com/a-new-keycap-profile-is-in-the-work/',
    'https://matt3o.com/mtnu-september-update/',
    'https://matt3o.com/mtnu-pre-order-phase-starts-now/',
    'https://gmk.net/en/products/keycaps-keyboards-accessories/mtnu-keycaps',
    'https://github.com/rsheldiii/KeyV2/blob/master/src/key_profiles/mt3.scad (MT3 reference)',
  ],
};
