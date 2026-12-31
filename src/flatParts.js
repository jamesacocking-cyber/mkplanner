import * as THREE from 'three';

// Flat parts cut from sheet: top frames, switch plate, PCB. An area is described with
// rectangles, some solid and some cut away, and becomes a closed solid with rounded corners
// and rounded-over edges. The faces' normals are exact, so a polished one stays a flat mirror
// right up to its edge.
//
// Deck frame (see case.js). Rectangles are { x0, x1, z0, z1 }.

const ARC = 6; // segments in a rounded corner
const EDGE = 4; // segments in a rounded-over edge

/** Grow (or, with a negative amount, shrink) a rectangle on every side. */
export const grow = (r, by) => ({ x0: r.x0 - by, x1: r.x1 + by, z0: r.z0 - by, z1: r.z1 + by });

/**
 * The outlines of what is left of `solid` once `cuts` are taken away: loops of corners
 * [x, z], with the solid on the left when x points right and z up.
 */
export function traceOutline(solid, cuts = []) {
  const round = (v) => Math.round(v * 1e4) / 1e4; // edges meant to line up do so exactly
  const rects = [...solid, ...cuts];
  const axis = (a, b) => [...new Set(rects.flatMap((r) => [round(r[a]), round(r[b])]))].sort((p, q) => p - q);
  const xs = axis('x0', 'x1'), zs = axis('z0', 'z1');
  const inside = (list, x, z) => list.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  const filled = (i, j) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false;
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
    return inside(solid, x, z) && !inside(cuts, x, z);
  };
  // every cell side between solid and empty, by the grid point it starts from
  const from = new Map();
  const side = (i0, j0, i1, j1) => {
    const key = `${i0},${j0}`;
    if (!from.has(key)) from.set(key, []);
    from.get(key).push({ i0, j0, i1, j1 });
  };
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      if (!filled(i, j)) continue;
      if (!filled(i, j - 1)) side(i, j, i + 1, j);
      if (!filled(i + 1, j)) side(i + 1, j, i + 1, j + 1);
      if (!filled(i, j + 1)) side(i + 1, j + 1, i, j + 1);
      if (!filled(i - 1, j)) side(i, j + 1, i, j);
    }
  }
  const loops = [];
  for (const starts of from.values()) {
    while (starts.length) {
      const loop = [];
      let s = starts.pop();
      while (s) {
        const last = loop[loop.length - 1];
        const turn = last && (last.i1 - last.i0) * (s.j1 - s.j0) - (last.j1 - last.j0) * (s.i1 - s.i0);
        if (last && turn === 0) Object.assign(last, { i1: s.i1, j1: s.j1 }); else loop.push({ ...s });
        const next = from.get(`${s.i1},${s.j1}`) ?? [];
        // where two solids touch at a corner, turning left keeps them apart
        const left = next.findIndex((n) => (s.i1 - s.i0) * (n.j1 - n.j0) - (s.j1 - s.j0) * (n.i1 - n.i0) > 0);
        s = next.splice(Math.max(0, left), 1)[0];
      }
      // the walk may have started part way along a side
      const a = loop[0], b = loop[loop.length - 1];
      if (loop.length > 1 && (b.i1 - b.i0) * (a.j1 - a.j0) === (b.j1 - b.j0) * (a.i1 - a.i0)) {
        a.i0 = b.i0; a.j0 = b.j0;
        loop.pop();
      }
      loops.push(loop.map((e) => [xs[e.i0], zs[e.j0]]));
    }
  }
  return loops;
}

/**
 * Points along a loop moved outwards by `d`, with its corners rounded: `convex` is the
 * radius of the solid's own corners, `concave` that of corners cut into it. Always the same
 * number of points for a loop, whatever `d` is. Each is { x, z, nx, nz }, n facing out.
 */
