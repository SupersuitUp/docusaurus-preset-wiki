import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WIKI = join(HERE, 'wiki.mjs');

function site(pkg) {
  const d = mkdtempSync(join(tmpdir(), 'dates-hook-'));
  if (pkg !== undefined) writeFileSync(join(d, 'package.json'), JSON.stringify(pkg));
  return d;
}
const LOCAL = { ...process.env };
delete LOCAL.VERCEL;
delete LOCAL.CI;
const run = (d, env = LOCAL) => spawnSync(process.execPath, [WIKI, 'check', 'dates-hook'], { cwd: d, encoding: 'utf8', env });

test('on a deploy build a missing prepare warns and passes, so no wiki stops deploying', () => {
  for (const flag of ['VERCEL', 'CI']) {
    const r = run(site({ scripts: {} }), { ...LOCAL, [flag]: '1' });
    assert.equal(r.status, 0, flag);
    assert.match(r.stderr, /wiki install-hooks/);
    assert.match(r.stderr, /warning only/);
  }
});

test('a wiki whose prepare installs the hook passes', () => {
  assert.equal(run(site({ scripts: { prepare: 'wiki install-hooks' } })).status, 0);
});

test('a prepare that chains the hook install passes', () => {
  assert.equal(run(site({ scripts: { prepare: 'husky && wiki install-hooks' } })).status, 0);
});

test('a wiki with no prepare fails and says how to fix it', () => {
  const r = run(site({ scripts: { build: 'docusaurus build' } }));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /prepare/);
  assert.match(r.stderr, /wiki install-hooks/);
});

test('a prepare without the hook install fails', () => {
  assert.equal(run(site({ scripts: { prepare: 'husky' } })).status, 1);
});

test('a folder with no package.json fails rather than passing silently', () => {
  assert.equal(run(site(undefined)).status, 1);
});

test('the full wiki check runs the dates-hook station', () => {
  const r = spawnSync(process.execPath, [WIKI, '--help'], { encoding: 'utf8' });
  assert.match(r.stdout, /dates-hook/);
});
