// Signature Plastics DCS profile (sculpted, cylindrical top; SP doubleshot ABS).
//
// Numbers come from the KeyV2 OpenSCAD keycap library's dcs_row()
// (github.com/rsheldiii/KeyV2, src/key_profiles/dcs.scad), which follows SP's published
// DCS family: 18.16 mm footprint, top 6 mm narrower and 4 mm shallower than the bottom,
// top shifted 1.75 mm towards the back, 0.5 mm cylindrical dish.
//
// SP names the rows differently from Cherry: R5 is the F row (tallest, tilted back),
// R1 the number row, R2 QWERTY, R3 home row and R4 the two bottom rows.
//
// topTiltDeg: KeyV2 convention, positive = front edge higher (top faces away from you).

export default {
  id: 'dcs',
  name: 'Signature Plastics DCS',
  manufacturer: 'Signature Plastics',
  material: 'ABS doubleshot',
  rowAssignment: { F: 'R5', N: 'R1', Q: 'R2', A: 'R3', Z: 'R4', B: 'R4' },
  bottom: { widthMm: 18.16, depthMm: 18.16 },
  top: { widthMm: 12.16, depthMm: 14.16, skewBackMm: 1.75 },
  dish: { type: 'cylindrical', depthMm: 0.5 },
  cornerRadiusMm: { bottom: 1.0, top: 2.0 },
  topEdgeRadiusMm: 0.7,
  sideBulgeMm: 0,
  rows: {
    R5: { heightMm: 11.5, topTiltDeg: -6 },
    R1: { heightMm: 8.5, topTiltDeg: -1 },
    R2: { heightMm: 7.5, topTiltDeg: 3 },
    R3: { heightMm: 6.0, topTiltDeg: 7 },
    R4: { heightMm: 6.0, topTiltDeg: 16 },
  },
  confidence: 'Good: community model built from Signature Plastics\' DCS specifications.',
  sources: [
    'https://github.com/rsheldiii/KeyV2/blob/master/src/key_profiles/dcs.scad',
  ],
};
