// The Realforce R4's own keycaps: OEM profile, dye-sublimated PBT, on Topre stems.
//
// Measured (2026-12-31) from FKcaps' drawings of their URSA caps over standard OEM ones
// (fkcaps.com/pages/ursa-keycap-profile) at one key pitch = 19.05 mm, and checked against
// Topre's side and top photos of the keyboard. The walls stand straight for 2.3 mm; above that
// the front leans back in one flat face, while the back stays almost upright.
//
// topTiltDeg: positive = front edge higher (top faces away from you).

export default {
  id: 'topre-oem',
  name: 'OEM profile (Topre stems)',
  manufacturer: 'Topre',
  material: 'PBT, dye-sublimated',
  rowAssignment: { F: 'R1', N: 'R1', Q: 'R2', A: 'R3', Z: 'R4', B: 'R4' },
  bottom: { widthMm: 18.0, depthMm: 18.0 },
  top: { widthMm: 11.9, depthMm: 13.9, skewBackMm: 1.6 },
  dish: { type: 'cylindrical', depthMm: 1.0 },
  cornerRadiusMm: { bottom: 0.9, top: 1.4 },
  topEdgeRadiusMm: 0.5,
  wall: { lipMm: 2.3, power: 1 },
  rows: {
    R1: { heightMm: 10.4, topTiltDeg: -0.6 },
    R2: { heightMm: 8.8, topTiltDeg: 3 },
    R3: { heightMm: 8.1, topTiltDeg: 8.1 },
    R4: { heightMm: 8.7, topTiltDeg: 16.2, top: { depthMm: 13.25, skewBackMm: 1.93 } },
  },
  // the space bar's top is an arch from back to front, and its front edge is lower than its
  // neighbours' (both read off photos)
  spaceBar: { heightMm: 7.8, topTiltDeg: 8.1, top: { depthMm: 14.1, skewBackMm: 1.5 }, dish: { type: 'convex', depthMm: 1.0 } },
  confidence: "Measured from FKcaps' overlay drawings of OEM caps and Topre's photos; the space bar's arch is estimated.",
  sources: [
    'https://fkcaps.com/pages/ursa-keycap-profile',
    'https://www.realforce.co.jp/en/products/series_r4.html',
  ],
};
