// Makes the copy of the site that gets published: node tools/pack-site.mjs [outdir]
// Everything is copied as it is, except that the 3D viewer's 40-odd modules (three.js and the
// viewer's own code) are packed into three small files, so a first visit doesn't fetch them one
// after another. The repository keeps the unpacked viewer: it runs from source with its import
// map, which local previews, tools/shot.mjs, tools/film-hero.mjs and the claude.ai copy rely on.
// If packing fails, the viewer is published unpacked rather than not at all.
import { cp, readdir, readFile, writeFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.resolve(process.argv[2] ?? path.join(root, '_site'));
const skip = new Set(['.git', '.github', 'node_modules', path.relative(root, out)]);
await rm(out, { recursive: true, force: true });
for (const name of await readdir(root)) {
  if (!skip.has(name)) await cp(path.join(root, name), path.join(out, name), { recursive: true });
}

async function packViewer() {
  const { build } = await import('esbuild');
  const page = path.join(out, 'viewer.html');
  let html = await readFile(page, 'utf8');
  const map = html.match(/[ \t]*<script type="importmap">([\s\S]*?)<\/script>\n?/);
  const entry = html.match(/[ \t]*<script type="module" src="(src\/app\.js)"><\/script>\n?/);
  if (!map || !entry) throw new Error('viewer.html no longer has the import map and module script this expects');
  const vendor = (to) => path.join(root, to);
  const alias = Object.fromEntries(Object.entries(JSON.parse(map[1]).imports).map(([from, to]) => [from.replace(/\/$/, ''), vendor(to)]));
  const { metafile } = await build({
    entryPoints: [path.join(root, entry[1])], outdir: path.join(out, 'packed'), entryNames: 'viewer-[hash]', chunkNames: '[name]-[hash]',
    bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2022', alias, metafile: true, absWorkingDir: root, logLevel: 'warning',
  });
  const files = Object.entries(metafile.outputs).map(([file, o]) => ({ ...o, url: path.relative(out, path.resolve(root, file)).split(path.sep).join('/') }));
  const main = files.find((f) => f.entryPoint === entry[1]);
  // what the viewer needs at once, so the browser asks for it all together; Photo mode's part still waits until it's used
  const now = main.imports.filter((i) => i.kind === 'import-statement').map((i) => path.relative(out, path.resolve(root, i.path)).split(path.sep).join('/'));
  html = html
    .replace(map[0], () => [main.url, ...now].map((u) => `  <link rel="modulepreload" href="${u}">\n`).join(''))
    .replace(entry[0], () => `  <script type="module" src="${main.url}"></script>\n`);
  await writeFile(page, html);
  for (const f of files) console.log(`${f.url}  ${Math.round((await stat(path.join(out, f.url))).size / 1024)} KB`);
}

try {
  await packViewer();
} catch (e) {
  console.error(e);
  console.log(`::warning::The 3D viewer was published unpacked (it works, but loads more slowly): ${String(e.message).split('\n')[0]}`);
  await cp(path.join(root, 'viewer.html'), path.join(out, 'viewer.html'));
  await rm(path.join(out, 'packed'), { recursive: true, force: true });
}
