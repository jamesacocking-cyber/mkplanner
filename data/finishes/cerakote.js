// Cerakote H-Series: a thin ceramic coating sprayed onto the case and oven cured. Satin and
// opaque, so a coated case reads as coloured paint rather than coloured metal. The shades
// marked `metallic` carry a fine metal flake and keep a soft metal sheen.
//
// 100 colours spanning the H-Series range, listed in the order the picker shows them: the
// neutrals from white to black, then round the colour wheel from red to pink, then the earth
// tones from sand to dark brown. Names and codes from the H-Series catalogue as
// listed by Cerakote BC (cerakotebc.ca/h-series.html, an authorised applicator) and
// Cerakote's own pages, plus H-295, H-314, H-339, H-343 and H-349.
//
// Colours: close estimates, not yet sampled from Cerakote's swatch photos (cerakote.com
// could not be reached from the build machine). H-255 and H-265 lean on MyPerfectColor's
// published matches; H-8000 is RAL 8000.

export const cerakote = {
  name: 'Cerakote H-Series',
  estimated: true,
  colours: [
    // neutrals, white to black
    { code: 'H-140', name: 'Bright White', hex: '#f1f2f0' },
    { code: 'H-297', name: 'Stormtrooper White', hex: '#f3f4f2' },
    { code: 'H-136', name: 'Snow White', hex: '#ecece7' },
    { code: 'H-242', name: 'Hidden White', hex: '#d8d6cf' },
    { code: 'H-262', name: 'Stone Grey', hex: '#a49f95' },
    { code: 'H-157', name: 'Bright Nickel', hex: '#bdbcb6', metallic: true },
    { code: 'H-158', name: 'Shimmer Aluminum', hex: '#b4b6b7', metallic: true },
    { code: 'H-255', name: 'Crushed Silver', hex: '#aeb0b2', metallic: true },
    { code: 'H-151', name: 'Satin Aluminum', hex: '#a6a9ab', metallic: true },
    { code: 'H-152', name: 'Stainless', hex: '#a2a4a2', metallic: true },
    { code: 'H-150', name: 'Savage Stainless', hex: '#9a9b98', metallic: true },
    { code: 'H-130', name: 'Combat Grey', hex: '#8e9192' },
    { code: 'H-214', name: 'Smith & Wesson Grey', hex: '#87898b' },
    { code: 'H-147', name: 'Satin Mag', hex: '#8c9194', metallic: true },
    { code: 'H-170', name: 'Titanium', hex: '#8b8a86', metallic: true },
    { code: 'H-139', name: 'Steel Grey', hex: '#7e8284' },
    { code: 'H-213', name: 'Battleship Grey', hex: '#7c8285' },
    { code: 'H-188', name: 'Magpul Stealth Grey', hex: '#6f7376' },
    { code: 'H-402', name: 'Jesse James Cold War Grey', hex: '#6d757a' },
    { code: 'H-227', name: 'Tactical Grey', hex: '#6c6d68' },
    { code: 'H-184', name: 'Glock Grey', hex: '#66675f' },
    { code: 'H-237', name: 'Tungsten', hex: '#5f6061', metallic: true },
    { code: 'H-219', name: 'Gun Metal Grey', hex: '#585b5d', metallic: true },
    { code: 'H-234', name: 'Sniper Grey', hex: '#54575a' },
    { code: 'H-210', name: 'Sig Dark Grey', hex: '#4a4c4e' },
    { code: 'H-146', name: 'Graphite Black', hex: '#2e2f30' },
    { code: 'H-190', name: 'Armor Black', hex: '#1d1d1e' },
    { code: 'H-109', name: 'Gloss Black', hex: '#151515', gloss: true },
    // reds, oranges, yellows and golds
    { code: 'H-216', name: 'Smith & Wesson Red', hex: '#b2222b' },
    { code: 'H-167', name: 'USMC Red', hex: '#8d2026' },
    { code: 'H-221', name: 'Crimson', hex: '#7a1c28' },
    { code: 'H-128', name: 'Hunter Orange', hex: '#e65a1f' },
    { code: 'H-149', name: 'Copper Brown', hex: '#8b5b3d', metallic: true },
    { code: 'H-126', name: 'DeWalt Yellow', hex: '#f0b41b' },
    { code: 'H-144', name: 'Corvette Yellow', hex: '#f2c51e' },
    { code: 'H-166', name: 'Electric Yellow', hex: '#e0df3c' },
    { code: 'H-122', name: 'Gold', hex: '#b79342', metallic: true },
    { code: 'H-153', name: 'Shimmer Gold', hex: '#c4a869', metallic: true },
    { code: 'H-246', name: 'Desert Gold', hex: '#c2a060' },
    // greens
    { code: 'H-168', name: 'Zombie Green', hex: '#7bc143' },
    { code: 'H-343', name: 'MultiCam Bright Green', hex: '#7b8b55' },
    { code: 'H-339', name: 'MultiCam Pale Green', hex: '#a3a68a' },
    { code: 'H-247', name: 'Desert Sage', hex: '#9b9b84' },
    { code: 'H-256', name: 'Desert Verde', hex: '#8b8a6f' },
    { code: 'H-231', name: 'Magpul Foliage Green', hex: '#6f725f' },
    { code: 'H-204', name: 'MultiCam Green', hex: '#6b7654' },
    { code: 'H-189', name: 'Noveske Bazooka Green', hex: '#5f6a47' },
    { code: 'H-400', name: 'Jesse James Eastern Front Green', hex: '#555d49' },
    { code: 'H-232', name: 'Magpul O.D. Green', hex: '#5b5c46' },
    { code: 'H-240', name: 'Mil Spec O.D. Green', hex: '#51533f' },
    { code: 'H-236', name: 'O.D. Green', hex: '#4e513a' },
    { code: 'H-229', name: 'Sniper Green', hex: '#50594a' },
    { code: 'H-264', name: 'Mil Spec Green', hex: '#4e5846' },
    { code: 'H-200', name: 'Highland Green', hex: '#3b4d3c' },
    { code: 'H-296', name: 'Cobalt Kinetics Green', hex: '#3f6c4b' },
    { code: 'H-248', name: 'Forest Green', hex: '#2f4a36' },
    // teals and blues
    { code: 'H-175', name: 'Robin’s Egg Blue', hex: '#79c5c3' },
    { code: 'H-349', name: 'Aztec Teal', hex: '#1f7f80' },
    { code: 'H-169', name: 'Sky Blue', hex: '#8ab4d8' },
    { code: 'H-220', name: 'Ridgeway Blue', hex: '#4e77a6' },
    { code: 'H-185', name: 'Blue Titanium', hex: '#50657a', metallic: true },
    { code: 'H-295', name: 'Cobalt Kinetics Slate', hex: '#4b5661' },
    { code: 'H-171', name: 'NRA Blue', hex: '#213f7c' },
    { code: 'H-112', name: 'Cobalt', hex: '#2c4c7e', metallic: true },
    { code: 'H-245', name: 'Socom Blue', hex: '#394454' },
    { code: 'H-127', name: 'Kel-Tec Navy Blue', hex: '#253350' },
    { code: 'H-238', name: 'Midnight Blue', hex: '#1d2535' },
    // purples and pinks
    { code: 'H-138', name: 'Pastel Purple', hex: '#b7a2cd' },
    { code: 'H-197', name: 'Wild Purple', hex: '#7b4296' },
    { code: 'H-217', name: 'Bright Purple', hex: '#5c3e8e' },
    { code: 'H-314', name: 'Crushed Orchid', hex: '#7e5b8b', metallic: true },
    { code: 'H-244', name: 'Bazooka Pink', hex: '#eda4bf' },
    { code: 'H-224', name: 'Sig Pink', hex: '#d89ca6' },
    { code: 'H-141', name: 'Prison Pink', hex: '#e26ca0' },
    // sands, tans, browns and bronzes, light to dark
    { code: 'H-142', name: 'Light Sand', hex: '#cebc9c' },
    { code: 'H-199', name: 'Desert Sand', hex: '#c8b194' },
    { code: 'H-33446', name: 'Federal Standard Sabre Sand', hex: '#c2a985' },
    { code: 'H-143', name: 'Benelli Sand', hex: '#b8a386' },
    { code: 'H-203', name: 'McMillan Tan', hex: '#b39b73' },
    { code: 'H-235', name: 'Coyote Tan', hex: '#a88b67' },
    { code: 'H-30372', name: 'Brown Sand', hex: '#a08a6b' },
    { code: 'H-268', name: 'Troy Coyote Tan', hex: '#9c8666' },
    { code: 'H-261', name: 'Glock FDE', hex: '#897661' },
    { code: 'H-267', name: 'Magpul Flat Dark Earth', hex: '#8b7458' },
    { code: 'H-265', name: 'Flat Dark Earth', hex: '#857360' },
    { code: 'H-30118', name: 'Federal Standard Field Drab', hex: '#776b52' },
    { code: 'H-8000', name: 'RAL 8000', hex: '#826c34' },
    { code: 'H-259', name: 'Barrett Bronze', hex: '#7e6848', metallic: true },
    { code: 'H-293', name: 'Vortex Bronze', hex: '#75613f', metallic: true },
    { code: 'H-148', name: 'Burnt Bronze', hex: '#6f5739', metallic: true },
    { code: 'H-250', name: 'A.I. Dark Earth', hex: '#6e6050' },
    { code: 'H-269', name: 'Barrett Brown', hex: '#6c5948' },
    { code: 'H-212', name: 'Federal Brown', hex: '#6a5645' },
    { code: 'H-187', name: 'Noveske Tiger Eye Brown', hex: '#6d4e30' },
    { code: 'H-225', name: 'Mud Brown', hex: '#5f4e3d' },
    { code: 'H-7504M', name: 'Matte Brown', hex: '#5d4b3b' },
    { code: 'H-226', name: 'Patriot Brown', hex: '#5a4636' },
    { code: 'H-298', name: 'Plum Brown', hex: '#5a3f38' },
    { code: 'H-294', name: 'Midnight Bronze', hex: '#4b4134', metallic: true },
    { code: 'H-258', name: 'Chocolate Brown', hex: '#4a3629' },
  ],
};

export const palettes = { cerakote };
export default palettes;
