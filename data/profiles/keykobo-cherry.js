// Keykobo's Cherry profile (doubleshot ABS). Keykobo publishes no drawings; its caps are sold
// as Cherry profile, so this is GMK's shape (see gmk-cherry.js) under its own name.
import gmkCherry from './gmk-cherry.js';

export default {
  ...gmkCherry,
  id: 'keykobo-cherry',
  name: 'Keykobo (Cherry profile)',
  manufacturer: 'Keykobo',
  confidence: "Assumed the same as GMK's Cherry profile; not measured.",
  sources: gmkCherry.sources,
};
