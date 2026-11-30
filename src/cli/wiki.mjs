#!/usr/bin/env node
// The build-time checks and operator commands every family wiki runs, as one bin,
// so an instance's package.json says `wiki check` and never carries the scripts.
// Every command resolves the wiki root from the cwd it is run in.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { PREPARE } from './install-hooks.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OWNED } from './owned.mjs';
import { pillowPython, NO_PILLOW } from './pillow-python.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = process.cwd();
const [cmd, ...rest] = process.argv.slice(2);

// Paths the package owns: one list, shared with `wiki migrate` (src/cli/owned.mjs).

function node(script, ...args) {
  const r = spawnSync(process.execPath, [join(HERE, script), ...args], { cwd: ROOT, stdio: 'inherit' });
  return r.status ?? 1;
}

function python(script, ...args) {
  const py = pillowPython();
  if (!py) {
    console.error(`[wiki] ${script}: ${NO_PILLOW}.`);
    return 1;
  }
  const r = spawnSync(py[0], [...py.slice(1), join(HERE, 'python', script), ...args], { cwd: ROOT, stdio: 'inherit' });
  return r.status ?? 1;
}

const CHECKS = {
  'owned-files': () => {
    const found = OWNED.filter((p) => existsSync(join(ROOT, p)));
    if (found.length === 0) return 0;
    console.error(
      `[wiki check] these paths are owned by @supersuit/docusaurus-preset-wiki and must not exist in an instance:\n  ${found.join('\n  ')}\nDelete them; the package provides them.`,
    );
    return 1;
  },
  middleware: () => node('check-middleware.mjs'),
  // The page-dates snapshot only refreshes from the pre-commit hook, and only `prepare`
  // installs that hook. A wiki that took a new version straight from npm (never `wiki upgrade`)
  // has no prepare, so no commit refreshes the snapshot and every deployed date freezes.
  // The Continental Works team wiki froze at 2026-11-06 this way (#11). This reads package.json
  // only, so it runs the same on a shallow Vercel clone as on a laptop.
  'dates-hook': () => {
    const file = join(ROOT, 'package.json');
    let prepare = '';
    try { prepare = JSON.parse(readFileSync(file, 'utf8')).scripts?.prepare ?? ''; } catch {
      console.error(`[wiki check] dates-hook: cannot read ${file}; run from the wiki root`);
      return 1;
    }
    if (prepare.includes(PREPARE)) return 0;
    console.error(
      `[wiki check] dates-hook: package.json has no \`prepare\` that runs \`${PREPARE}\`, so no commit refreshes\n` +
      `  src/data/changelog-events.json and the deployed Created / Updated dates freeze.\n` +
      `  Fix: add "prepare": "${PREPARE}" to scripts (chain it with && if prepare already runs something), then run \`npx ${PREPARE}\` once.`,
    );
    // Wikis take a new minor through their caret range on the next deploy. Failing there would
    // stop every un-fixed wiki from deploying at all, which is worse than stale dates. So a deploy
    // or CI build only warns; the local build, where the person or agent can fix it, fails.
    if (process.env.VERCEL || process.env.CI) {
      console.error('  (deploy build: warning only, the deploy continues)');
      return 0;
    }
    return 1;
  },
  admonitions: () => node('check-admonitions.mjs'),
  // Parses every doc as Docusaurus will, so `Done in <4 months.` fails here, not in the deploy (#2).
  mdx: () => node('check-mdx.mjs'),
  // An instance's copied `.markdown table { display: table }` cancels the phone table rule (#10).
  'table-css': () => node('check-table-css.mjs'),
  'ascii-diagrams': () => node('check-ascii-diagrams.mjs'),
  // --accept and --json are how the gate is adopted and read, so they must reach it.
  'page-graphics': () => node('check-page-graphics.mjs', ...rest.filter((a) => a.startsWith('--'))),
  voice: () => node('check-voice.mjs'),
  'retired-words': () => node('check-retired-words.mjs'),
  tldr: () => node('check-tldr.mjs', ...rest.filter((a) => a.startsWith('--'))),
  llms: () => node('llms-txt.mjs'),
  links: () => node('check-links.mjs'),
  'image-weight': () => node('check-image-weight.mjs'),
  provenance: () => node('check-image-provenance.mjs', ...rest.filter((a) => a.startsWith('--'))),
};

function help() {
  console.log(`wiki <command>

  check [${Object.keys(CHECKS).join('|')}]
                       run one build-time check, or all of them in that order (the prebuild)
  share [...]          the unlock-link CLI: OPEN / UNLOCKED / BLOCKED / MINTABLE, focused shares
  migrate              move a wiki still carrying copied framework files (wiki-template v1.x) onto the package
  upgrade [--to v]     bring a wiki on the package to the newest release, printing the CHANGELOG between
  refresh-dates        rewrite src/data/changelog-events.json from full git history and stage it; the
                       Created / Updated line on every page and /changelog read it in production
                       (--check: exit 1 when it is behind; --no-stage)
  install-hooks        write the pre-commit hook that runs refresh-dates; idempotent, run by \`prepare\`
  gate set|status|link the password gate of the deployed wiki: set or rotate it through the Vercel API,
                       verify by read-back, redeploy, check the live site (wiki gate --help)
  hero <slug> [...]    render a page's hero through the wiki's Style Pack, read it back against the gate,
                       and publish the WebP with its recipe: --title, --labels, --beats, --alt, --prop, --tier,
                       --dry-run, --no-readback, --write, --json (wiki hero --help)
  icons                draw the favicon and PWA icon set from wiki.config.json (python3 + Pillow)
  optimize-images      WebP-convert and resize static images (python3 + Pillow)

Run from the wiki root (where wiki.config.json is).`);
}

let status;
switch (cmd) {
  case undefined:
  case '-h':
  case '--help':
  case 'help':
    help();
    status = 0;
    break;
  case 'check': {
    const which = rest.find((a) => !a.startsWith('--'));
    const order = which ? [which] : Object.keys(CHECKS);
    status = 0;
    for (const name of order) {
      if (!CHECKS[name]) {
        console.error(`[wiki check] unknown check "${name}". One of: ${Object.keys(CHECKS).join(', ')}`);
        status = 2;
        break;
      }
      status = CHECKS[name]();
      if (status !== 0) break;
    }
    break;
  }
  case 'share':
    status = node('unlock-link.mjs', ...rest);
    break;
  case 'gate':
    status = node('gate.mjs', ...rest);
    break;
  case 'hero':
    status = node('hero.mjs', ...rest);
    break;
  case 'migrate':
    status = node('migrate.mjs', ...rest);
    break;
  case 'upgrade':
    status = node('upgrade.mjs', ...rest);
    break;
  case 'refresh-dates':
    status = node('refresh-dates.mjs', ...rest);
    break;
  case 'install-hooks':
    status = node('install-hooks.mjs', ...rest);
    break;
  case 'icons':
    status = python('build-icons.py', ...rest);
    break;
  case 'optimize-images':
    status = python('optimize-images.py', ...rest);
    break;
  default:
    console.error(`[wiki] unknown command "${cmd}". Try --help.`);
    status = 2;
}
process.exit(status);
