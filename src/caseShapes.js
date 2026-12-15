import * as THREE from 'three';

// How each board's case is built and finished.
//
// Pangea Glacier: from the owner's reference photos (top, three-quarter, front-side and
//   bottom views). Frosted polycarbonate top case forming a thick slab, polished steel top
//   frame with separate windows per key group, silver bottom case recessed under the slab
//   with a machine-path steel weight on the underside.
// Neo65: from Qwertykeys' product renders and copy: ultra-slim side bezels, an
//   inward-sloping lower edge, unibody black anodised aluminium.
// Constellation: AEBoards' own CAD (render STEP files) converted to models/constellation.json.

const metal = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, ...extra });
const anodised = (color, roughness = 0.45) => new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness });
const frostedPC = (color, roughness = 0.42) => new THREE.MeshPhysicalMaterial({
  color, metalness: 0, roughness, transmission: 0.85, thickness: 12, ior: 1.58, attenuationColor: new THREE.Color(color), attenuationDistance: 60,
});

export function caseDesign(board) {
  switch (board.id) {
    case 'pangea-fullsize':
      return {
        kind: 'loft',
        frontHeightMm: 17.15,
        bezel: { side: 8.3, back: 6.6, front: 8.6 },
        radius: 5,
        shape: {
          topY: 8,
          parts: [
            {
              material: 'topCase',
              rings: [
                { inset: 3.4, top: 0 },
                { inset: 0.9, top: 0 },
                { inset: 0, top: 0.9 },
                { inset: 0, top: 11.5 },
                { inset: 3, top: 11.5 },
              ],
            },
            {
              material: 'bottomCase',
              closeBottom: true,
              rings: [
                { inset: { side: 3, back: 3, front: 5 }, top: 11.5 },
                { inset: { side: 3, back: 3, front: 5 }, desk: 3 },
                { inset: { side: 5, back: 5, front: 9 }, desk: 0 },
              ],
            },
          ],
          frame: { inset: 3.2, drop: 0.35, material: 'topFrame' },
        },
        // Separate windows per key group, as on the real frames (units, before southpaw)
        windows: [
          { x: 0, y: 0, w: 1, h: 1, cluster: 'main' },
          { x: 1.25, y: 0, w: 4, h: 1, cluster: 'main' },
          { x: 5.5, y: 0, w: 4, h: 1, cluster: 'main' },
          { x: 9.75, y: 0, w: 4, h: 1, cluster: 'main' },
          { x: 14, y: 0, w: 1, h: 1, cluster: 'main' },
          { x: 15.25, y: 0, w: 3, h: 1, cluster: 'nav' },
          { x: 18.5, y: 0, w: 4, h: 1, cluster: 'numpad' },
          { x: 0, y: 1.25, w: 15, h: 5, cluster: 'main' },
          { x: 15.25, y: 1.25, w: 3, h: 2, cluster: 'nav' },
          { x: 16.25, y: 4.25, w: 1, h: 1, cluster: 'nav' },
          { x: 15.25, y: 5.25, w: 3, h: 1, cluster: 'nav' },
          { x: 18.5, y: 1.25, w: 4, h: 5, cluster: 'numpad' },
        ],
        materials: {
          topCase: frostedPC(0xeef2f4, 0.3),
          bottomCase: anodised(0xc6c9cc, 0.42),
          topFrame: metal(0xdcdfe2, 0.1),
          plate: anodised(0x8c8f93, 0.5),
        },
      };
    case 'neo65':
      return {
        kind: 'loft',
        frontHeightMm: 17,
        bezel: { side: 2.775, back: 7.3, front: 5.25 },
        radius: 3.5,
        shape: {
          topY: 7,
          parts: [
            {
              material: 'case',
              closeBottom: true,
              rings: [
                { inset: 2.2, top: 0 },
                { inset: 0.5, top: 0 },
                { inset: 0, top: 0.5 },
                { inset: 0, top: 7.5 },
                { inset: 5, desk: 0 },
              ],
            },
          ],
          frame: { inset: 2.0, material: 'case' },
        },
        windows: [{ x: 0, y: 0, w: 16, h: 5, cluster: 'main' }],
        materials: {
          case: anodised(0x1c1d20, 0.5),
          plate: anodised(0x2b2c2f, 0.6),
        },
      };
    case 'constellation':
      return {
        kind: 'model',
        model: {
          url: 'models/constellation.json',
          parts: { top: 'pc', bottom: 'pc', accents: 'brass', weight: 'brass', plate: 'plate' },
          internals: { x0: -154.9, x1: 154.9, z0: -50.1, z1: 50.1 }, // plate outline from the CAD
        },
        materials: {
          pc: frostedPC(0xf3f6f8, 0.38),
          brass: metal(0xc9a45a, 0.32),
          plate: anodised(0x9a9da1, 0.5),
        },
      };
    default:
      throw new Error(`No case design for ${board.id}`);
  }
}
