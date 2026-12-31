import pangea from './pangea-fullsize.js';
import neo65 from './neo65.js';
import constellation from './constellation.js';
import realforceR4Tkl from './realforce-r4-tkl.js';

/** The owner's boards with MX switches: the typing test and the EC builder list these. */
export const boards = [pangea, neo65, constellation];
/** Every board the 3D viewer can show. A board's `mount` is the keycap stem it takes: MX without one. */
export const viewerBoards = [...boards, realforceR4Tkl];
export default boards;
