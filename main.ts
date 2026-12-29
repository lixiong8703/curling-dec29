// Hammer House Curling — make.fun entry program (Node 22, standard library
// only). The game itself is the static site under game/ (open
// game/index.html in a desktop browser; no network, no build step). This
// program hands the entry in: it copies game/ and screenshots/ beside this
// file into /output and writes /output/dossier.json, the summary the judge
// reads, using buildDossier from the vendored make.fun library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open the printed URL.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: at most 4 screenshots of 256 KiB,
// game/ within 993 entries and 48 MiB, paths within 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Preflight summary, printed on every run so a local run shows exactly what
// is being handed in: game file count and bytes, and the screenshot list
// (the competition wants 3 or 4, the first by name being the cover).
function treeStats(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = treeStats(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files++;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

const gameStats = treeStats(join(here, 'game'));
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
  : [];
const shotBytes = shots.map((n) => statSync(join(here, 'screenshots', n)).size);
const shotsTotal = shotBytes.reduce((a, b) => a + b, 0);
const shotsLargest = shotBytes.length ? Math.max(...shotBytes) : 0;
console.log(`game/: ${gameStats.files} files, ${gameStats.bytes} bytes`);
console.log(`screenshots/: ${shots.length} (${shots.join(', ') || 'none'})`);
console.log(
  `screenshots bytes: ${shotsTotal} total, largest ${shotsLargest} of ${caps.screenshots.max_bytes} per-file cap`,
);
if (shots.length < 3 || shots.length > 4) {
  console.error('main.ts: screenshots/ must hold 3 or 4 images');
  process.exitCode = 1;
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
