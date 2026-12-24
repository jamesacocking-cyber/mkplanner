import { Color, MathUtils } from 'three';
import { line } from './strokes.js';

// How see-through caps are drawn into the legend atlas (Keykobo Ohm's Semi-Transparent kit).
//
// Such a cap is two meshes: the plastic, whose texture is part transparent, and the layer inside it,
// which has slots that show through the plastic as soft dark lines from back to front. The slots
// were measured from the kit image and a photo of the real caps, in mm from the cap's middle; wide
// caps have thinner ones, further apart.
const ROWS = [[0.08, 0.37], [0.42, 0.58], [0.63, 0.94]]; // from back to front, of the cap's depth
const SMALL = { gaps: [1.48, 1.85], width: 0.75 }; // the gaps between them, by turns
const WIDE = { gaps: [2.3, 1.7], width: 0.55 };
const SIDE = 2.25; // none closer to the cap's sides

// The layer is solid under the legend: which rows have no slots there, and up to where (mm from
// the cap's left), by the legend's icon, direction or kind
const SOLID = {
  dual: { rows: [0, 2], to: 5 },
  text: { rows: [1], to: 11 },
  bksp: { rows: [1], to: 9.6 },
  enter: { rows: [1], to: 19 },
  up: { rows: [0, 1], to: 5 },
  down: { rows: [0, 1], to: 5 },
  left: { rows: [1], to: 7.6 },
  right: { rows: [1], to: 7.6 },
};

/** The slots, in mm on a w x d top (see mm() in legends.js), around the cap's legend */
export function drawSlots(g, w, d, legend) {
  const { gaps, width } = w > 13 ? WIDE : SMALL;
  const solid = SOLID[legend.icon ?? legend.dir ?? legend.kind];
  const xs = [0];
  for (let i = 0, x = gaps[0]; x <= w / 2 - SIDE; x += gaps[++i % 2]) xs.push(x, -x);
  // each is drawn a few times over, narrower every time, for soft edges
  for (const k of [1.9, 1.4, 0.95, 0.5]) {
    for (const x of xs) {
      ROWS.forEach(([from, to], row) => {
        if (solid?.rows.includes(row) && w / 2 + x < solid.to) return;
        g.globalAlpha = 0.33 + 0.07 * Math.sin(5 * x + 2 * row); // a little uneven, like the real ones
        line(g, [[w / 2 + x, from * d + 0.45], [w / 2 + x, to * d - 0.45]], { width: k * width });
      });
    }
  }
  g.globalAlpha = 1;
}

/**
 * The plastic: clearest in the middle of the top, denser and greener towards its edges, whose
 * colour the walls take too.
 * @param cell, pad, pxPerMm as in drawCap() in legends.js
 * @param plastic { cap, opacity } in the middle, { edge, edgeOpacity } at the edges
 */
const RAMP_MM = 1.9;
const STEPS = 12;
export function drawPlastic(g, cell, pad, pxPerMm, { cap, opacity, edge, edgeOpacity }) {
  const middle = new Color(cap);
  for (let i = 0; i <= STEPS; i++) {
    const t = MathUtils.smoothstep(i, 0, STEPS);
    const at = i ? (i / STEPS) * RAMP_MM * pxPerMm : -pad;
    const box = [cell.x + at, cell.y + at, cell.w - 2 * at, cell.h - 2 * at];
    g.clearRect(...box); // so that the transparency is this step's own
    g.globalAlpha = MathUtils.lerp(edgeOpacity, opacity, t);
    g.fillStyle = new Color(edge).lerp(middle, t).getStyle();
    g.fillRect(...box);
  }
  g.globalAlpha = 1;
}
