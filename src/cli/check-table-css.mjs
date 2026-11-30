#!/usr/bin/env node
// Refuse an instance stylesheet that sets `display: table` on `.markdown table` (docusaurus-preset-wiki#10).
//
// From 1.26.0, wiki.css makes a wide markdown table scroll inside its own box below 996px. Several
// instances carry a copy of the OLD framework rule, `.markdown table { display: table; width:
// 100% ... }`, in src/css/custom.css. It loads after wiki.css, so it cancels the narrow-screen rule
// and the page widens on a phone again, even on the fixed version, and nothing says why. This
// station names the copy so it can be deleted and cannot come back. A rule inside an @media block
// is left alone: a desktop-only `display: table` does not touch the phone layout.
//
// Like dates-hook: a deploy or CI build only warns, because a minor reaches every wiki through
// its caret range and failing every un-fixed deploy is worse than a wide table; the local
// build, where the fix is made, fails.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { isDirectRun } from './is-direct-run.mjs';

const SELECTOR = /(^|,)\s*\.markdown\s+table\s*$/;

/** Every top-level rule whose selector list holds `.markdown table` and that sets display: table. */
export function tableDisplayFindings(css) {
  // Comments become spaces of the same length, so offsets (and lines) stay true.
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  const hits = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '{') {
      const prelude = text.slice(start, i);
      if (depth === 0 && !prelude.trim().startsWith('@')) {
        const end = text.indexOf('}', i);
        const body = text.slice(i + 1, end === -1 ? text.length : end);
        const selectors = prelude.trim();
        if (selectors.split(',').some((s) => SELECTOR.test(`,${s}`)) && /(^|;|\s)display\s*:\s*table\s*(;|$|!)/.test(body)) {
          const at = start + (prelude.length - prelude.trimStart().length);
          hits.push({ line: text.slice(0, at).split('\n').length, selector: selectors.replace(/\s+/g, ' ') });
        }
        if (end !== -1) { i = end; start = end + 1; continue; }
      }
      depth += 1;
      start = i + 1;
    } else if (ch === '}') {
      depth = Math.max(0, depth - 1);
      start = i + 1;
    } else if (ch === ';' && depth === 0) {
      start = i + 1;
    }
  }
  return hits;
}

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (e.endsWith('.css')) acc.push(p);
  }
  return acc;
}

/** Findings across the instance's own stylesheets under src/css. */
export function scanCss(root) {
  return walk(join(root, 'src', 'css')).flatMap((f) =>
    tableDisplayFindings(readFileSync(f, 'utf8')).map((h) => ({ file: relative(root, f).split(sep).join('/'), ...h })));
}

if (isDirectRun(import.meta.url)) {
  const hits = scanCss(process.cwd());
  if (hits.length) {
    console.error('[wiki check] table-css: these rules set `display: table` on `.markdown table`, which cancels the');
    console.error('  preset\'s phone rule (a wide table scrolls in its own box) because they load after wiki.css:');
    for (const h of hits) console.error(`    ${h.file}:${h.line}  ${h.selector}`);
    console.error('  Fix: delete the rule (wiki.css already styles markdown tables), or drop its `display: table`.');
    if (process.env.VERCEL || process.env.CI) {
      console.error('  (deploy build: warning only, the deploy continues)');
      process.exit(0);
    }
    process.exit(1);
  }
}
