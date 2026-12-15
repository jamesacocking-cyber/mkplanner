import * as THREE from 'three';

// How each board's case is built and finished.
//
// Pangea Glacier: from the owner's reference photos (top, three-quarter, front-side and
//   bottom views). Frosted polycarbonate top case forming a thick slab, mirror-polished
//   stainless top frame with separate windows per key group, silver bottom case recessed
//   under the slab.
// Neo65: from Qwertykeys' product renders and copy: ultra-slim side bezels, an
//   inward-sloping lower edge, unibody black anodised aluminium. Underneath: the Mirror
//   Chroma PVD weight (Qwertykeys' bottom-view render, measured at 289 x 57 mm, 11 mm in
//   from the back and sides) and four rubber feet.
// Constellation: AEBoards' own CAD (render STEP files) converted to models/constellation.json.
//
// Plates default to black anodised aluminium on every board.

// ---------------------------------------------------------------- finishes
// Bead-blasted anodised aluminium: coloured metal with a soft, wide highlight.
export const anodised = (color, roughness = 0.42) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.85, roughness });
// Polished or brushed metal.
export const metal = (color, roughness) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness });
// Frosted polycarbonate: a rough, partly transmissive solid. The frosting scatters most of
// the light, so the case reads milky white and the dark internals only show as a soft shadow.
export const frostedPC = (color, roughness = 0.42, transmission = 0.55) => new THREE.MeshPhysicalMaterial({
  color, metalness: 0, roughness, transmission, thickness: 8, ior: 1.585,
  attenuationColor: new THREE.Color(color), attenuationDistance: 60, specularIntensity: 1,
});
const rubber = () => new THREE.MeshPhysicalMaterial({ color: 0x0e0e0f, roughness: 0.9, metalness: 0 });

export const anodisedColours = {
  black: 0x1b1c1f,
  silver: 0xc6c9cc,
  red: 0xa8232b,
  blue: 0x2552b0,
  green: 0x2e7a48,
  lilac: 0xb7a0d6,
};
const BRASS = 0xd4ad66;

function finishMaterial(choice, roughness) {
  if (choice === 'brass') return metal(BRASS, 0.26);
  return anodised(anodisedColours[choice] ?? anodisedColours.black, roughness);
}

