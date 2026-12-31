// The coatings a board's `finishes` can offer, by the id they are named with there (`palette`).
// Each has its `colours` ({ code, name, hex }) and a `note` for under the picker.
import { cerakote } from './cerakote.js';
import { montanaGold } from './montana-gold.js';

export const palettes = { cerakote, montanaGold };
/** The colour of a coating with this code, if it has one */
export const paletteColour = (palette, code) => palettes[palette].colours.find((c) => c.code === code);
