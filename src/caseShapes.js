import * as THREE from 'three';
import { palettes } from '../data/finishes/cerakote.js';
import { flakeCoat } from './flake.js';

// How each board's case is built and finished.
//
// Pangea Glacier: from the owner's reference photos (top, three-quarter, front-side and
//   bottom views). Semi-frosted polycarbonate top case forming a thick slab, with the switches
//   and plate showing through its walls. Two top frames: mirror-polished stainless steel round
//   the outside and beside the numpad, satin silver anodised aluminium between the other key
//   groups. Silver bottom case with a coved belly under the slab and a stainless wedge weight
//   set into it.
// Neo65: measured from Qwertykeys' product renders and published size: a 17 mm slab lying at
//   the typing angle, ultra-slim side bezels, and a faceted wedge belly that grows from nothing
//   at the front edge to its full depth at the back. Unibody aluminium, coated in the
//   owner's Cerakote FX Anthracite (see flake.js). Underneath: the Mirror
//   Chroma PVD weight (Qwertykeys' bottom-view render, measured at 290 x 58 mm, 11 mm in
//   from the back and 10 mm from the sides) and four rubber feet.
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
// `thickness` is how deep the light travels through it (mm), for the refraction. The live view
// blurs what is behind by the roughness, on a coarse grid and however near it is. `blurMm`
// blurs it by a size in mm instead: `skirt` up to the deck height `below`, where the frosting
// lies against the part behind it, and `inside` above that, where there is air in between.
export const frostedPC = (color, {
  roughness = 0.45, transmission = 0.7, glow = 0.3, thickness = 12,
  photo = { transmission: Math.min(transmission, 0.5), glow: glow * 0.6 }, blurMm = null,
} = {}) => {
  const m = new THREE.MeshPhysicalMaterial({
    color, metalness: 0, roughness, transmission, thickness, ior: 1.585,
    attenuationColor: new THREE.Color(color), attenuationDistance: 80, specularIntensity: 1,
    emissive: new THREE.Color(color), emissiveIntensity: 0,
  });
  m.userData.pcGlow = { live: glow, photo: photo.glow };
  m.userData.transmission = { live: transmission, photo: photo.transmission };
  if (blurMm) {
    m.userData.blurMm = blurMm;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.frost = { value: new THREE.Vector3(blurMm.inside, blurMm.skirt, blurMm.below) };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vDeckY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeckY = position.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 frost;\nvarying float vDeckY;')
        .replace('#include <transmission_pars_fragment>', THREE.ShaderChunk.transmission_pars_fragment.replace(
          /float lod = [^;]*;\s*return [^;]*;/,
          `float mm = mix( frost.y, frost.x, smoothstep( - 0.3, 0.3, vDeckY - frost.z ) );
          // that many pixels here; then 24 samples spread out as a Gaussian, along a spiral
          float px = max( 0.3, mm * projectionMatrix[ 1 ][ 1 ] * transmissionSamplerSize.y / ( 2.0 * vViewPosition.z ) );
          vec4 sum = vec4( 0.0 );
          for ( int i = 0; i < 24; i ++ ) {
            float r = sqrt( - 2.0 * log( 1.0 - ( float( i ) + 0.5 ) / 24.0 ) ), a = 2.4 * float( i );
            vec2 at = fragCoord + px * r * vec2( cos( a ), sin( a ) ) / transmissionSamplerSize;
            sum += textureLod( transmissionSamplerMap, at, max( 0.0, log2( px * ( 0.6 + 0.3 * r ) ) ) );
          }
          return sum / 24.0;`));
    };
    m.customProgramCacheKey = () => 'frosted-mm';
  }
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
const plastic = (color, roughness) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0 });
// A part inside the case. Light reaches it only through the frosted walls and between the
// keycaps, but the live view's room light casts no shadows, so there a part gets a `share` of
// it, fading out between two depths in from the case's edge (`fadeMm`, as measured on the
// owner's side photo). `glow` is light coming through from the far side: looking in at the
// side, the gaps between the outermost switches show it. Photo mode works all of this out for
// itself.
const inside = (material, { share, fadeMm = [1e5, 1e6], glow = 0 }) => {
  const uniforms = {
    caseEdges: { value: new THREE.Vector4() }, // x0, x1, z0, z1; set when the case is built
    insideLight: { value: new THREE.Vector3(share, ...fadeMm) },
  };
  material.userData.caseEdges = uniforms.caseEdges.value;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDeck;\nvarying vec3 vDeckUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeck = position.xz;\nvDeckUp = normalMatrix * vec3( 0.0, 1.0, 0.0 );');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 caseEdges;\nuniform vec3 insideLight;\nvarying vec2 vDeck;\nvarying vec3 vDeckUp;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 toEdge = min( vDeck - caseEdges.xz, caseEdges.yw - vDeck );
        float depth = min( toEdge.x, toEdge.y );
        vec3 deckUp = normalize( vDeckUp );
        float sideways = 1.0 - abs( dot( normalize( vViewPosition ), deckUp ) );
        float behind = depth + 4.0 * max( 0.0, dot( normal, deckUp ) ); // the plate shows it sooner
        totalEmissiveRadiance *= smoothstep( 12.5, 15.0, behind ) * sideways * sideways;`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        float lit = insideLight.x * ( 1.0 - smoothstep( insideLight.y, insideLight.z, depth ) );
        radiance *= lit;
        iblIrradiance *= lit;`);
  };
  material.customProgramCacheKey = () => 'inside';
  if (glow) {
    material.emissive.set(0xffffff);
    material.userData.pcGlow = { live: glow, photo: 0 };
  }
  return material;
};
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
  // Constellation plates and accents, measured on the shop's flat-lay photo of all the plates
  // (keyboardtreehouse.com, constellation-aluminium-plate) against its white backdrop. The
  // renderer's tone mapping deepens dark colours, so these are the paler values that come out
  // of it (studio lighting) the way the photo shows the parts.
  red: 0xac444f,
  blue: 0x38455c, // sold as Navy
  green: 0x546d64,
  lilac: 0x8669a8,
};
const BRASS = 0xd4ad66;
// The brass accents are bead-blasted: paler and greener than the weight. Measured the same way,
// against the white label in the shop's photo of the bagged accents.
const BLASTED_BRASS = 0xb9aa79;

