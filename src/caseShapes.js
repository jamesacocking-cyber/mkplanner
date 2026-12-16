import * as THREE from 'three';
import { palettes } from '../data/finishes/cerakote.js';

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
//   Semi-frosted polycarbonate case: the plate, brass weight and accents show through it.
//
// Plates default to black anodised aluminium on every board.

// ---------------------------------------------------------------- finishes
// Bead-blasted anodised aluminium: coloured metal with a soft, wide highlight.
export const anodised = (color, roughness = 0.42) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.85, roughness });
// Polished or brushed metal.
export const metal = (color, roughness) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness });
// Frosted polycarbonate: a rough, partly transmissive solid with a soft inner glow. Real
// frosted PC scatters light inside itself and carries it from its lit top to its sides,
// so it reads milky white and lit from within, with the internals showing through as a
// soft shadow. Neither renderer scatters light inside a solid: with plain transmission the
// case shows the dark interior behind it and reads smoky grey. So the case also glows
// (`userData.pcGlow`, a share of what a white card facing up reflects, set by the viewer
// for the room's light), less in Photo mode, where it also transmits less
// (`userData.transmission`) because the path tracer's own light through it adds the rest.
// (With much less transmission and no glow it reads as bead-blasted aluminium.)
// `thickness` is how deep the light travels through it (mm), for the refraction.
export const frostedPC = (color, {
  roughness = 0.45, transmission = 0.7, glow = 0.3, thickness = 12,
  photo = { transmission: Math.min(transmission, 0.5), glow: glow * 0.6 },
} = {}) => {
  const m = new THREE.MeshPhysicalMaterial({
    color, metalness: 0, roughness, transmission, thickness, ior: 1.585,
    attenuationColor: new THREE.Color(color), attenuationDistance: 80, specularIntensity: 1,
    emissive: new THREE.Color(color), emissiveIntensity: 0,
  });
  m.userData.pcGlow = { live: glow, photo: photo.glow };
  m.userData.transmission = { live: transmission, photo: photo.transmission };
  return m;
};
// Semi-frosted polycarbonate (Constellation): clear PC with a light bead-blast. It softens
// what is inside without hiding it, so the plate, the brass weight and the accents show
// through, blurred, under a faint milky sheen. Its walls are a few millimetres thick.
export const semiFrostedPC = (color) => frostedPC(color, {
  roughness: 0.32, transmission: 0.97, glow: 0.1, thickness: 4,
  // the path tracer refracts for real: fully clear it reads smoky, so it transmits less
  photo: { transmission: 0.8, glow: 0.1 },
});
const rubber = () => new THREE.MeshPhysicalMaterial({ color: 0x0e0e0f, roughness: 0.9, metalness: 0 });
// Cerakote: a satin ceramic coat with a soft, wide highlight and no metal reflection, except
// in the metallic shades, whose flake gives a muted metal sheen. Gloss Black is glossy.
export const cerakoteCoat = ({ hex, metallic, gloss }) => new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(hex),
  metalness: metallic ? 0.55 : 0,
  roughness: gloss ? 0.18 : metallic ? 0.42 : 0.55,
});
// A board finish picked from a coating palette, or the board's stock finish
function paletteFinish(paletteId, choice, stock) {
  const c = palettes[paletteId]?.colours.find((p) => p.code === choice);
  return c ? cerakoteCoat(c) : stock();
}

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

