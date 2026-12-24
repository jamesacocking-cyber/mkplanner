// Runs the checks for each typing game: every tools/test-typing-<game>.mjs there is.
import { readdir } from 'node:fs/promises';

for (const file of (await readdir(new URL('.', import.meta.url))).sort()) {
  if (/^test-typing-\w+\.mjs$/.test(file)) await import(`./${file}`);
}
