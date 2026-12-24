// Japanese sub-legends per key id, [legend, shifted legend]: the JIS kana layout on ANSI caps.
// This is the part every kit agrees on. A JIS board has four more keys than an ANSI one, and
// kits differ in where they put those keys' kana, so each set adds its own - = [ ] \ ' and `.
export const JIS_KANA = {
  1: ['ぬ'], 2: ['ふ'], 3: ['あ', 'ぁ'], 4: ['う', 'ぅ'], 5: ['え', 'ぇ'], 6: ['お', 'ぉ'], 7: ['や', 'ゃ'], 8: ['ゆ', 'ゅ'],
  9: ['よ', 'ょ'], 0: ['わ', 'を'],
  q: ['た'], w: ['て'], e: ['い', 'ぃ'], r: ['す'], t: ['か'], y: ['ん'], u: ['な'], i: ['に'], o: ['ら'], p: ['せ'],
  a: ['ち'], s: ['と'], d: ['し'], f: ['は'], g: ['き'], h: ['く'], j: ['ま'], k: ['の'], l: ['り'], semicolon: ['れ'],
  z: ['つ', 'っ'], x: ['さ'], c: ['そ'], v: ['ひ'], b: ['こ'], n: ['み'], m: ['も'], comma: ['ね', '、'], period: ['る', '。'],
  slash: ['め', '・'],
};

/** The same map in katakana (each hiragana character has its katakana twin 0x60 later) */
export function toKatakana(map) {
  const katakana = (text) => text.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  return Object.fromEntries(Object.entries(map).map(([id, legends]) => [id, legends.map(katakana)]));
}
