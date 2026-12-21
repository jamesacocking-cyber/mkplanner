// Keycap sets the 3D viewer can show. Each set: id, name, designer, profile (an id from
// data/profiles: the caps are drawn in the set's own shape), links, kits (with the
// viewer's notes), swatches, options (kit pickers) and capFor(key, choice), which gives a
// key's cap colour, legend colour and legend (see src/legends.js).
import { prussianAlert } from './prussian-alert.js';
import { analogDreamsR3 } from './analog-dreams-r3.js';

export const keycapSets = [prussianAlert, analogDreamsR3];
