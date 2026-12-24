import * as THREE from 'three';

// The Neo65's Mirror Chroma weight: polished steel with a thin PVD film whose colour runs from
// purple through indigo to teal along the panel, and moves along it as the viewing angle changes.
// Gold engraved border, orbit logo, "neo" and "LXV" marks, measured from Qwertykeys' straight-on
// bottom view of the brass weight, which has the same artwork.
//
// The live view works the colour out per pixel, in the shader. Photo mode's path tracer only
// reads the texture, so there the viewer has it painted for the camera's place (`paintFor`).

const PPM = 8; // texture pixels per mm

// The film's colours. 0 to 1 is what shows across the panel seen straight on, matched to
// Qwertykeys' render; those beyond come in from the ends as the panel turns, and are a guess.
const FILM = [
  [-0.8, '#c0616b'], [-0.35, '#a3558f'],
  [0, '#8d5ca6'], [0.28, '#6236a6'], [0.5, '#4831b2'], [0.72, '#2f52b2'], [1, '#1f8f9e'],
  [1.4, '#2f9b78'], [1.8, '#4fa05a'],
];
const FROM = FILM[0][0], SPAN = FILM[FILM.length - 1][0] - FROM;
const RAMP_PX = 512;

// Where a point lies in the film's colours: SPREAD across the panel, plus how far the direction
// to the eye leans along each axis of the panel's frame (x to its left, y into it, z to its front
// edge). The y part cancels the constant when seen straight on.
const SPREAD = 0.75;
const LEAN = new THREE.Vector3(0.75, 0.3, 0.45);
const filmAt = (u, toEye) => 0.5 + SPREAD * (u - 0.5) + LEAN.y + LEAN.dot(toEye);

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

let ramp = null; // shared by every build
function filmRamp() {
  if (ramp) return ramp;
  const c = canvas(RAMP_PX, 1);
  const g = c.getContext('2d', { willReadFrequently: true });
  const grad = g.createLinearGradient(0, 0, RAMP_PX, 0);
  for (const [t, hex] of FILM) grad.addColorStop((t - FROM) / SPAN, hex);
  g.fillStyle = grad;
  g.fillRect(0, 0, RAMP_PX, 1);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  ramp = { texture, pixels: g.getImageData(0, 0, RAMP_PX, 1).data };
  return ramp;
}

// The engraving, in mm from the panel's top left corner, as it reads from below with the back
// edge at the top
function engrave(ctx, stroke, wMm, hMm) {
  ctx.save();
  ctx.scale(PPM, PPM);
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
}

/** The film as seen from `eye` (panel frame, mm, from the panel's middle), with the engraving. */
function paint(ctx, eye, wMm, hMm) {
  const { pixels } = filmRamp();
  // the film changes slowly, so a coarse picture stretched over the panel will do
  const w = 96, h = 24;
  const small = canvas(w, h);
  const g = small.getContext('2d');
  const img = g.createImageData(w, h);
  const toEye = new THREE.Vector3();
  for (let j = 0, i = 0; j < h; j++) {
    for (let k = 0; k < w; k++, i += 4) {
      const u = (k + 0.5) / w, down = (j + 0.5) / h;
      toEye.set(eye.x - (0.5 - u) * wMm, eye.y, eye.z - (down - 0.5) * hMm).normalize();
      const at = THREE.MathUtils.clamp((filmAt(u, toEye) - FROM) / SPAN, 0, 1);
      const p = 4 * Math.round(at * (RAMP_PX - 1));
      img.data.set([pixels[p], pixels[p + 1], pixels[p + 2], 255], i);
    }
  }
  g.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, ctx.canvas.width, ctx.canvas.height);
  engrave(ctx, '#d9b871', wMm, hMm);
}

/**
 * The weight's face. `userData.paintFor(mesh, camera)` paints the texture as `camera` sees it.
 */
export function chromaWeight({ widthMm, depthMm }) {
  const W = Math.round(widthMm * PPM), H = Math.round(depthMm * PPM);
  const colour = canvas(W, H).getContext('2d');
  paint(colour, new THREE.Vector3(0, -1000, 0), widthMm, depthMm);
  const map = new THREE.CanvasTexture(colour.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  // Roughness: mirror (dark) with satin engraving (light), same artwork
  const rough = canvas(W, H).getContext('2d');
  rough.fillStyle = '#0c0c0c';
  rough.fillRect(0, 0, W, H);
  engrave(rough, '#9a9a9a', widthMm, depthMm);
  const roughnessMap = new THREE.CanvasTexture(rough.canvas);
  roughnessMap.anisotropy = 8;

  const material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map, roughnessMap, roughness: 1, metalness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.filmRamp = { value: filmRamp().texture };
    shader.uniforms.filmLean = { value: LEAN };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 filmLean;\nvarying vec3 vFilmLean;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFilmLean = normalMatrix * filmLean;');
    const n = (v) => v.toFixed(4);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D filmRamp;\nuniform vec3 filmLean;\nvarying vec3 vFilmLean;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        {
          float film = 0.5 + ${n(SPREAD)} * ( vMapUv.x - 0.5 ) + filmLean.y + dot( normalize( vViewPosition ), vFilmLean );
          vec3 filmColour = texture2D( filmRamp, vec2( ( film - ${n(FROM)} ) / ${n(SPAN)}, 0.5 ) ).rgb;
          // the engraving, rougher than the mirror, keeps its gold
          diffuseColor.rgb = mix( filmColour, diffuseColor.rgb, smoothstep( 0.1, 0.5, roughnessFactor ) );
        }`);
  };
  material.customProgramCacheKey = () => 'chroma-film';

  const centre = new THREE.Vector3();
  material.userData.paintFor = (mesh, camera) => {
    mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox.getCenter(centre);
    paint(colour, mesh.worldToLocal(camera.position.clone()).sub(centre), widthMm, depthMm);
    map.needsUpdate = true;
  };
  return material;
}
