// Placeholder keycap colourways until real sets come in (step 3).

// ---- Placeholder colourways

export const colourways = {
  beige: {
    name: 'Classic beige (placeholder)',
    alpha: { cap: '#e9e2d0', legend: '#2d2a26' },
    mod: { cap: '#b8b1a0', legend: '#2d2a26' },
    accent: { cap: '#c2402f', legend: '#f3eee1' },
  },
  wob: {
    name: 'White on black (placeholder)',
    alpha: { cap: '#1e1f22', legend: '#f1f1f1' },
    mod: { cap: '#1e1f22', legend: '#f1f1f1' },
    accent: { cap: '#1e1f22', legend: '#e8b94a' },
  },
  blue: {
    name: 'Navy and cream (placeholder)',
    alpha: { cap: '#efe9da', legend: '#1d2c4c' },
    mod: { cap: '#1d2c4c', legend: '#efe9da' },
    accent: { cap: '#d9a441', legend: '#1d2c4c' },
  },
};

const ALPHA_IDS = new Set([
  'grave', 'minus', 'equal', 'lbracket', 'rbracket', 'backslash', 'semicolon', 'quote',
  'comma', 'period', 'slash', 'iso_hash', 'iso_backslash', 'bksp_split_l',
]);

/** Which colour group a key belongs to in a simple base-kit colourway. */
export function keyCategory(key) {
  const id = key.id;
  if (id === 'esc' || id === 'enter' || id === 'enter_iso' || id === 'kp_enter') return 'accent';
  if (/^[a-z]$/.test(id) || /^[0-9]$/.test(id) || ALPHA_IDS.has(id)) return 'alpha';
  if (/^kp[0-9]$/.test(id) || id === 'kp_dot' || id === 'kp00' || id === 'kp0_split_l') return 'alpha';
  return 'mod';
}