// ---------------------------------------------------------------- Pangea weight
// The through-weight seen from below on the Glacier (owner's bottom photo, Bowl's renders):
// satin champagne silver with diagonal woven bands and thin contour lines (the Pangea map).
function pangeaWeightTextures(wMm, hMm) {
  const ppm = 5;
  const W = Math.round(wMm * ppm), H = Math.round(hMm * ppm);
  const colour = document.createElement('canvas');
  colour.width = W; colour.height = H;
  const g = colour.getContext('2d');
  const rough = document.createElement('canvas');
  rough.width = W; rough.height = H;
  const r = rough.getContext('2d');
  g.fillStyle = '#c6c0b6';
  g.fillRect(0, 0, W, H);
  r.fillStyle = '#6a6a6a';
  r.fillRect(0, 0, W, H);
  // diagonal bands of fine hatching
  const slant = Math.tan((35 * Math.PI) / 180);
  const band = 9 * ppm, fine = 0.75 * ppm;
  for (let x0 = -H * slant - band; x0 < W + band; x0 += fine) {
    const inBand = ((x0 % band) + band) % band < band * 0.55;
    g.strokeStyle = inBand ? 'rgba(240,236,229,0.55)' : 'rgba(150,143,132,0.35)';
    g.lineWidth = fine * 0.45;
    g.beginPath();
    g.moveTo(x0, H);
    g.lineTo(x0 + H * slant, 0);
    g.stroke();
    if (inBand) {
      r.strokeStyle = 'rgba(40,40,40,0.5)';
      r.lineWidth = fine * 0.45;
      r.beginPath();
      r.moveTo(x0, H);
      r.lineTo(x0 + H * slant, 0);
      r.stroke();
    }
  }
  // contour lines: a few smooth closed loops, seeded so every build matches
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = 'rgba(250,248,244,0.85)';
  g.lineWidth = 0.35 * ppm;
  for (let k = 0; k < 7; k++) {
    const cx = (0.06 + 0.88 * rnd()) * W, cy = (0.15 + 0.7 * rnd()) * H;
    const rx = (14 + 30 * rnd()) * ppm, ry = (8 + 14 * rnd()) * ppm;
    const wob = [rnd(), rnd(), rnd(), rnd()].map((v) => v * Math.PI * 2);
    g.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const f = 1 + 0.22 * Math.sin(2 * a + wob[0]) + 0.14 * Math.sin(3 * a + wob[1]) + 0.08 * Math.sin(5 * a + wob[2]);
      const x = cx + rx * f * Math.cos(a), y = cy + ry * f * Math.sin(a + 0.2 * Math.sin(a + wob[3]));
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.anisotropy = 8;
  return { map, roughnessMap };
}

function pangeaWeight(spec) {
  const { map, roughnessMap } = pangeaWeightTextures(spec.widthMm, spec.depthMm);
  return new THREE.MeshPhysicalMaterial({ color: 0xffffff, map, roughnessMap, roughness: 1, metalness: 1 });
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
          // Side and bottom profile, measured from the owner's Glacier photos: the frosted top
          // case's walls come down to the desk for the front 35 mm (the foot), step up 4.8 mm
          // through an S-curve over the next 15 mm, then their lower edge rises in a straight
          // line to 10.6 mm at the back. The silver bottom case fills the case from below, flat
          // on the desk: hidden behind the top case's walls at the foot, showing below them
          // further back, and set in 10.6 mm from the back, where it slopes away under the slab.
          underside: { footMm: 35, stepMm: 15, stepRiseMm: 4.8, backMm: 10.6 },
          parts: [
            {
              material: 'topCase',
              closeLoop: true,
              rings: [
                { inset: 3.4, top: 0 },
                { inset: 0.9, top: 0 },
                { inset: 0, top: 0.9 },
                { inset: 0, under: 0.6 },
                { inset: 0.6, under: 0 },
                // the slab's lower face: 4 mm walls at the ends, a 10.5 mm lip at the back
                { inset: { side: 4, back: 10.5, front: 3.6 }, under: 0.5, radius: 2 },
                // inside: the lip thickens into the back wall, which rises straight to the top
                { inset: { side: 3.6, back: 3.4, front: 3.4 }, under: 2.5, radius: 1.6 },
              ],
            },
            {
              material: 'bottomCase',
              closeTop: true,
              closeBottom: true,
              // Starts just under the top case, slopes down to the desk at the back (a 53 degree
              // face with a rounded foot), straight sides with a 1.6 mm round into the flat base.
              // `max` keeps each ring under the one above where the top case comes down (foot).
              rings: [
                { inset: { side: 4.1, back: 10.6, front: 3.7 }, under: 0.5, radius: 2 },
                { inset: { side: 4.1, back: 12.05, front: 3.7 }, desk: 8.45, max: 0.45, radius: 2 },
                { inset: { side: 4.1, back: 13.5, front: 3.7 }, desk: 6.5, max: 0.4, radius: 2 },
                { inset: { side: 4.1, back: 14.95, front: 3.7 }, desk: 4.55, max: 0.35, radius: 2 },
                { inset: { side: 4.1, back: 16.4, front: 3.7 }, desk: 2.6, max: 0.3, radius: 2 },
                { inset: { side: 4.11, back: 17.4, front: 3.71 }, desk: 1.35, max: 0.25, radius: 2 },
                { inset: { side: 4.49, back: 18.2, front: 4.09 }, desk: 0.55, max: 0.18, radius: 2 },
                { inset: { side: 5.09, back: 18.8, front: 4.69 }, desk: 0.12, max: 0.1, radius: 2 },
                { inset: { side: 5.7, back: 19.1, front: 5.3 }, desk: 0, radius: 2 },
                // a flat margin, so the base (one fan to the middle) shades flat
                { inset: { side: 7, back: 20.5, front: 6.6 }, desk: 0, radius: 1 },
              ],
            },
          ],
          frame: { inset: 3.2, drop: 0.35, material: 'topFrame', bevel: 0.45 },
        },
        // Underside, measured from the owner's bottom photo (mm from the outer edges): the
        // through-weight window and four long rubber pads on the bottom case.
        underside: {
          weight: { kind: 'pangea', fromSideMm: 33, fromBackMm: 47, depthMm: 54 },
          feet: [
            { fromSideMm: 24.5, fromBackMm: 27.5, lengthMm: 16, widthMm: 5.5 },
            { fromSideMm: 14, fromFrontMm: 9.5, lengthMm: 15.5, widthMm: 5.2 },
          ],
          feetHeightMm: 1.2,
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
          topCase: frostedPC(0xf0f4f7),
          // the base: stock silver anodised, or Cerakote coated
          bottomCase: paletteFinish('cerakote', finish.base, () => anodised(anodisedColours.silver, 0.4)),
          topFrame: metal(0xdfe2e6, 0.035), // mirror-polished stainless
          plate: anodised(anodisedColours.black, 0.5),
          rubber: rubber(),
          weightFace: pangeaWeight({ widthMm: 380, depthMm: 54 }),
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
          pc: semiFrostedPC(0xf3f6f8),
          brass: metal(BRASS, 0.26),
          accent: finishMaterial(finish.accent ?? 'brass', 0.36),
          plate: finishMaterial(finish.plate ?? 'black', 0.45),
        },
      };
    default:
      throw new Error(`No case design for ${board.id}`);
  }
}
