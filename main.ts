// LENTERA entry hand-in (Node 22, standard library only).
//
// The site is app/ — static files a browser opens at app/index.html, with
// nothing loaded over the network. This program stages the hand-in: it
// mirrors app/ and screenshots/ from beside this file into the output
// directory (MAKEFUN_OUTPUT_DIR, or /output in the grader) and writes
// output/dossier.json using the vendored make.fun library, so the dossier
// is byte for byte what the scorer's own copy of buildDossier writes
// from the same files.
//
// Usage outside the grader:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = resolve(fileURLToPath(new URL('.', import.meta.url)));
const target = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function mirror(name) {
  const src = join(here, name);
  if (!existsSync(src)) return;
  cpSync(src, join(target, name), { recursive: true });
}

mkdirSync(target, { recursive: true });
mirror('app');
mirror('screenshots');

const text = buildDossier(target, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(target, 'dossier.json'), text);