function roundedLoop(corners, d, { convex, concave }) {
  const n = corners.length;
  const dir = corners.map(([x, z], i) => {
    const [x1, z1] = corners[(i + 1) % n];
    const len = Math.hypot(x1 - x, z1 - z);
    return [(x1 - x) / len, (z1 - z) / len];
  });
  return corners.flatMap(([x, z], i) => {
    const a = dir[(i + n - 1) % n], b = dir[i];
    const na = [a[1], -a[0]], nb = [b[1], -b[0]];
    const out = a[0] * b[1] - a[1] * b[0] > 0 ? 1 : -1; // 1 for a convex corner
    const r = Math.max(0, out > 0 ? convex + d : concave - d);
    const px = x + d * (na[0] + nb[0]), pz = z + d * (na[1] + nb[1]);
    const cx = px - r * (a[0] + out * na[0]), cz = pz - r * (a[1] + out * na[1]);
    return Array.from({ length: ARC + 1 }, (_, k) => {
      const t = (k / ARC) * (Math.PI / 2), c = Math.cos(t), s = Math.sin(t);
      const nx = na[0] * c + nb[0] * s, nz = na[1] * c + nb[1] * s;
      return { x: cx + out * r * nx, z: cz + out * r * nz, nx, nz };
    });
  });
}

/**
 * A closed solid from outlines (see traceOutline) between two heights.
 * @param edge    radius of its rounded-over edges, top and bottom (0 for sharp ones)
 * @param convex  radius of the outline's own corners
 * @param concave radius of the corners cut into it
 * @param holes   an `edge`, `convex` or `concave` of their own for the holes in it
 */
export function flatPart(loops, { top, bottom, edge = 0.3, convex = 0.5, concave = 1, holes: ofHoles }) {
  const area = (l) => l.reduce((sum, [x, z], i) => { const q = l[(i + 1) % l.length]; return sum + x * q[1] - q[0] * z; }, 0);
  const cut = (loop) => {
    const own = { edge, convex, concave, ...(area(loop) < 0 && ofHoles) };
    return { ...own, convex: Math.max(own.convex, own.edge + 0.02) }; // no corner shrinks to a point
  };
  // the section, from the top face round to the underside: how far out, how high, which way it faces
  const sectionOf = (r) => {
    const section = [];
    for (let i = r ? 0 : EDGE; i <= EDGE; i++) {
      const t = (i / EDGE) * (Math.PI / 2), c = Math.cos(t), s = Math.sin(t);
      section.push({ d: r * (s - 1), y: top + r * (c - 1), up: c, out: s });
    }
    section.push(...section.map((p) => ({ ...p, y: top + bottom - p.y, up: -p.up })).reverse());
    return section;
  };

  const pos = [], nor = [], idx = [];
  const vertex = (p, y, up, out) => {
    pos.push(p.x, y, p.z);
    nor.push(p.nx * out, up, p.nz * out);
    return pos.length / 3 - 1;
  };
  for (const loop of loops) {
    const radii = cut(loop);
    let above = null;
    for (const s of sectionOf(radii.edge)) {
      const ring = roundedLoop(loop, s.d, radii).map((p) => vertex(p, s.y, s.up, s.out));
      if (above) {
        ring.forEach((c, i) => {
          const j = (i + 1) % ring.length;
          idx.push(above[i], above[j], c, above[j], ring[j], c);
        });
      }
      above = ring;
    }
  }

  // the two faces: each outer outline with the holes that lie in it
  const contains = (l, [x, z]) => l.reduce((odd, [x0, z0], i) => {
    const [x1, z1] = l[(i + 1) % l.length];
    return (z0 > z) !== (z1 > z) && x < x0 + ((z - z0) / (z1 - z0)) * (x1 - x0) ? !odd : odd;
  }, false);
  const outers = loops.filter((l) => area(l) > 0), holes = loops.filter((l) => area(l) < 0);
  for (const outer of outers) {
    const parts = [outer, ...holes.filter((h) => contains(outer, h[0]))].map((l) => roundedLoop(l, -cut(l).edge, cut(l)));
    const flat = parts.map((l) => l.map((p) => new THREE.Vector2(p.x, p.z)));
    const tris = THREE.ShapeUtils.triangulateShape(flat[0], flat.slice(1));
    for (const [y, up] of [[top, 1], [bottom, -1]]) {
      const at = parts.flat().map((p) => vertex(p, y, up, 0));
      const pt = flat.flat();
      for (const [a, b, c] of tris) {
        const turn = (pt[b].x - pt[a].x) * (pt[c].y - pt[a].y) - (pt[b].y - pt[a].y) * (pt[c].x - pt[a].x);
        if (turn * up < 0) idx.push(at[a], at[b], at[c]); else idx.push(at[a], at[c], at[b]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
