"""Sample base-kit colours from a GMK kit picture (the usual flat kit render: every cap
of the kit laid out in rows on a plain background).

For each picture it finds the caps (blobs that differ from the background), groups them
into rows, finds the QWERTY row (a ~1.5u key followed by ten 1u keys) and the home row
under it (~1.75u key, nine 1u keys, then a wide Enter), and reads colours off known keys:
  alphas:    Q..P and A..L
  modifiers: Tab, Caps Lock, left Shift and the bottom-row keys
  accents:   Esc (first key of the F row) and Enter
Each cap's colour is the most common colour on it; its legend colour is the median of the
pixels in the cap's top-left area that clearly differ from the cap.
If no QWERTY row is found, it falls back to clustering all cap pixels by frequency.

Usage: python3 -I tools/sample-kit-colours.py <index.json: {slug: image path}> <out.json>
"""
import json
import sys

import numpy as np
from PIL import Image
from scipy import ndimage


def to_lab(rgb):
    c = rgb.astype(np.float64) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def hexc(rgb):
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in rgb)


def mode_colour(px):
    """Most common colour (coarse bins), returned as the mean of that bin's pixels."""
    q = (px // 12).astype(np.int32)
    key = q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2]
    vals, inv, counts = np.unique(key, return_inverse=True, return_counts=True)
    best = np.argmax(counts)
    return px[inv == best].mean(0)


def cap_colours(img, lab, box):
    y0, y1, x0, x1 = box
    h, w = y1 - y0, x1 - x0
    inner = img[y0 + int(h * 0.12): y1 - int(h * 0.12), x0 + int(w * 0.12): x1 - int(w * 0.12)].reshape(-1, 3)
    if len(inner) < 20:
        return None, None
    cap = mode_colour(inner)
    region = img[y0 + int(h * 0.1): y0 + int(h * 0.62), x0 + int(w * 0.1): x0 + int(w * 0.7)].reshape(-1, 3)
    rlab = to_lab(region)
    d = np.linalg.norm(rlab - to_lab(cap[None])[0], axis=1)
    sel = region[d > 28]
    legend = np.median(sel, 0) if len(sel) >= max(6, 0.012 * len(region)) else None
    return cap, legend


def agg(pairs):
    caps = [c for c, _ in pairs if c is not None]
    legs = [l for _, l in pairs if l is not None]
    if not caps:
        return None
    return {'cap': np.median(np.array(caps), 0), 'legend': np.median(np.array(legs), 0) if legs else None}


def contrast(cap):
    l = 0.2126 * cap[0] + 0.7152 * cap[1] + 0.0722 * cap[2]
    return np.array([26, 26, 27.0]) if l > 140 else np.array([244, 244, 242.0])


def analyse(path):
    im = Image.open(path).convert('RGB')
    if im.width > 1400:
        im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
    img = np.asarray(im).astype(np.float64)
    lab = to_lab(img)
    H, W = img.shape[:2]
    border = np.concatenate([img[:4].reshape(-1, 3), img[-4:].reshape(-1, 3), img[:, :4].reshape(-1, 3), img[:, -4:].reshape(-1, 3)])
    bg = np.median(border, 0)
    mask = np.linalg.norm(lab - to_lab(bg[None])[0], axis=-1) > 10
    mask = ndimage.binary_opening(mask, iterations=1)
    mask = ndimage.binary_erosion(mask, iterations=1)
    labels, n = ndimage.label(mask)
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(labels)):
        if sl is None:
            continue
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        h, w = y1 - y0, x1 - x0
        if h < 0.025 * H or h > 0.25 * H or w < 0.6 * h:
            continue
        area = (labels[sl] == i + 1).sum()
        if area < 0.6 * h * w:
            continue
        boxes.append((y0, y1, x0, x1))
    block = lambda: alpha_block(img, lab, labels)
    if len(boxes) < 20:
        b = block()
        return (b, 'block') if b is not None else (fallback(img, lab, mask), 'clusters')
    u = float(np.median([b[1] - b[0] for b in boxes]))
    uw = float(np.median([b[3] - b[2] for b in boxes if 0.8 * u < b[3] - b[2] < 1.25 * u] or [u]))
    # rows
    boxes.sort(key=lambda b: (b[0] + b[1]) / 2)
    rows = []
    for b in boxes:
        yc = (b[0] + b[1]) / 2
        if rows and abs(rows[-1]['yc'] - yc) < 0.35 * u:
            rows[-1]['keys'].append(b)
            rows[-1]['yc'] = np.mean([(k[0] + k[1]) / 2 for k in rows[-1]['keys']])
        else:
            rows.append({'yc': yc, 'keys': [b]})
    for r in rows:
        r['keys'].sort(key=lambda b: b[2])
    width = lambda b: (b[3] - b[2]) / uw
    for ri, r in enumerate(rows[:-1]):
        k = r['keys']
        if len(k) < 11 or not (1.3 <= width(k[0]) <= 1.8) or not all(0.8 <= width(x) <= 1.25 for x in k[1:11]):
            continue
        home = rows[ri + 1]['keys']
        if len(home) < 11 or not (1.55 <= width(home[0]) <= 2.05):
            continue
        alphas = k[1:11] + home[1:10]
        enter = next((x for x in home[10:] if width(x) >= 1.9), None)
        mods = [k[0], home[0]]
        if ri + 2 < len(rows):
            mods.append(rows[ri + 2]['keys'][0])
        if ri + 3 < len(rows):
            bottom = rows[ri + 3]['keys']
            mods += [x for x in bottom[:3] if 1.1 <= width(x) <= 1.6]
        accents = []
        if ri >= 2 and rows[ri - 2]['keys'] and 0.8 <= width(rows[ri - 2]['keys'][0]) <= 1.25:
            accents.append(rows[ri - 2]['keys'][0])
        if enter is not None:
            accents.append(enter)
        a = agg([cap_colours(img, lab, b) for b in alphas])
        m = agg([cap_colours(img, lab, b) for b in mods])
        c = agg([cap_colours(img, lab, b) for b in accents]) or m
        if a and m:
            return finish(a, m, c), 'layout'
    b = block()
    if b is not None:
        return b, 'block'
    return fallback(img, lab, mask), 'clusters'


