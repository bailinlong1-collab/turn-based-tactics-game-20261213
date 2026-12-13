// Ashen Banner — entrypoint
// =========================
//
// Ashen Banner is a turn-based tactics game: five heroes (knight, archer, mage,
// cleric and rogue) fight through a three-chapter grid campaign against the
// Ember Warlord's forces, with terrain cover, combat forecasts, counterattacks,
// enemy AI and permadeath. The whole game lives in game/index.html as plain
// static files — no build step, no dependencies, no network requests — so it
// runs offline in a desktop browser.
//
// This file is only the delivery step for the make.fun bounty. When the grader
// runs it, it stages game/ and screenshots/ into the output directory and asks
// the vendored make.fun library to summarise the entry as dossier.json, which
// is what the judge reads. Nothing here touches gameplay.
//
// Local use:
//   node serve.ts                                  # play at http://localhost:8080
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # rehearse the handoff

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Where things live: this repo on one side, the grader's drop-off folder
// (or a local stand-in named by MAKEFUN_OUTPUT_DIR) on the other.
const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's limits for an entry, mirrored here so a doomed submission is
// refused locally with a readable explanation instead of failing silently in
// grading: at most 4 screenshots of 256 KiB each, at most 993 entries under
// game/ totalling 48 MiB, and no game/ path longer than 1000 bytes. Only
// text_max_bytes changes the dossier's own bytes; the rest are pass/fail gates.
const ENTRY_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy the playable game and its screenshots into the output directory. */
function stageStaticFiles(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });

  // Screenshots are expected, but staging should not crash without them —
  // the dossier step below reports their absence far more helpfully.
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsSource = join(repoDir, 'screenshots');
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
  }
}

/**
 * Write dossier.json for the staged entry. buildDossier bails out at the
 * first problem it meets, so on refusal we re-walk the tree ourselves and
 * print every problem at once — that full list is the difference between
 * fixing an entry in one pass and playing whack-a-mole across submissions.
 */
