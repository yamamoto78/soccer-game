// Sunset Strikers — Harbor Cup: the entry program (Node 22, standard library
// only). It hands the game in: it copies this directory's game/ folder
// (plain static files a desktop browser loads offline) and screenshots/
// to /output, and writes /output/dossier.json with the vendored make.fun
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Revision (second commit): the entry now ignores its generated out/
// directory, so the repository holds only the source and the screenshots;
// the game itself is unchanged by this file, and its balance was tuned in
// the same revision (world.js: wider AI shooting range, softer tackles;
// shots.js: the staging autopilot dribbles at the goal, dodges sideways
// away from the nearest defender, and passes only now and then when
// crowded, so the staged matches score goals both ways).

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: the game tree, the screenshots and the dossier
// share /output's 1,000-entry, 64 MiB budget, so the caps below refuse an
// entry the scorer would refuse before it ever leaves this machine.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every plain file under `dir`, as paths relative to it, with sizes. */
function listFiles(dir: string, rel = ''): { path: string; bytes: number }[] {
  const found: { path: string; bytes: number }[] = [];
  for (const entry of readdirSync(join(dir, rel), { withFileTypes: true })) {
    const child = rel === '' ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) found.push(...listFiles(dir, child));
    else if (entry.isFile()) found.push({ path: child, bytes: statSync(join(dir, child)).size });
  }
  return found;
}

/** A short, readable list of every cap this entry breaks, if any. */
function checkCaps(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  const gameFiles = existsSync(gameDir) ? listFiles(gameDir) : [];
  const gameEntries = gameFiles.length + new Set(gameFiles.map((f) => f.path.split('/')[0])).size;
  if (gameEntries > caps.game_max_files) {
    problems.push(`game/ holds ${gameEntries} entries (max ${caps.game_max_files})`);
  }
  const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  if (gameBytes > caps.game_max_bytes) {
    problems.push(`game/ is ${gameBytes} bytes (max ${caps.game_max_bytes})`);
  }
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.'))
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} images (needs 3 or 4)`);
  }
  for (const shot of shots) {
    const bytes = statSync(join(shotsDir, shot.name)).size;
    if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
      problems.push(`screenshots/${shot.name} is ${bytes} bytes (max ${caps.screenshots?.max_bytes ?? 262144})`);
    }
  }
  return problems;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const problems = checkCaps();
if (problems.length > 0) {
  console.error(`main.ts: this entry breaks ${problems.length === 1 ? 'a cap' : 'caps'} the scorer would refuse:`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    const dossierBytes = statSync(join(out, 'dossier.json')).size;
    console.log(`main.ts: wrote ${out}/dossier.json (${dossierBytes} bytes)`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
