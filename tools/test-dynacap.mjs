// Checks the Dynacap planner's logic: listing classification, housing counts, cheapest packs.
import assert from 'node:assert/strict';
import { classify, packOf, pcbFamily, countsFromKeys, countsFromPlateOptions, needs, cheapest, nameScore, boardFrom, keysOf } from '../src/dynacap-lib.js';
import { parsePlateMaker } from './update-dynacap.mjs';
import { boards } from '../data/boards/index.js';
import { resolveKeys } from '../data/lib/layout.js';
import { KITS, PLATE_HELP } from '../data/dynacap/reference.js'; // fails here if the reference file doesn't parse

const P = (title, extra = {}) => ({ title, vendor: '', tags: [], ...extra });
const V = (title) => ({ title, price: '5.00', available: true });

// listings
assert.equal(classify(P('DynaCap™ 1u Housings'), V('Bone')).type, 'housing1u');
assert.equal(classify(P('DynaCap™ 1u Housings'), V('Bone')).pack, 18);
assert.equal(classify(P('DynaCap 2u Housings'), V('Black')).type, 'housing2u');
assert.equal(classify(P('DynaCap 2u Housings'), V('Black')).pack, 2);
assert.equal(classify(P('DynaCap™ 2u Sliders & 2u Wires'), V('DynaRed')).type, 'slider2u');
assert.equal(classify(P('DynaCap™ 1u Sliders'), V('Surf')).type, 'slider1u');
assert.equal(classify(P('DynaCap™ Stabilizer Stems & Housings'), V('Default Title')).type, 'stab');
assert.equal(classify(P('DynaCap Stabilizers'), V('Default Title')).type, 'stab');
const wire = classify(P('DynaCap™ Spacebar Wires'), V('6.25u'));
assert.equal(wire.type, 'wire'); assert.equal(wire.size, 6.25); assert.equal(wire.pack, 1);
assert.equal(classify(P('DynaCap Spacebar Wire'), V('3u')).pack, 2);
const domes = classify(P('DynaCap™ DOEMS'), V('Medium 45g / 72'));
assert.equal(domes.type, 'domes'); assert.equal(domes.weight, 'medium'); assert.equal(domes.pack, 72);
assert.equal(classify(P('DynaCap™ DOEMS'), V('Heavy 55g / 18')).pack, 18);
assert.equal(classify(P('DynaCap™ DOEMS'), V('Light')).pack, 18);
assert.equal(classify(P('DynaCap™ Conical Springs'), V('Gold Plated')).type, 'springs');
assert.equal(classify(P('DynaCap™ Silencing Rings'), V('Default Title')).type, 'rings');
assert.equal(classify(P('DynaCap™ Gaskets'), V('Default Title')).type, 'gaskets');
assert.equal(classify(P('DynaCap™ Hardware Kit'), V('Default Title')).type, 'screws');
assert.equal(classify(P('DynaCap Lube Pen'), V('Default Title')), null);
assert.equal(classify(P('GMK Gorp'), V('Base')), null);
assert.equal(classify(P('Gateron Oil King'), V('70 pcs')), null);
const pak = classify(P('75%/TKL DynaPak Add-on'), V('Default Title'));
assert.equal(pak.type, 'dynapak'); assert.equal(pak.kind, 'tkl-addon');
assert.equal(classify(P('60/65% DynaPak'), V('DynaRed / Bone')).kind, '6065');
assert.equal(classify(P('Bauer Lite DynaPak Plus'), V('Default Title')).plus, true);
const plate = classify(P('Bauer Lite DynaCap™ Plate'), V('Concrete'));
assert.equal(plate.type, 'plate'); assert.equal(plate.board, 'Bauer Lite');
assert.equal(classify(P('Kohaku DynaCap® EC Plate Kit'), V('Default Title')).integrated, true);
assert.equal(boardFrom('Derivative DynaCap® EC Plate Kit'), 'Derivative');
assert.equal(boardFrom('Bauer 65 Keyboard Kit Addons (Group Buy)'), 'Bauer 65');
assert.equal(boardFrom('The Wing Extra Parts'), 'Wing');
assert.equal(classify(P('DynaCap™ Slider Rings'), V('Silicone / 0.5mm')).type, 'rings');
const pcb = classify(P('Cipulot EC PCBs and Daughterboards'), V('EC60X-SE PCB'));
assert.equal(pcb.type, 'pcb'); assert.equal(pcb.family, '60');
assert.equal(classify(P('DC65 EC PCB'), V('Default Title')).family, '65');
assert.equal(classify(P('Sonic HE PCB for Neo65'), V('Default Title')), null);
assert.equal(classify(P('Neo65 Hotswap PCB'), V('Default Title')), null);
assert.equal(pcbFamily('EC TKL X SE'), 'tkl');
assert.equal(pcbFamily('EC Alice X'), 'alice');
assert.equal(packOf('Pack of 72', 'domes'), 72);

