// Keycap sets the 3D viewer can show. Each set: id, name, designer, profile (an id from
// data/profiles: the caps are drawn in the set's own shape), links, kits (with the
// viewer's notes), swatches, options (kit pickers), legendStyle (how its legends differ from
// GMK's usual, see buildLegendAtlas in src/legends.js) and capFor(key, choice), which gives a
// key's cap colour, legend colour and legend (see src/legends.js), `seeThrough` for a
// translucent cap (see ohm.js and src/seeThrough.js), and `row` for a cap shaped for another
// row than its key's. `mount` is the switch stem the caps push onto, as on the boards: MX
// without one. `included`: the caps come with the keyboard.
import { prussianAlert } from './prussian-alert.js';
import { analogDreamsR3 } from './analog-dreams-r3.js';
import { dualshotR2 } from './dualshot-r2.js';
import { tiramisu } from './tiramisu.js';
import { mtnuClassicBeige, mtnuWob } from './mtnu-classics.js';
import { strikerR2 } from './striker-r2.js';
import { windbreaker } from './windbreaker.js';
import { ohm } from './ohm.js';
import { realforceStock } from './realforce-stock.js';
import { ursaDolchNeue, ursaBlack, ursaClassic, ursaKokiriForest } from './ursa.js';

export const keycapSets = [
  prussianAlert, analogDreamsR3, dualshotR2, tiramisu, mtnuClassicBeige, mtnuWob, strikerR2, windbreaker, ohm,
  realforceStock, ursaDolchNeue, ursaBlack, ursaClassic, ursaKokiriForest,
];

/** The switch stem a board or a set is made for: 'mx' or 'topre' */
export const stemOf = ({ mount = 'mx' }) => mount;
/** The sets that fit a board */
export const setsFor = (board) => keycapSets.filter((s) => stemOf(s) === stemOf(board));
