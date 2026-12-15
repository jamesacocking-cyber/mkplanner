// GMK Cherry profile (GMK "CYL" / Cherry-height doubleshot ABS).
//
// Numbers come from the KeyV2 OpenSCAD keycap library's cherry_row(), which its
// author based on a GMK set (github.com/rsheldiii/KeyV2, src/key_profiles/cherry.scad).
// KeyV2 subtracts 0.6 mm from each height to account for Cherry's stem inset; the
// heights below are KeyV2's total_depth values with that 0.6 mm already removed, i.e.
// height of the cap top above the switch top housing.
//
// topTiltDeg: KeyV2 convention, positive = front edge higher (top faces away from you).

export default {
  id: 'gmk-cherry',
  name: 'GMK (Cherry profile)',
  manufacturer: 'GMK',
  material: 'ABS doubleshot',
  // Keyboard row -> sculpt row. GMK base kits use R1 for both the F row and number row.
  rowAssignment: { F: 'R1', N: 'R1', Q: 'R2', A: 'R3', Z: 'R4', B: 'R4' },
  bottom: { widthMm: 18.16, depthMm: 18.16 },
  top: { widthMm: 11.85, depthMm: 14.64, skewBackMm: 2 },
  dish: { type: 'cylindrical', depthMm: 0.65 },
  cornerRadiusMm: { bottom: 0.9, top: 1.6 },
  topEdgeRadiusMm: 0.6, // roll where the wall meets the top
  sideBulgeMm: 0,
  rows: {
    R1: { heightMm: 9.2, topTiltDeg: 0 },
    R2: { heightMm: 6.85, topTiltDeg: 2.5 },
    R3: { heightMm: 5.95, topTiltDeg: 5 },
    R4: { heightMm: 6.75, topTiltDeg: 11.5 },
  },
  // Space bars and other wide caps share their row's sculpt; GMK space bars are R4.
  confidence: 'Good: measured community model of a GMK set.',
  sources: [
    'https://github.com/rsheldiii/KeyV2/blob/master/src/key_profiles/cherry.scad',
  ],
};