// housing counts
const counts = (id) => countsFromKeys(resolveKeys(boards.find((b) => b.id === id)));
const neo = counts('neo65');
assert.equal(keysOf(neo), 67);
assert.deepEqual(neo.bars, [6.25]);
assert.equal(neo.two, 3); // Backspace, Enter, left Shift (right Shift is 1.75u)
const pangea = counts('pangea-fullsize');
assert.equal(keysOf(pangea), 108);
assert.deepEqual(pangea.bars, [7]);
assert.equal(pangea.two, 7);

const sixty = countsFromPlateOptions('60', { bottom_row: '3' });
assert.equal(keysOf(sixty), 61); assert.deepEqual(sixty.bars, [6.25]);
assert.equal(keysOf(countsFromPlateOptions('60', { bottom_row: '0' })), 60); // 7u WK: 6 mods
assert.equal(keysOf(countsFromPlateOptions('65', { bottom_row: '1' })), 68);
assert.equal(keysOf(countsFromPlateOptions('tkl', { bottom_row: '3', f_row: '1' })), 87);
const split = countsFromPlateOptions('60', { bottom_row: '3', backspace: '1' });
assert.equal(keysOf(split), 62); assert.equal(split.two, 3);
assert.deepEqual(countsFromPlateOptions('60', { bottom_row: '7' }).bars, [3, 3]);
assert.equal(countsFromPlateOptions('60', { bottom_row: '15' }).wires[0], 6);

const list = needs(sixty);
const need = (t) => list.find((n) => n.type === t)?.need;
assert.equal(need('housing1u'), 57); assert.equal(need('housing2u'), 4); assert.equal(need('stab'), 2);
assert.equal(need('domes'), 61); assert.equal(list.find((n) => n.type === 'wire').size, 6.25);
assert.equal(needs(sixty, { integrated: true }).some((n) => n.type === 'housing1u'), false);
assert.equal(needs(sixty, { thinPlate: true }).some((n) => n.type === 'gaskets'), true);

// cheapest packs: 61 domes = 4 × 18 or 1 × 72
const best = cheapest([{ pack: 18, aud: 14, available: true }, { pack: 72, aud: 50, available: true }], 61);
assert.equal(best.offer.pack, 72); assert.equal(best.packs, 1);
const inStock = cheapest([{ pack: 18, aud: 5, available: false }, { pack: 18, aud: 9, available: true }], 18);
assert.equal(inStock.aud, 9);

// board search
assert.ok(nameScore('bauer lite', 'Bauer Lite') > 90);
assert.ok(nameScore('rin60', 'Rin60') > 90);
assert.ok(nameScore('Russ.Works Rin60 R2', 'Rin60') > 0);
assert.equal(nameScore('neo65', 'Bauer Lite'), 0);

