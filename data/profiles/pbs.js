// PBS, "Penguin Belly Slide" (designed by Matt3o, distributed by CannonKeys, made by
// Keyreative; dye-sublimated PBT).
//
// Uniform profile: every row has the same shape, so there is a single sculpt row.
// What is published:
// - Height 7.43 mm (CannonKeys' uniform-profile comparison image, PBS vs KAM 9.05,
//   XDA 8.74, DSA 7.84). The convex space bar is 7.91 mm.
// - Cylindrical front and back walls that roll into a spherical scoop, deeper than other
//   spherical uniform profiles, with a wider finger area than DSA (matt3o.com,
//   cannonkeys.com, green-keys.info review).
// - 1.5-1.7 mm walls.
// Top size, dish depth and edge roll are estimates read off the comparison image.

export default {
  id: 'pbs',
  name: 'PBS (Penguin Belly Slide)',
  manufacturer: 'CannonKeys / Keyreative (design by Matt3o)',
  material: 'PBT dye-sublimated',
  rowAssignment: { F: 'U', N: 'U', Q: 'U', A: 'U', Z: 'U', B: 'U' },
  bottom: { widthMm: 18.2, depthMm: 18.2 },
  top: { widthMm: 14.4, depthMm: 14.4, skewBackMm: 0 },
  dish: { type: 'spherical', depthMm: 1.0 },
  cornerRadiusMm: { bottom: 1.4, top: 2.8 },
  topEdgeRadiusMm: 1.7, // the "belly slide" roll front and back
  sideBulgeMm: 0.5,
  rows: {
    U: { heightMm: 7.43, topTiltDeg: 0 },
  },
  confidence: 'Height from CannonKeys\' comparison image (7.43 mm); top size, dish and edge roll estimated from it.',
  sources: [
    'https://matt3o.com/pbs-the-penguin-slides-fast-on-his-belly/',
    'https://cannonkeys.com/blogs/news-and-updates/introducing-pbs-profile',
    'https://green-keys.info/en/pbs-profile-keycap-review%ef%bd%9ccannonkeys-and-keyreatives-pearl-keycap/',
  ],
};
