// Bottom-out weight tiers, in the words Milktooth (milktooth.com) uses for switch weight.
// Milktooth doesn't publish cut-offs; these are fitted to how its pages label forces:
// 45 g "ultra light", 52 g "medium-light", 55 g and 62 g "medium", 62.5–67 g "medium-heavy",
// 70 g "heavy", 75 g "uniquely heavy" (heavier than 97% of switches).
export const TIERS = [
  { id: 'ultra-light', label: 'Ultra light', below: 48 },
  { id: 'light', label: 'Light', below: 52 },
  { id: 'medium-light', label: 'Medium-light', below: 55 },
  { id: 'medium', label: 'Medium', below: 62.5 },
  { id: 'medium-heavy', label: 'Medium-heavy', below: 70 },
  { id: 'heavy', label: 'Heavy', below: 80 },
  { id: 'extra-heavy', label: 'Extra heavy', below: Infinity },
];
export const PREFERRED = ['medium', 'medium-heavy', 'heavy'];

export const tierOf = (gf) => TIERS.find((t) => gf < t.below);

// Every bottom-out force a listing gives, e.g. "48/52/58±2g" → [48, 52, 58],
// "53 gf / 58 gf" → [53, 58]. Tolerances (±2) and other units are ignored.
export function forces(text) {
  if (!text) return [];
  const clean = String(text).replace(/±\s*\d+(\.\d+)?/g, '').replace(/\d+(\.\d+)?\s*mm/gi, '');
  return [...clean.matchAll(/\d+(\.\d+)?/g)].map((m) => Number(m[0])).filter((n) => n >= 20 && n <= 150);
}

// The tiers a switch falls in (several when it comes in more than one spring weight).
export function tiersFor(specs) {
  const seen = new Map();
  for (const gf of forces(specs?.bottomOutForce)) {
    const t = tierOf(gf);
    if (!seen.has(t.id)) seen.set(t.id, t);
  }
  return TIERS.filter((t) => seen.has(t.id));
}