function finishMaterial(choice, roughness) {
  if (choice === 'brass') return metal(BLASTED_BRASS, roughness);
  return anodised(anodisedColours[choice] ?? anodisedColours.black, roughness);
}

// ---------------------------------------------------------------- Neo65 chroma weight
// Mirror PVD with a purple -> indigo -> teal shift, gold engraved border, orbit logo,
// "neo" and "LXV" marks. Drawn as it reads from below with the back edge at the top. The
// engraving is measured from Qwertykeys' straight-on bottom view of the brass weight, which has
// the same artwork.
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

  // The engraving, in mm from the panel's top left corner
  const engrave = (ctx, stroke) => {
    ctx.save();
    ctx.scale(ppm, ppm);
    ctx.strokeStyle = ctx.fillStyle = stroke;
    ctx.lineCap = ctx.lineJoin = 'round';
    const line = (width, path) => {
      ctx.lineWidth = width;
      ctx.beginPath();
      path();
      ctx.stroke();
    };
    // border, stepping round the feet in the two back corners
    const side = 4.2, top = 4.5, foot = { x: 5.4, y: 5.3, r: 6.3 };
    const down = Math.acos((foot.x - side) / foot.r); // where the arc meets the side line
    const across = Math.asin((foot.y - top) / foot.r); // and the top line
    line(0.6, () => {
      ctx.arc(foot.x, foot.y, foot.r, Math.PI - down, -across, true);
      ctx.arc(wMm - foot.x, foot.y, foot.r, Math.PI + across, down, true);
      ctx.lineTo(wMm - side, hMm - side);
      ctx.lineTo(side, hMm - side);
      ctx.closePath();
    });
    // orbit logo: a slash, a solid arc on its upper left and 13 dots on its lower right
    const cx = wMm / 2, cy = hMm / 2, R = 12.7, reach = 17.7 * Math.SQRT1_2;
    const rad = THREE.MathUtils.degToRad;
    line(1.1, () => ctx.arc(cx, cy, R, rad(146), rad(306)));
    line(1.1, () => {
      ctx.moveTo(cx - reach, cy + reach);
      ctx.lineTo(cx + reach, cy - reach);
    });
    for (let i = 0; i < 13; i++) {
      const t = rad(-30.5 + 12.67 * i);
      ctx.beginPath();
      ctx.arc(cx + R * Math.cos(t), cy + R * Math.sin(t), 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // the marks, drawn as strokes because their lettering is Qwertykeys' own
    const base = hMm - 6.6, x = 6.9, r = 1.65;
    line(0.8, () => { // n
      ctx.moveTo(x, base);
      ctx.lineTo(x, base - 3.8);
      ctx.moveTo(x, base - 3.8 + r);
      ctx.arc(x + r, base - 3.8 + r, r, Math.PI, 0);
      ctx.lineTo(x + 2 * r, base);
    });
    line(0.8, () => { // e
      const ex = x + 4.85 + r;
      ctx.moveTo(ex - r, base - 1.9);
      ctx.lineTo(ex + r, base - 1.9);
      ctx.ellipse(ex, base - 1.9, r, 1.9, 0, 0, rad(-310), true);
    });
    line(0.8, () => ctx.ellipse(x + 9.7 + r, base - 1.9, r, 1.9, 0, 0, Math.PI * 2)); // o
    const end = wMm - 6.8;
    line(0.7, () => { // L with a curved foot, X, V
      ctx.moveTo(end - 11.4, base - 4);
      ctx.lineTo(end - 11.4, base - 1.2);
      ctx.quadraticCurveTo(end - 11.4, base, end - 10.1, base);
      ctx.moveTo(end - 8.1, base - 4);
      ctx.lineTo(end - 4.7, base);
      ctx.moveTo(end - 4.7, base - 4);
      ctx.lineTo(end - 8.1, base);
      ctx.moveTo(end - 3.4, base - 4);
      ctx.lineTo(end - 1.7, base);
      ctx.lineTo(end, base - 4);
    });
    ctx.restore();
  };
  engrave(g, '#d9b871');
  engrave(r, '#9a9a9a');

  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.anisotropy = 8;
  return { map, roughnessMap };
}

// ---------------------------------------------------------------- Pangea weight
// The Glacier's through-weight seen from below: stainless steel left with its machine path,
// diagonal passes 17.4 mm apart whose cutter marks cross in a band where they meet, and the
// Pangea map engraved over them.

// The engraved lines, traced from the owner's bottom photo (mm from the weight's corner at the
// top left of the picture, back edge up).
const PANGEA_LINES = [
  [43, 0, 43.5, 1.8, 47, 3.2, 52, 4, 57, 4.5, 58.8, 6.5, 59, 9.5, 57, 12, 53, 14.5, 50, 15.6, 44, 15.6, 40, 15, 35, 15.5, 31, 16.5, 27, 16.8, 23.5, 17.5, 20.5, 19.5, 17.5, 21.5, 14, 23.2, 10, 24, 7, 25.5, 5.3, 28, 5, 33, 5, 39, 5.4, 43, 7.5, 43.8, 10, 42.5, 12, 39, 14, 36, 17, 33.8, 21, 33, 25, 31.5, 29, 28.5, 32, 26.5, 36, 26.2, 39.5, 26.5, 41.5, 28.5, 43, 32, 44.3, 36, 44.5, 41, 45.5, 44.5, 46.7, 48, 47, 52],
  [108.4, 0, 108.7, 6.5, 108.6, 11, 109, 15, 108.5, 17.8, 104.5, 21.8, 101, 18, 99, 15, 97, 12, 95, 11, 92, 11.5, 87, 11.8, 83, 12, 80, 14.5, 76, 17, 69, 19.5, 63, 21.3, 60.8, 24, 60.5, 28, 60.5, 32, 63, 33.3, 66, 34.8, 68, 37, 69, 40, 70, 42.5, 72.5, 44.6, 78, 45, 84, 45.5, 89, 44.5, 94, 44.2, 95.5, 46.5, 97.3, 48.5, 97.5, 52],
  [137, 0, 136, 4, 133.5, 7, 131, 11, 130, 15, 129.5, 19, 130.5, 23, 131, 28, 131.7, 33, 131.7, 37, 130.5, 41, 129.5, 46, 129, 52],
  [152, 52, 153, 49, 156, 46.5, 160, 44.5, 163.5, 43.5, 167, 40, 170, 37, 175, 35.5, 179, 33, 181, 29, 183, 26, 187, 23.8, 192, 22.2, 197, 22.4, 202, 22.8, 204.5, 25.5, 207, 28, 210.5, 28.4, 212, 26.5, 212, 22, 212, 17, 212.7, 13.5, 216, 11, 221, 10, 225, 9.3, 226, 7, 224, 4.5, 219, 3, 214, 1.5, 212.5, 0],
  [211.5, 52, 211.5, 47, 213.5, 43, 216.5, 39, 219, 34, 220, 30, 218.5, 27, 217.7, 25, 219, 22.5, 223, 20, 228, 18.5, 233, 17, 238, 15, 241, 11, 243, 7, 245, 3, 247, 0],
  [242, 52, 246, 46, 248.5, 41, 249, 35, 249.5, 29, 251, 25.5, 254, 23.5, 258, 22.5, 264, 20, 270, 17, 273, 12, 275.5, 8, 278.5, 6, 282, 7.5, 285, 11, 287, 15, 288.5, 20, 290.5, 24.5, 295, 25, 300, 25.5, 306, 25, 310, 24, 314, 23.8, 316, 25.5, 315, 28, 311, 32, 308, 36, 305.5, 41, 303, 46, 302, 52],
  [326.5, 52, 329, 49, 332, 43, 335, 36, 338, 30, 342, 25, 346, 20, 349.5, 15.5, 351, 11.5, 350.6, 6.8],
  [348.6, 0, 349, 3, 350.6, 6.8, 353.5, 10, 357, 13.5, 359.5, 17, 361.5, 22, 362.5, 28, 362.5, 34, 361.5, 41, 361, 47, 361.2, 52],
];

let pangeaWeightArt = null; // the canvases are the same for every build
function pangeaWeightCanvases(wMm, hMm) {
  if (pangeaWeightArt) return pangeaWeightArt;
  const ppm = 6;
  const W = Math.round(wMm * ppm), H = Math.round(hMm * ppm);
  const canvas = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  };
  const colour = canvas(), rough = canvas(), normal = canvas();
  const ctx = [colour, rough, normal].map((c) => c.getContext('2d'));
  const [img, rimg, nimg] = ctx.map((g) => g.createImageData(W, H));
  const PASS = 17.4, MARK = 0.95;
  const sin = Math.sin((18 * Math.PI) / 180), cos = Math.cos((18 * Math.PI) / 180);
  for (let py = 0, i = 0; py < H; py++) {
    const y = py / ppm;
    for (let px = 0; px < W; px++, i += 4) {
      const x = px / ppm;
      // where this point lies across its pass: 0 where two passes meet, +-0.5 in mid pass
      const c = (x + y - 251) / PASS;
      const p = c - Math.round(c);
      const cross = Math.exp(-((p / 0.17) ** 2));
      // each pass is a shallow trough; the cutter marks run across it, down to the right
      const trough = 0.075 * (Math.tanh(p / 0.06) - 2 * p);
      const marks = (0.03 + 0.2 * cross) * Math.sin(((x * sin - y * cos) / MARK) * 2 * Math.PI);
      const nx = -(trough + marks * sin), ny = -(-trough + marks * cos);
      const len = Math.hypot(nx, ny, 1);
      nimg.data[i] = 127.5 + (127.5 * nx) / len;
      nimg.data[i + 1] = 127.5 + (127.5 * ny) / len;
      nimg.data[i + 2] = 127.5 + 127.5 / len;
      const tone = 1 - 0.16 * cross;
      img.data[i] = 206 * tone; img.data[i + 1] = 205 * tone; img.data[i + 2] = 202 * tone;
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = 92 + 24 * cross;
      img.data[i + 3] = rimg.data[i + 3] = nimg.data[i + 3] = 255;
    }
  }
  ctx[0].putImageData(img, 0, 0);
  ctx[1].putImageData(rimg, 0, 0);
  ctx[2].putImageData(nimg, 0, 0);
  // engraving: a dark groove with one bright lip
  const curves = PANGEA_LINES.map((flat) => new THREE.SplineCurve(
    Array.from({ length: flat.length / 2 }, (_, k) => new THREE.Vector2(flat[2 * k], flat[2 * k + 1])),
  ).getPoints(flat.length * 3));
  const draw = (g, style, widthMm, shiftMm = 0) => {
    g.strokeStyle = style;
    g.lineWidth = widthMm * ppm;
    g.lineCap = g.lineJoin = 'round';
    for (const pts of curves) {
      g.beginPath();
      pts.forEach((q, k) => g[k ? 'lineTo' : 'moveTo']((q.x + shiftMm) * ppm, (q.y + shiftMm) * ppm));
      g.stroke();
    }
  };
  draw(ctx[2], 'rgb(128,128,255)', 0.8);
  draw(ctx[0], 'rgba(244,243,240,0.9)', 0.5, 0.22);
  draw(ctx[0], 'rgb(152,150,145)', 0.5);
  draw(ctx[1], 'rgb(96,96,96)', 0.6);
  pangeaWeightArt = { colour, rough, normal };
  return pangeaWeightArt;
}

