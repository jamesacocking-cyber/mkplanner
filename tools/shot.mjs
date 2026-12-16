// Render the page headlessly and save screenshots: node tools/shot.mjs <outdir> [query...]
// Env: SHOT_DEVICE="iPhone 14" emulates a phone; SHOT_W / SHOT_H set the desktop viewport;
// SHOT_EVAL runs a snippet in the page (after the build) before each screenshot.
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright'); // pre-installed globally
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.otf': 'font/otf' };
const server = http.createServer(async (req, res) => {
  try {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const f = p.endsWith('/') ? p + 'index.html' : p;
    res.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' });
    res.end(await readFile(f));
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const port = server.address().port;
const [outDir = '/tmp/shots', ...queries] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const device = process.env.SHOT_DEVICE ? devices[process.env.SHOT_DEVICE] : null;
const page = await browser.newPage(device ?? { viewport: { width: Number(process.env.SHOT_W ?? 1400), height: Number(process.env.SHOT_H ?? 820) }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
for (const q of queries.length ? queries : ['']) {
  await page.goto(`http://localhost:${port}/viewer.html?${q}`);
  await page.waitForFunction(() => window.__mk && window.__mkBuilt, null, { timeout: 120000 });
  if (process.env.SHOT_EVAL) await page.evaluate(process.env.SHOT_EVAL);
  await page.evaluate(() => window.__mk.renderNow());
  const name = (process.env.SHOT_PREFIX ?? '') + (q || 'default').replace(/[^a-z0-9=&-]/gi, '_');
  await page.screenshot({ path: `${outDir}/${name}.png` });
  console.log('saved', name);
}
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();
server.close();