// plate maker parser
const js = `const commonOptions = {};
const plateConfigs = [
  {
    id: "ec65x",
    title: "65% EC PCB",
    repo: "ec65x-plate-maker",
    defaultValues: {
      board: "EC65X",
      bottom_row: "0",
      enter: "0",
    },
    filenameFields: ["enter", "bottom_row"],
    groups: [
      { title: { en: "Base Board" }, original: "Base Board", fields: ["board"] },
    ],
    fields: {
      board: {
        en: "Base Board",
        layout: "wide",
        options: [
          { value: "Bauer_Lite", en: "Bauer Lite" },
          { value: "EC65X", en: "EC65X" },
        ],
      },
      enter: { en: "Enter", layout: "dense", options: commonOptions.enter },
      bottom_row: {
        en: "Bottom Row",
        layout: "dense",
        options: [
          { value: "0", en: "7U" },
          { value: "1", en: "6.25U" },
        ],
      },
    },
  },
];
const pcbDisplayMap = {
  ec65x: {
    main: "65%",
    sub: ["EC65X (Rev ≥1.0)", "DC65 (Rev ≥1.0)"],
  },
};
const state = {};`;
const [cfg] = parsePlateMaker(js, { enter: { 0: 'ANSI', 1: 'ISO' } });
assert.equal(cfg.repo, 'ec65x-plate-maker');
assert.equal(cfg.family, '65');
assert.deepEqual(cfg.pcbs, ['EC65X (Rev ≥1.0)', 'DC65 (Rev ≥1.0)']);
assert.deepEqual(cfg.fields.board.options.map((o) => o.value), ['Bauer_Lite', 'EC65X']);
assert.deepEqual(cfg.fields.enter.options.map((o) => o.label), ['ANSI', 'ISO']);
assert.deepEqual(cfg.fields.bottom_row.options.map((o) => o.label), ['7U', '6.25U']);
assert.deepEqual(cfg.filenameFields, ['enter', 'bottom_row']);

