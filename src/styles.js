import * as THREE from 'three';

// Case looks per board (stylised from the product photos and colourway descriptions in
// data/boards/*.js), and placeholder keycap colourways until real sets come in (step 3).

const anodised = (color, roughness = 0.42) =>
  new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness });
const plate = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, metalness: 0.6, roughness: 0.55 });

export function caseStyle(board) {
  const m = board.case.materials;
  switch (board.id) {
    case 'pangea-fullsize':
      // Glacier: frosted PC top case, silver anodised bottom case and frames, steel top frame
      return {
        bezel: anodised(m.tklAndNumpadFrames.colour, 0.38),
        upper: new THREE.MeshPhysicalMaterial({
          color: m.topCase.colour, roughness: 0.55, metalness: 0, transmission: 0.55, thickness: 6, ior: 1.58,
        }),
        lower: anodised(m.bottomCase.colour, 0.45),
        plate,
        split: 8, // world height (mm) of the joint between top and bottom case
      };
    case 'constellation':
      return {
        bezel: new THREE.MeshPhysicalMaterial({
          color: m.case.colour, roughness: 0.35, metalness: 0, transmission: 0.6, thickness: 8, ior: 1.58,
        }),
        upper: new THREE.MeshPhysicalMaterial({
          color: m.case.colour, roughness: 0.35, metalness: 0, transmission: 0.6, thickness: 8, ior: 1.58,
        }),
        lower: null,
        plate,
        split: null,
      };
    default:
      return {
        bezel: anodised(m.case?.colour ?? 0x222222, 0.5),
        upper: anodised(m.case?.colour ?? 0x222222, 0.5),
        lower: null,
        plate,
        split: null,
      };
  }
}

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