// ---------------------------------------------------------------- Neo65 chroma weight
// Mirror PVD with a purple -> indigo -> teal shift, gold engraved border, orbit logo,
// "neo" and "LXV" marks. Drawn as it reads from below with the back edge at the top.
function chromaWeightTextures(wMm, hMm) {
  const ppm = 8;
  const W = Math.round(wMm * ppm), H = Math.round(hMm * ppm);
  const colour = document.createElement('canvas');
  colour.width = W; colour.height = H;
  const g = colour.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#8d5ca6');
  grad.addColorStop(0.28, '#6236a6');
  grad.addColorStop(0.5, '#4831b2');
  grad.addColorStop(0.72, '#2f52b2');
  grad.addColorStop(1, '#1f8f9e');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // a faint vertical sheen so the mirror does not look flat-printed
  const sheen = g.createLinearGradient(0, 0, 0, H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, W, H);

  // Roughness: mirror (dark) with satin engraving (light), same artwork
  const rough = document.createElement('canvas');
  rough.width = W; rough.height = H;
  const r = rough.getContext('2d');
  r.fillStyle = '#0c0c0c';
  r.fillRect(0, 0, W, H);

  const gold = '#d9b871';
  const art = (ctx, stroke) => {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.fillStyle = stroke;
    ctx.lineWidth = 0.45 * ppm;
    ctx.lineCap = 'round';
    // border with concave corners around the corner screws/feet
    const m = 3.6 * ppm, cr = 4.2 * ppm;
    ctx.beginPath();
    ctx.moveTo(m + cr, m);
    ctx.lineTo(W - m - cr, m);
    ctx.arc(W - m, m, cr, Math.PI, Math.PI / 2, true);
    ctx.lineTo(W - m, H - m);
    ctx.lineTo(m, H - m);
    ctx.lineTo(m, m + cr);
    ctx.arc(m, m, cr, Math.PI / 2, 0, true);
    ctx.closePath();
    ctx.stroke();
    // orbit logo: circle, solid on the upper-left half, dotted on the lower-right, with a slash
    const cx = W / 2, cy = H / 2, R = 7.2 * ppm;
    ctx.beginPath();
    ctx.arc(cx, cy, R, (3 * Math.PI) / 4, (7 * Math.PI) / 4);
    ctx.stroke();
    for (let a = -Math.PI / 4 + 0.12; a < (3 * Math.PI) / 4 - 0.05; a += 0.22) {
      ctx.beginPath();
      ctx.arc(cx + R * Math.cos(a), cy + R * Math.sin(a), 0.32 * ppm, 0, Math.PI * 2);
      ctx.fill();
    }
    const L = R * 1.32;
    ctx.beginPath();
    ctx.moveTo(cx - L * 0.7071, cy + L * 0.7071);
    ctx.lineTo(cx + L * 0.7071, cy - L * 0.7071);
    ctx.stroke();
    ctx.font = `${4.6 * ppm}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('neo', m + 1.2 * ppm, H - m - 1.2 * ppm);
    ctx.restore();
  };
  art(g, gold);
  art(r, '#9a9a9a');
  g.save();
  g.font = `300 ${3.6 * ppm}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  g.fillStyle = 'rgba(120,190,230,0.75)';
  g.textAlign = 'right';
  g.fillText('LXV', W - 3.6 * ppm - 1.4 * ppm, H - 3.6 * ppm - 1.3 * ppm);
  g.restore();

  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.anisotropy = 8;
  return { map, roughnessMap };
}

function chromaWeight(spec) {
  const { map, roughnessMap } = chromaWeightTextures(spec.widthMm, spec.depthMm);
  return {
    face: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map, roughnessMap, roughness: 1, metalness: 1 }),
    edge: metal(0x5a3fa6, 0.08),
  };
}

// ---------------------------------------------------------------- designs
export function caseDesign(board, finish = {}) {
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
              closeLoop: true,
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
          frame: { inset: 3.2, drop: 0.35, material: 'topFrame', bevel: 0.45 },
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
          topCase: frostedPC(0xf0f4f7, 0.4),
          bottomCase: anodised(anodisedColours.silver, 0.4),
          topFrame: metal(0xdfe2e6, 0.035), // mirror-polished stainless
          plate: anodised(anodisedColours.black, 0.5),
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
        // Underside, measured from Qwertykeys' bottom view (mm from the outer edges)
        underside: {
          weight: { kind: 'chroma', fromSideMm: 10.8, fromBackMm: 11.1, depthMm: 57.3, thicknessMm: 2.5 },
          feet: [
            { fromSideMm: 15.3, fromFrontMm: 12.3, radiusMm: 3.2 },
            { fromSideMm: 17.0, fromBackMm: 15.4, radiusMm: 2.9 },
          ],
          feetHeightMm: 1.6,
        },
        materials: {
          case: anodised(anodisedColours.black, 0.46),
          plate: anodised(anodisedColours.black, 0.5),
          rubber: rubber(),
          ...(() => { const m = chromaWeight({ widthMm: 288.8, depthMm: 57.3 }); return { weightFace: m.face, weightEdge: m.edge }; })(),
        },
      };
    case 'constellation':
      return {
        kind: 'model',
        model: {
          url: 'models/constellation.json',
          parts: { top: 'pc', bottom: 'pc', accents: 'accent', weight: 'brass', plate: 'plate' },
          internals: { x0: -154.9, x1: 154.9, z0: -50.1, z1: 50.1 }, // plate outline from the CAD
        },
        materials: {
          pc: frostedPC(0xf3f6f8, 0.36, 0.6),
          brass: metal(BRASS, 0.26),
          accent: finishMaterial(finish.accent ?? 'brass', 0.36),
          plate: finishMaterial(finish.plate ?? 'black', 0.45),
        },
      };
    default:
      throw new Error(`No case design for ${board.id}`);
  }
}
