// Makes the home page's opening film from the 3D viewer itself, so new cases, colours or
// lighting in the viewer show up the next time this runs:
//   node tools/film-hero.mjs <work dir> [board id ...]
// About 20 minutes without a GPU. It resumes from the frames in the work dir, so use a new one
// after a change; naming boards films only those and leaves the video for a later run.
// 1. films each board in viewer.html on a transparent background, one WebP per frame
// 2. tools/hero/compose.html draws the moving graphics, the wipes and the boards for a time t
// 3. ffmpeg writes src/img/home/hero-wide.mp4, hero-tall.mp4 and their still pictures
// Change the boards, sets or camera moves in BOARDS (and the captions in src/home.js).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(import.meta.dirname, '..');
const work = path.resolve(process.argv[2] ?? '/tmp/film');
const FPS = 24, SECONDS = 21, FRAMES = 204; // 7 s a board plus the 1.5 s it takes to leave
const LIGHT = 'studio', SIZE = { width: 1440, height: 780 };
// from / to: [degrees round, degrees up, degrees of camera roll]
const BOARDS = [
  { id: 'pangea', q: 'board=pangea-fullsize&set=prussian-alert', from: [-34, 33, 5], to: [8, 46, -3] },
  { id: 'neo65', q: 'board=neo65&set=analog-dreams-r3&accent=yellow', from: [36, 52, -7], to: [-6, 34, 3] },
  { id: 'constellation', q: 'board=constellation&set=prussian-alert&alphas=cyrillic&accent=blue&plate=blue', from: [-8, 27, 4], to: [36, 48, -6] },
];
const pose = (b, u) => b.from.map((v, i) => v + (b.to[i] - v) * (u * 0.55 + u * u * (3 - 2 * u) * 0.45));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = p.startsWith('/film/') ? path.join(work, p.slice(6)) : path.join(root, p);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    if (p === '/src/app.js') { // a see-through canvas, and the live view's own renderer to film with
      const js = String(data);
      if (!js.includes('antialias: false')) throw new Error('src/app.js: renderer options changed, update tools/film-hero.mjs');
      data = `${js.replace('antialias: false', 'alpha: true, antialias: false')}\nwindow.__mkFilm = () => ({ ...window.__mk, composer, ground, resize, boardGroup, boardContact });`;
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
const bytes = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64');

async function filmBoard(board) {
  const dir = path.join(work, 'f', board.id);
  fs.mkdirSync(dir, { recursive: true });
  const files = Array.from({ length: FRAMES }, (_, i) => path.join(dir, `${String(i).padStart(3, '0')}.webp`));
  if (files.every((f) => fs.existsSync(f))) return;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: SIZE });
  await page.goto(`${base}/viewer.html?${board.q}&light=${LIGHT}`);
  await page.waitForFunction(() => window.__mk && window.__mkBuilt, null, { timeout: 180000 });
  await page.addStyleTag({ content: 'aside,.sitenav{display:none!important}body{padding:0!important;display:block!important}main{position:fixed!important;inset:0!important;height:100vh!important}canvas{width:100vw!important;height:100vh!important}' });
  await page.evaluate(() => {
    const m = window.__mkFilm(), cam = m.camera, gtao = m.composer.passes[1];
    m.scene.background = null;
    m.renderer.setClearColor(0x000000, 0);
    m.boardContact.visible = false; // the film draws its own shadow
    let box = null;
    m.boardGroup.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      box = box ? box.union(b) : b;
    });
    const V = cam.position.constructor, ends = ['min', 'max'], y0 = (box.min.y + box.max.y) / 2;
    const corners = ends.flatMap((x) => ends.flatMap((y) => ends.map((z) => new V(box[x].x, box[y].y, box[z].z))));
    cam.fov = 22;
    m.resize();
    cam.updateProjectionMatrix();
    gtao.updateGtaoMaterial({ samples: 8 });
    gtao.updatePdMaterial({ samples: 8 });
    const rad = Math.PI / 180;
    const place = ([az, el, roll], d) => {
      cam.position.set(Math.sin(az * rad) * Math.cos(el * rad) * d, y0 + Math.sin(el * rad) * d, Math.cos(az * rad) * Math.cos(el * rad) * d);
      cam.lookAt(0, y0, 0);
      cam.rotateZ(roll * rad);
      cam.updateMatrixWorld();
    };
    window.fit = (poses) => { // the closest distance that keeps the board in frame all the way
      for (let d = 400; ; d += 10) {
        if (d > 4000 || poses.every((p) => { place(p, d); return corners.every((c) => { const q = c.clone().project(cam); return Math.abs(q.x) < 0.97 && Math.abs(q.y) < 0.97; }); })) return d;
      }
    };
    window.shoot = (p, d) => {
      m.ground.visible = false;
      m.scene.background = null;
      place(p, d);
      m.mirror?.update(m.renderer, m.scene, cam); // what a polished frame reflects
      m.composer.render();
      m.renderer.shadowMap.autoUpdate = false; // only the camera moves, so one shadow map does
      return m.renderer.domElement.toDataURL('image/webp', 0.94);
    };
  });
  const distance = await page.evaluate((ps) => window.fit(ps), [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => pose(board, u)));
  for (const [i, file] of files.entries()) {
    if (fs.existsSync(file)) continue;
    fs.writeFileSync(file, bytes(await page.evaluate(([p, d]) => window.shoot(p, d), [pose(board, i / (FRAMES - 1)), distance])));
    if (i % 50 === 0) console.log(board.id, `${i}/${FRAMES}`);
  }
  await browser.close();
}

async function compose(shape, w, h, crf, still) {
  const out = path.join(root, 'src/img/home');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`${base}/tools/hero/compose.html`);
  const draw = async (t) => bytes(await page.evaluate((a) => window.draw(...a), [t, w, h]));
  fs.writeFileSync(path.join(out, `hero-${shape}.jpg`), await draw(0 + still));
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow',
    '-crf', String(crf), '-pix_fmt', 'yuv420p', '-g', String(FPS * 2), '-movflags', '+faststart', '-an', path.join(out, `hero-${shape}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ended = new Promise((resolve, reject) => ff.on('close', (c) => (c ? reject(new Error(`ffmpeg: ${c}`)) : resolve())));
  for (let i = 0; i < SECONDS * FPS; i++) if (!ff.stdin.write(await draw(i / FPS))) await new Promise((r) => ff.stdin.once('drain', r));
  ff.stdin.end();
  await ended;
  await browser.close();
  console.log('wrote', `hero-${shape}`);
}

const only = process.argv.slice(3);
await Promise.all(BOARDS.filter((b) => !only.length || only.includes(b.id)).map(filmBoard));
if (!only.length) await Promise.all([compose('wide', 1920, 900, 25, 2.6), compose('tall', 880, 1180, 26, 2.6)]);
server.close();