console.log('Dynacap planner logic OK');
assert.equal(classify(P('EC / Dynacap Plate Offsets and Screws'), V('Naevies Offsets 1.6x3.5')), null);
assert.equal(classify(P('EC / Dynacap Plate Offsets and Screws'), V('Dynacap Offsets 1.6x4.5')), null);
// Astro Domes
const astro = classify(P('[Pre-order] Astro Domes by BlindAssassin'), V('70g Weird (Green/Black)'));
assert.equal(astro.type, 'domes'); assert.equal(astro.weight, 'astro-70'); assert.equal(astro.pack, 36); assert.equal(astro.preorder, true);
assert.equal(classify(P('Astro Domes by BlindAssassin'), V('Lean')).weight, 'astro-90');
assert.equal(classify(P('Astro Domes by BlindAssassin'), V('Astro Dome sample Pack')).sample, true);
assert.equal(classify(P('DynaCap™ DOEMS'), V('Light')).brand, 'dynacap');
console.log('Astro Domes OK');
// MetaPulse
const MP = (v) => classify(P('MetaPulse EC Parts'), V(v));
assert.deepEqual([MP('1U Slider Pack - Standard MX - 10PCS').type, MP('1U Slider Pack - Standard MX - 10PCS').stem, MP('1U Slider Pack - Standard MX - 10PCS').pack], ['slider1u', 'mx', 10]);
assert.equal(MP('1U Slider Pack - HHKB Integrated/Realforce MX - 10PCS'), null);
assert.equal(MP('1U Housings - 10PCS').type, 'housing1u');
assert.equal(MP('2U Housings - 4PCS').pack, 4);
assert.equal(MP('2U Slider - Standard- OEM - 4PCS').stem, 'oem');
assert.equal(MP('2U Wire - 4PCS').type, 'wire2u');
assert.equal(MP('3U Wire-4pcs').size, 3);
assert.deepEqual(MP('Spacebar Wire - 1 Pack (6u+6.25u+7u)').sizes, [6, 6.25, 7]);
assert.equal(MP('Spacebar Housings and Sliders - MX - 2 Sets').type, 'stab');
assert.equal(MP('Springs - 100 PCS').pack, 100);
assert.equal(MP('Silencing Rings - 1 pack').type, 'rings');
assert.equal(MP('1U Housings - 10PCS').brand, 'metapulse');
const mpd = classify(P('MetaPulse Dome'), V('RS-55g-Version B / 70pcs'));
assert.equal(mpd.weight, 'mp-rs-55b'); assert.equal(mpd.pack, 70);
assert.equal(classify(P('MetaPulse Dome'), V('BS-40g / 23pcs')).weight, 'mp-bs-40');
assert.equal(classify(P('MetaPulse Domes Pack Pre-Order'), V('70 Domes / RS / 25g')).pack, 70);
assert.equal(classify(P('MetaPulse Bundle'), V('60-65% / MX / RS-30g')).kind, '6065');
assert.equal(classify(P('EM60% / GH60 EC PCB V2', { metakeebs: true }), V('Only Main Board/No DB')).type, 'pcb');
assert.equal(classify(P('DynaCap™ 1u Housings'), V('Bone')).brand, 'dynacap');
const mpNeeds = needs(sixty, { system: 'metapulse' });
assert.ok(mpNeeds.some((n) => n.type === 'wire2u'));
assert.ok(!mpNeeds.some((n) => n.type === 'screws'));
// weights in each shop's wording
const W = (title, v) => classify(P(title), V(v)).weight;
assert.equal(W('H2H + H2H₂ Metapulse EC Bundles', 'Pad / MX / BHS-75g'), 'mp-bs-75');
assert.equal(W('MetaPulse Bundles', 'MX / RS-55g (A) / 65%'), 'mp-rs-55a');
assert.equal(W('MetaPulse Bundle Pre-Order', '80% / RS / 55g B'), 'mp-rs-55b');
assert.equal(W('MetaPulse Ready-to-Build EC Kits', 'MX / Red Series - 35g / GH60 - ANSI'), 'mp-rs-35');
const mono = classify(P('Metapulse Red Series RS Domes'), V('55 g-B · 70 Stück'));
assert.equal(mono.weight, 'mp-rs-55b'); assert.equal(mono.pack, 70);
assert.equal(classify(P('Metapulse Blue Series BS Domes'), V('40 g · 90 Stück')).weight, 'mp-bs-40');
// bundle sizes: a 65g dome isn't a 65% bundle
assert.equal(classify(P('H2H + H2H₂ Metapulse EC Bundles'), V('Pad / MX / BS-65g')).kind, 'pad');
assert.equal(classify(P('H2H + H2H₂ Metapulse EC Bundles'), V('60% / OEM / RS-25g')).kind, '6065');
assert.equal(classify(P('MetaPulse Bundles'), V('MX / BS-65g / 80%')).kind, 'TKL');
assert.equal(classify(P('MetaPulse EC Keyboard Bundles'), V('Full Sized / MX / RS - 55g - Version A')).kind, 'Full size');
// boards of plates and kits
const B = (title, v) => classify(P(title, { tags: ['MetaPulse'] }), V(v)).board;
assert.equal(B('[Pre-Order] Snake/Toro/GH60 Extra Plate', 'GH60 - ANSI - Full Backspace - Full Right Shift'), 'GH60');
assert.equal(B('[Pre-Order] Snake/Toro/GH60 Extra Plate', 'Snake - WKL - ISO'), 'Snake60');
assert.equal(B('[Pre-Order] Snake/Toro/GH60 Extra Plate', 'Toro'), 'Toro60');
assert.equal(B('Snake60 extra EC Plate Pre-Order', 'WKL'), 'Snake60');
assert.equal(B('MetaPulse Parts', 'Snake60 - ANSI WKL - Plate only'), 'Snake60');
assert.equal(B('MetaPulse Ready-to-Build EC Kits', 'OEM / Blue Series - 50g / GH60 - ANSI'), 'GH60');
assert.equal(B('[Pre-Order] EC-Toro Ready-to-build Kit', 'MX / RS-35g / ISO-Split Backspace-7U'), 'Toro60');
const tofu = classify(P('Tofu60 3.0 EC Accessories'), V('MetaPulse Plate – Black Aluminum'));
assert.equal(tofu.board, 'Tofu60'); assert.equal(tofu.material, 'aluminium');
assert.equal(classify(P('Custom Plate & DXF Modification Service', { metakeebs: true }), V('Custom Plate Production / 100%')), null);
assert.equal(classify(P('Metapulse EC Single Parts'), V('2U Slider + Housings + Wire Pack')), null);
assert.ok(KITS.some((k) => k.system === 'metapulse') && PLATE_HELP.design.length > 0);
console.log('MetaPulse OK');
