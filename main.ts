// EMBERWAKE hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/: plain files a desktop
// browser opens offline. This program hands the entry in exactly the
// way the bounty asks: it copies game/ and screenshots/ from beside
// this file into the output directory and writes dossier.json there
// with buildDossier from the vendored make.fun library, under the
// same caps the sealed scorer uses, so a local run shows any refusal
// before the entry is ever submitted.
//
// Run it the way the grader does:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// With no MAKEFUN_OUTPUT_DIR it writes to /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so the dossier this program writes is
// the dossier the gate rebuilds and compares byte for byte.
const scorerCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): void {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function handIn(): void {
  if (!existsSync(join(repoDir, 'game', 'index.html'))) {
    throw new Error('game/index.html is missing beside main.ts — there is no game to hand in');
  }
  mkdirSync(outDir, { recursive: true });
  copyTree(join(repoDir, 'game'), join(outDir, 'game'));
  copyTree(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));
  const dossier = buildDossier(outDir, scorerCaps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`emberwake: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`emberwake: dossier refused: ${err.message}`);
  } else {
    console.error(`emberwake: hand-in failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exitCode = 1;
}