def alpha_block(img, lab, labels):
    """Renders where the caps of a row touch: the number row to the bottom row of the main
    block merge into one 15u x 5u blob. Sample keys at their standard ANSI positions."""
    best = None
    for i, sl in enumerate(ndimage.find_objects(labels)):
        if sl is None:
            continue
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if h < 40 or not (2.75 <= w / h <= 3.25):
            continue
        fill = (labels[sl] == i + 1).mean()
        if fill < 0.8:
            continue
        if best is None or h * w > best[2]:
            best = (sl, i + 1, h * w)
    if best is None:
        return None
    sl = best[0]
    Y0, X0 = sl[0].start, sl[1].start
    u = (sl[1].stop - X0) / 15.0
    v = (sl[0].stop - Y0) / 5.0
    key = lambda x, y, w=1.0: (int(Y0 + y * v + 0.08 * v), int(Y0 + (y + 1) * v - 0.08 * v), int(X0 + x * u + 0.08 * u), int(X0 + (x + w) * u - 0.08 * u))
    alphas = [key(1.5 + i, 1) for i in range(10)] + [key(1.75 + i, 2) for i in range(9)]
    mods = [key(0, 1, 1.5), key(0, 2, 1.75), key(0, 3, 2.25), key(0, 4, 1.25), key(1.25, 4, 1.25)]
    accents = [key(12.75, 2, 2.25)]
    # Esc: the leftmost cap just above the block (the F row), if there is one
    above = []
    for j, s2 in enumerate(ndimage.find_objects(labels)):
        if s2 is None:
            continue
        h, w = s2[0].stop - s2[0].start, s2[1].stop - s2[1].start
        if 0.7 * v <= h <= 1.3 * v and 0.7 * u <= w <= 1.3 * u and Y0 - 2.2 * v <= s2[0].start < Y0 - 0.5 * v and abs(s2[1].start - X0) < 0.5 * u:
            above.append((s2[0].start, s2[0].stop, s2[1].start, s2[1].stop))
    if above:
        accents.append(above[0])
    a = agg([cap_colours(img, lab, b) for b in alphas])
    m = agg([cap_colours(img, lab, b) for b in mods])
    c = agg([cap_colours(img, lab, b) for b in accents]) or m
    if not a or not m:
        return None
    return finish(a, m, c)


def kmeans(x, k, iters=20, seed=1):
    rng = np.random.default_rng(seed)
    cent = x[rng.choice(len(x), k, replace=False)]
    for _ in range(iters):
        d = ((x[:, None] - cent[None]) ** 2).sum(-1)
        lab = d.argmin(1)
        for j in range(k):
            if (lab == j).any():
                cent[j] = x[lab == j].mean(0)
    return cent, np.bincount(lab, minlength=k)


def fallback(img, lab, mask):
    px = img[mask]
    if len(px) > 60000:
        px = px[np.random.default_rng(0).choice(len(px), 60000, replace=False)]
    cent, counts = kmeans(px, 6)
    order = np.argsort(-counts)
    cent = cent[order]
    clab = to_lab(cent)
    caps = [cent[0]]
    for i in range(1, len(cent)):
        if all(np.linalg.norm(clab[i] - to_lab(c[None])[0]) > 18 for c in caps) and counts[order[i]] > 0.06 * counts.sum():
            caps.append(cent[i])
    a = {'cap': caps[0], 'legend': None}
    m = {'cap': caps[1] if len(caps) > 1 else caps[0], 'legend': None}
    c = {'cap': caps[2] if len(caps) > 2 else m['cap'], 'legend': None}
    return finish(a, m, c)


def finish(a, m, c):
    out = {}
    for name, g in (('alpha', a), ('mod', m), ('accent', c)):
        cap = g['cap']
        leg = g['legend'] if g['legend'] is not None else contrast(cap)
        out[name] = {'cap': hexc(cap), 'legend': hexc(leg)}
    return out


if __name__ == '__main__':
    index = json.load(open(sys.argv[1]))
    out, how = {}, {}
    for slug, path in sorted(index.items()):
        try:
            out[slug], how[slug] = analyse(path)
        except Exception as e:  # unreadable picture: leave the set out
            how[slug] = 'error: %s' % e
    json.dump(out, open(sys.argv[2], 'w'), indent=1)
    from collections import Counter
    print(Counter(v.split(':')[0] for v in how.values()))
    json.dump(how, open(sys.argv[2] + '.how.json', 'w'), indent=1)
