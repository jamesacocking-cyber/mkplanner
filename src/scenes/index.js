// Cut-out scene styles for the wallpaper creator. Each style has several layouts (completely
// different compositions); a monthly edition (data/wallpaper/editions/) picks five versions per
// style, each naming a layout and its parameters. See kit.js for how a layout is written.
import bloom from './bloom.js';
import noir from './noir.js';
import individual from './individual.js';
import cute from './cute.js';
import minimal from './minimal.js';
import brutal from './brutal.js';
import serif from './serif.js';
import bento from './bento.js';
import retro from './retro.js';

export const SCENES = Object.fromEntries([bloom, noir, individual, cute, minimal, brutal, serif, bento, retro].map((s) => [s.id, s]));

// Options every scene has. Board size first: it's the one people reach for most.
export const SCENE_COMMON = [
  { k: 'boardSize', label: 'Board size', type: 'range', min: 0.3, max: 2, step: 0.01, def: 1 },
  { k: 'boardTilt', label: 'Board tilt', type: 'range', min: -90, max: 90, step: 1, def: 0 },
  { k: 'colours', label: 'Colours', type: 'select', options: [['theme', 'This version'], ['board', 'From my board']], def: 'theme' },
  { k: 'amount', label: 'Decoration', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
  { k: 'seed', label: '', type: 'button', text: 'Shuffle the layout', def: 1 },
];

// Display faces the scenes use (self-hosted in fonts/display, declared in src/wallpaper.css).
export const FONTS = {
  serif: '"Fraunces", "Iowan Old Style", Georgia, serif',
  soft: '"Fraunces Soft", "Fraunces", Georgia, serif',
  wide: '"Michroma", "Geist", "Helvetica Neue", Arial, sans-serif',
  grotesk: '"Space Grotesk", "Geist", "Helvetica Neue", Arial, sans-serif',
};
export function loadSceneFonts() {
  const faces = ['400 20px "Fraunces"', '900 20px "Fraunces"', 'italic 400 20px "Fraunces"', '700 20px "Fraunces Soft"', '20px "Michroma"', '700 20px "Space Grotesk"', '20px "Geist"', '20px "Geist Mono"', '20px "Geist Pixel"'];
  return Promise.all(faces.map((f) => document.fonts?.load(f).catch(() => {}))).catch(() => {});
}

// Pictures some scenes draw.
export const IMG = {};
export function preloadScenes() {
  const want = { chomp: 'src/img/chomp.svg' };
  return Promise.all(Object.entries(want).map(([k, src]) => new Promise((res) => {
    if (IMG[k]) return res();
    const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = res; im.src = src;
  })));
}
