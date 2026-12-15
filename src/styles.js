// Which colour group of a base kit each key belongs to.

const ALPHA_IDS = new Set([
  'grave', 'minus', 'equal', 'lbracket', 'rbracket', 'backslash', 'semicolon', 'quote',
  'comma', 'period', 'slash', 'iso_hash', 'iso_backslash', 'bksp_split_l',
]);

/** Which colour group a key belongs to in a base kit (alpha, mod or accent). */
export function keyCategory(key) {
  const id = key.id;
  if (id === 'esc' || id === 'enter' || id === 'enter_iso' || id === 'kp_enter') return 'accent';
  if (/^[a-z]$/.test(id) || /^[0-9]$/.test(id) || ALPHA_IDS.has(id)) return 'alpha';
  if (/^kp[0-9]$/.test(id) || id === 'kp_dot' || id === 'kp00' || id === 'kp0_split_l') return 'alpha';
  return 'mod';
}

/** Make sure a legend stays readable when a set's legend colour matches its cap colour. */
export function readableLegend(cap, legend) {
  const lum = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  };
  if (!legend || Math.abs(lum(cap) - lum(legend)) < 28) return lum(cap) > 140 ? '#1a1a1b' : '#f4f4f2';
  return legend;
}
