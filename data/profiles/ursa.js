// URSA profile (FKcaps, designed by 23Andreas): tall, with round, scooped tops, made for Topre
// switches (their stems are nothing like MX ones, so these caps don't fit MX boards).
//
// Measured (2026-12-31) from FKcaps' cross-sections of the five rows, their outline drawings and
// a straight-down photo of a real set (fkcaps.com/pages/ursa-keycap-profile), at one key pitch =
// 19.05 mm. The walls curve: they leave a short upright lip slowly and lean in more and more
// towards the top. The outline fits the photo to about 0.1 mm.
//
// topTiltDeg: positive = front edge higher (top faces away from you).

export default {
  id: 'ursa',
  name: 'URSA',
  manufacturer: 'FKcaps (design by 23Andreas)',
  material: 'ABS doubleshot',
  // the number row's cap serves the F row too, the bottom row has its own arched one
  rowAssignment: { F: 'R1', N: 'R1', Q: 'R2', A: 'R3', Z: 'R4', B: 'R5' },
  bottom: { widthMm: 18.15, depthMm: 18.15 },
  top: { widthMm: 13.1, depthMm: 13, skewBackMm: 1.1 },
  dish: { type: 'spherical', depthMm: 1.05 },
  cornerRadiusMm: { bottom: 1.1, top: 2.15 },
  topEdgeRadiusMm: 0.4,
  edgeBowMm: { sides: 0.65, ends: 0.65 },
  wall: { lipMm: 1.7, power: 1.43 },
  seatMm: 0.4, // they stand this much higher on a Topre stem than the keyboard's own caps
  rows: {
    R1: { heightMm: 12.15, topTiltDeg: -6 },
    R2: { heightMm: 9.7, topTiltDeg: 0, top: { skewBackMm: 1 } },
    R3: { heightMm: 8.5, topTiltDeg: 6, top: { skewBackMm: 1.4 } },
    R4: { heightMm: 8.65, topTiltDeg: 12, top: { depthMm: 12.8, skewBackMm: 1.5 } },
    R5: { heightMm: 8.75, topTiltDeg: 5.5, top: { depthMm: 13.1, skewBackMm: 1.4 }, dish: { type: 'convex', depthMm: 0.95 } },
  },
  confidence: "Measured from FKcaps' own cross-sections and a photo of a real set.",
  sources: [
    'https://fkcaps.com/pages/ursa-keycap-profile',
    'https://fkcaps.com/blogs/updates/ursa-r2',
  ],
};