function pangeaWeight(spec) {
  const art = pangeaWeightCanvases(spec.widthMm, spec.depthMm);
  const texture = (canvas) => {
    const t = new THREE.CanvasTexture(canvas);
    t.anisotropy = 8;
    return t;
  };
  const map = texture(art.colour);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map, roughnessMap: texture(art.rough), normalMap: texture(art.normal), roughness: 1, metalness: 1,
  });
}

function pangeaMaterials(finish) {
  const silver = () => anodised(anodisedColours.silver, 0.4);
  const base = () => paletteFinish('cerakote', finish.base, silver); // silver, or Cerakote coated
  const dark = { share: 0.4, glow: 0.12 };
  return {
    // clear enough that the switches and the plate show through it as a soft dark band, as on
    // the owner's side photo; the skirt lies against the bottom case, which shows more sharply
    topCase: frostedPC(0xf0f4f7, {
      roughness: 0.35, transmission: 0.92, glow: 0.06, thickness: 4.3,
      blurMm: { inside: 0.45, skirt: 0.15, below: -2.9 },
      photo: { transmission: 0.97, glow: 0.04 },
    }),
    topFrame: metal(0xd6d7d8, 0.035), // mirror-polished stainless
    innerFrame: silver(),
    innerRim: inside(silver(), { share: 0.85 }),
    bottomCase: base(),
    insideCase: inside(base(), { share: 0.9, fadeMm: [2, 9.5] }),
    switchTop: inside(plastic(0x26272a, 0.45), dark),
    switchBottom: inside(plastic(0x141517, 0.6), dark),
    plate: inside(anodised(anodisedColours.black, 0.5), dark),
    rubber: rubber(),
    weightFace: pangeaWeight({ widthMm: 374.5, depthMm: 52 }),
    weightEdge: metal(0xc9cacb, 0.3),
  };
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
        bezel: { side: 10, back: 8.7, front: 8.8 },
        radius: 5,
        // Measured from Bowl's own renders: the exploded view, with its camera solved from the
        // switch plate's 19.05 mm grid, checked against the underside view and the owner's photos.
        shape: {
          topY: 8,
          // The case is an 18.8 mm slab lying at the typing angle, the same thickness from
          // front to back. The front foot carries it: flat on the desk for 34.75 mm, then a
          // crisp corner and a single arc up into the slab's underside.
          underside: { slabMm: 18.8, footMm: 34.75, scoopMm: 20.1 },
          parts: [
            {
              // Frosted top case: a 4.3 mm wall standing on the bottom case's rim, with a
              // 1.1 mm skirt that carries on down over the bottom case
              material: 'topCase',
              closeLoop: true,
              creaseDeg: 25,
              rings: [
                { inset: 4.3, top: 0 },
                { inset: 0.8, top: 0 },
                { inset: 0.25, top: 0.25 },
                { inset: 0, top: 0.8 },
                { inset: 0, under: 0.4 },
                { inset: 0.4, under: 0 },
                { inset: 1.15, under: 0 }, // a hair into the metal: a gap here draws a broken dark line
                { inset: 1.15, top: 10.85 },
                { inset: 4.3, top: 10.85 },
              ],
            },
          ],
          // Bottom case: a tray with an 8.35 mm wide rim (7.35 mm high on the real one, a little
          // more here so that it backs the whole skirt). Under the slab, coves run from a thin
          // lip down to the flat base. Along the sides the base's edge comes in as
          // far as the belly is deep; the back cove is a 16 mm radius rolling onto the base.
          base: {
            wallMm: 1.1, rimMm: 7.9, rimWidthMm: 8.35, pocketMm: 4.2, lipMm: 2.1, chamferMm: 0.35,
            coveRadiusMm: 16, edgeRadiusMm: 5.5,
            // Through-weight: a stainless wedge, 1.7 mm at the front to 9.4 mm at the back, so it
            // follows the case's floor above and lies parallel to the desk below, just inside
            // its window
            weight: { widthMm: 374.5, depthMm: 52, fromFrontMm: 35.6, frontMm: 1.7, radiusMm: 2, gapMm: 0.5, recessMm: 0.8 },
            // four long pads; positions are to their centres
            feet: [
              { fromSideMm: 28.5, fromBackMm: 30, lengthMm: 16, widthMm: 5 },
              { fromSideMm: 12.5, fromFrontMm: 7.5, lengthMm: 16, widthMm: 4.8 },
            ],
            feetHeightMm: 1.2,
          },
          // Two frames on top: a mirror-polished steel ring with one full-depth bar, between
          // the numpad and the rest, and in its two openings satin anodised aluminium: the
          // strip under the F row, the short bars beside it and the block around the arrows.
          // The ring goes a hair into the wall: a gap here, too, draws a broken dark line.
          frame: {
            inset: 4.22, drop: 0.35, thicknessMm: 3, material: 'topFrame', edge: 0.4, windowRadius: 1, mirror: true,
            inner: { material: 'innerFrame', drop: 0.2, gapMm: 0.15, rimMm: 1.6, edge: 0.25 },
          },
          showsInside: true,
        },
        openings: [
          { x: 0, y: 0, w: 18.25, h: 6.25, cluster: 'main' },
          { x: 18.5, y: 0, w: 4, h: 6.25, cluster: 'numpad' },
        ],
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
        // The port, measured on Bowl's render of the case from behind and below: a pocket in the
        // belly's back cove, in the middle of the board
        usb: { fromBackMm: 17.5, y: -17.95, pocket: { widthMm: 14.2, heightMm: 8.1, radiusMm: 3.6, material: 'bottomCase' } },
        materials: pangeaMaterials(finish),
      };
    case 'neo65':
      return {
        kind: 'loft',
        frontHeightMm: 17,
        // 310.35 x 107.8 mm along the deck; front and back split as in the top view
        bezel: { side: 2.775, back: 7.2, front: 5.35 },
        radius: 3,
        // Measured from Qwertykeys' low side view, with its camera solved from the keycaps'
        // 19.05 mm grid, and from their straight-on bottom view.
        shape: {
          topY: 7,
          slabMm: 17, // the same thickness from front to back, walls square to the deck
          parts: [
            {
              material: 'case',
              closeBottom: true,
              creaseDeg: 20, // the belly leaves the wall at about 30 degrees, as a crisp line
              rings: [
                { inset: 2.2, top: 0 },
                { inset: 0.5, top: 0 },
                { inset: 0, top: 0.5 },
                { inset: 0, under: 0 },
                { wedgeBase: { sideSlope: 0.587, backMm: 9.75, frontMm: 0.1, radius: 2 } },
              ],
            },
          ],
          frame: { inset: 2.0, material: 'case' },
        },
        windows: [{ x: 0, y: 0, w: 16, h: 5, cluster: 'main' }],
        windowGapMm: { side: 0, ends: 0.6 },
        // the case's own 9.1 mm post in the gap between Fn and the arrows
        fillers: [{ x: 12.5, y: 4, w: 0.5, h: 1.1, cluster: 'main' }],
        fillerGapMm: -0.2,
        // Underside, measured from Qwertykeys' bottom view (mm from the outer edges)
        underside: {
          weight: { kind: 'chroma', fromSideMm: 10.3, fromBackMm: 11, depthMm: 58, radiusMm: 1.4 },
          feet: [
            { fromSideMm: 16.2, fromFrontMm: 13.8, radiusMm: 4 },
            { fromSideMm: 15.7, fromBackMm: 16.3, radiusMm: 4 },
          ],
          feetHeightMm: 1.6,
        },
        // The port, measured on Qwertykeys' photo of the case standing on end: a pocket in the
        // middle of the belly's back facet
        usb: { fromBackMm: 9, y: -16.5, pocket: { widthMm: 14, heightMm: 7.8, radiusMm: 2.4, material: 'case' } },
        materials: {
          // Cerakote FX-112 Anthracite over black: a dark, faintly cool metal that goes from near
          // black to silver as it turns to the light, matched to Cerakote's photos of the finish
          case: flakeCoat({ hex: '#74757b', roughness: 0.34 }),
          plate: anodised(anodisedColours.black, 0.5),
          rubber: rubber(),
          ...(() => { const m = chromaWeight({ widthMm: 289.75, depthMm: 58 }); return { weightFace: m.face, weightEdge: m.edge }; })(),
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
        usb: { fromBackMm: 0.3, y: -3.3 }, // the opening is in the CAD, through a 7.4 mm wall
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
