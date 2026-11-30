// The table-css station (docusaurus-preset-wiki#10). 1.26.0 makes a wide table scroll inside its own
// box on a phone. Several instances carry a copy of the OLD framework rule,
// `.markdown table { display: table; width: 100% }`, in src/css/custom.css, which loads after
// wiki.css and cancels the narrow-screen rule, so the page widens again even on 1.26.0. The
// station refuses that copy so it cannot come back. The NEGATIVES matter: a rule inside a
// desktop @media block, a different selector, or display: block must pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tableDisplayFindings, scanCss } from './check-table-css.mjs';

test('the copied framework rule is refused, with its line', () => {
  const css = ':root { --x: 1; }\n\n.markdown table {\n  margin-bottom: 1.5rem;\n  display: table;\n  width: 100%;\n}\n';
  const hits = tableDisplayFindings(css);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 3);
});

test('a selector list that includes .markdown table is refused too', () => {
  assert.equal(tableDisplayFindings('.theme-doc-markdown table, .markdown table{display:table}').length, 1);
});

test('what only looks like it passes', () => {
  for (const css of [
    '.markdown table { display: block; overflow-x: auto; }',
    '.markdown table thead { display: table-header-group; }',
    '.markdown table td { display: table-cell; }',
    '@media (min-width: 997px) {\n  .markdown table { display: table; }\n}\n',
    '.other table { display: table; }',
    '/* .markdown table { display: table; } */',
  ]) assert.deepEqual(tableDisplayFindings(css), [], css);
});

test('wiki check table-css fails a local build and only warns on a deploy', () => {
  const root = mkdtempSync(join(tmpdir(), 'table-css-cli-'));
  mkdirSync(join(root, 'src', 'css'), { recursive: true });
  writeFileSync(join(root, 'src', 'css', 'custom.css'), '.markdown table { display: table; }\n');
  const wiki = join(dirname(fileURLToPath(import.meta.url)), 'wiki.mjs');
  const env = { ...process.env };
  delete env.VERCEL; delete env.CI;
  const local = spawnSync(process.execPath, [wiki, 'check', 'table-css'], { cwd: root, encoding: 'utf8', env });
  assert.equal(local.status, 1, local.stderr);
  assert.match(local.stderr, /src\/css\/custom\.css:1/);
  const deploy = spawnSync(process.execPath, [wiki, 'check', 'table-css'], { cwd: root, encoding: 'utf8', env: { ...env, VERCEL: '1' } });
  assert.equal(deploy.status, 0, deploy.stderr);
  assert.match(deploy.stderr, /warning only/);
});

test('scans the instance stylesheets under src/css, names file and line', () => {
  const root = mkdtempSync(join(tmpdir(), 'table-css-'));
  mkdirSync(join(root, 'src', 'css'), { recursive: true });
  writeFileSync(join(root, 'src', 'css', 'custom.css'), '\n.markdown table { display: table; width: 100%; }\n');
  writeFileSync(join(root, 'src', 'css', 'other.css'), '.markdown table { display: block; }\n');
  const hits = scanCss(root);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].file, 'src/css/custom.css');
  assert.equal(hits[0].line, 2);
});