function emitDossier(): void {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, ENTRY_CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(describeRefusal(outputDir, 'game', ENTRY_CAPS, err));
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------------------
// Refusal reporting. The checks below mirror the dossier builder's rules so
// the message printed here names each offending path and the limit it broke.
// Only directory listings and the first 8 bytes of each screenshot are read.
// ---------------------------------------------------------------------------

function collectRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (value: number): string => value.toLocaleString('en-US');

  // The caps object names its tree limits after the root (game_max_files,
  // app_max_bytes, ...), so look them up by construction rather than by hand.
  const treeCap = (kind: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${kind}`];

  const isRealDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };

  // A directory we cannot list is itself a refusal reason, not a crash.
  function listEntries(path: string, shownAs: string) {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${shownAs} cannot be read`);
      return [];
    }
  }

  // --- Walk the game tree the same way the dossier builder does: every file,
  // directory and link counts as an entry, and file sizes are summed. ---
  const treeDir = join(dir, root);
  const entryLimit = treeCap('max_files') ?? Infinity;
  const byteLimit = treeCap('max_bytes') ?? Infinity;
  const pathLimit = treeCap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;

  if (!isRealDirectory(treeDir)) {
    problems.push(
      `dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`,
    );
  } else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const overlongPaths: string[] = [];
    // Entry counts per top-level folder, so an over-count report can point at
    // the folders actually responsible instead of just giving a total.
    const entriesByTopFolder = new Map<string, number>();
    let entryCount = 0;

    const pendingDirs = [''];
    while (pendingDirs.length > 0) {
      const relDir = pendingDirs.pop()!;
      const shownDir = relDir === '' ? `${root}/` : `${root}/${relDir}/`;
      for (const entry of listEntries(relDir === '' ? treeDir : join(treeDir, relDir), shownDir)) {
        const relPath = relDir === '' ? entry.name : `${relDir}/${entry.name}`;
        const pathBytes = Buffer.byteLength(relPath);
        if (pathBytes > pathLimit) {
          overlongPaths.push(
            `dossier cap: ${root}/${relPath} is a path of ${fmt(pathBytes)} bytes (max ${fmt(pathLimit)})`,
          );
        }

        entryCount++;
        const stats = lstatSync(join(treeDir, relPath));
        if (stats.isDirectory()) {
          directories.push(relPath);
          pendingDirs.push(relPath);
        } else if (stats.isFile()) {
          files.push({ path: relPath, bytes: stats.size });
        } else {
          problems.push(
            `dossier: ${root}/${relPath} is a symbolic link or special file (${root}/ holds plain files and directories only)`,
          );
        }

        if (relDir !== '') {
          const topFolder = relPath.split('/')[0]!;
          entriesByTopFolder.set(topFolder, (entriesByTopFolder.get(topFolder) ?? 0) + 1);
        }
      }
    }

    // Cap the path spam: five examples plus a count of the rest is plenty.
    problems.push(...overlongPaths.slice(0, 5));
    if (overlongPaths.length > 5) {
      problems.push(
        `dossier cap: ... and ${fmt(overlongPaths.length - 5)} more paths under ${root}/ over ${fmt(pathLimit)} bytes`,
      );
    }

    if (entryCount > entryLimit) {
      const busiest = [...entriesByTopFolder]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([folder, count]) => `${root}/${folder}/ (${fmt(count)})`);
      const hint = busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : '';
      problems.push(
        `dossier cap: ${root}/ has ${fmt(entryCount)} files and directories (max ${fmt(entryLimit)})${hint}`,
      );
    }

    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    if (totalBytes > byteLimit) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((file) => `${root}/${file.path} (${fmt(file.bytes)} bytes)`);
      problems.push(
        `dossier cap: ${root}/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(byteLimit)}); the largest: ${largest.join(', ')}`,
      );
    }

    // The page a browser opens must sit at the root of the tree, as a file,
    // and small enough for the dossier to carry.
    const indexPage = files.find((file) => file.path === 'index.html');
    if (directories.includes('index.html')) {
      problems.push(`dossier: ${root}/index.html is a directory, not the page`);
    } else if (indexPage === undefined) {
      problems.push(
        `dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`,
      );
    } else if (indexPage.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(
        `dossier cap: ${root}/index.html is ${fmt(indexPage.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`,
      );
    }
  }

  // --- Screenshots: plain, non-hidden files in name order; the first one is
  // the cover image, and each must really be a PNG or JPEG by magic bytes. ---
  const shotsDir = join(dir, 'screenshots');
  const shotCountLimit = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const shotByteLimit = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isRealDirectory(shotsDir)) {
    problems.push(
      'dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)',
    );
  } else {
    const shotNames = listEntries(shotsDir, 'screenshots/')
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();

    if (shotNames.length === 0) {
      problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    }
    if (shotNames.length > shotCountLimit) {
      problems.push(
        `dossier cap: screenshots/ has ${fmt(shotNames.length)} files (max ${fmt(shotCountLimit)}): ${shotNames.join(', ')}`,
      );
    }

    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shotNames) {
      const shotPath = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(
          `dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`,
        );
      }

      const shotBytes = lstatSync(shotPath).size;
      if (shotBytes > shotByteLimit) {
        problems.push(
          `dossier cap: screenshots/${name} is ${fmt(shotBytes)} bytes (max ${fmt(shotByteLimit)})`,
        );
      }

      const header = Buffer.alloc(8);
      const fd = openSync(shotPath, 'r');
      try {
        readSync(fd, header, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const looksLikePng = header.equals(pngMagic);
      const looksLikeJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
      if (!looksLikePng && !looksLikeJpeg) {
        problems.push(
          `dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`,
        );
      }
    }
  }

  return problems;
}

/** The stderr text for a refused entry: every problem found, then the builder's own first complaint. */
function describeRefusal(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let problems: string[] = [];
  try {
    problems = collectRefusals(dir, root, caps);
  } catch {
    // Something vanished mid-walk; fall through to the builder's message alone.
  }
  if (problems.length === 0) {
    return `main.ts: no dossier.json written: ${err.message}`;
  }
  const reasonCount = problems.length === 1 ? '1 reason' : `${problems.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${reasonCount}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

// Boot: stage the files, then hand the entry in.
stageStaticFiles();
emitDossier();
