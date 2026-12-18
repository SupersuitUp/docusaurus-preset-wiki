// The pre-commit hook: written once, kept current, never clobbering a hook the wiki already has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BEGIN, END, PREPARE, ensurePrepare, hookBlock, installHooks, mergeHook } from './install-hooks.mjs';

test('a fresh hook is a shell script holding exactly our block', () => {
  const out = mergeHook('', hookBlock());
  assert.ok(out.startsWith('#!/bin/sh\n'));
  assert.ok(out.includes(BEGIN) && out.includes(END));
  assert.ok(out.includes('node_modules/.bin/wiki refresh-dates'));
});

test('an existing hook keeps its own lines and gains our block once', () => {
  const theirs = '#!/bin/sh\nnpm test\n';
  const once = mergeHook(theirs, hookBlock());
  assert.ok(once.startsWith(theirs.trimEnd()));
  assert.equal(once.split(BEGIN).length, 2);
  const twice = mergeHook(once, hookBlock());
  assert.equal(twice, once, 'idempotent');
});

test('a changed block replaces the old one in place', () => {
  const old = mergeHook('#!/bin/sh\necho first\n', `${BEGIN}\nold body\n${END}`);
  const next = mergeHook(old, hookBlock());
  assert.ok(!next.includes('old body'));
  assert.ok(next.includes('echo first'));
  assert.equal(next.split(BEGIN).length, 2);
});

test('a wiki that lives in a subdirectory of its repo cds there first', () => {
  assert.ok(hookBlock('wiki/').includes('cd "wiki" || exit 0'));
  assert.ok(hookBlock('').includes('\n:\n'), 'the repo-root case is a no-op line');
});

test('installHooks writes an executable pre-commit into the repo hooks dir, and from a worktree into the shared one', () => {
  const root = mkdtempSync(join(tmpdir(), 'hooks-'));
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
  const logs = [];
  assert.equal(installHooks({ root, log: (m) => logs.push(m) }), 0);
  const file = join(root, '.git', 'hooks', 'pre-commit');
  assert.ok(readFileSync(file, 'utf8').includes(BEGIN));
  assert.ok(statSync(file).mode & 0o111, 'executable');
  assert.equal(installHooks({ root, log: (m) => logs.push(m) }), 0);
  assert.match(logs.at(-1), /already current/);

  // A worktree resolves to the same hooks directory.
  writeFileSync(join(root, 'a.txt'), 'a\n');
  execFileSync('git', ['add', 'a.txt'], { cwd: root });
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'a'], { cwd: root });
  const wt = join(root, '.claude', 'worktrees', 'x');
  mkdirSync(join(root, '.claude', 'worktrees'), { recursive: true });
  execFileSync('git', ['worktree', 'add', '-q', '-b', 'x', wt], { cwd: root });
  const wtLogs = [];
  assert.equal(installHooks({ root: wt, log: (m) => wtLogs.push(m) }), 0);
  assert.match(wtLogs.at(-1), /already current/, 'the worktree found the hook the main checkout installed');
});

test('ensurePrepare adds the hook install to prepare once, chaining an existing script', () => {
  const fresh = {};
  assert.equal(ensurePrepare(fresh), true);
  assert.equal(fresh.scripts.prepare, PREPARE);
  assert.equal(ensurePrepare(fresh), false, 'idempotent');
  const theirs = { scripts: { prepare: 'husky' } };
  assert.equal(ensurePrepare(theirs), true);
  assert.equal(theirs.scripts.prepare, `husky && ${PREPARE}`);
  assert.equal(ensurePrepare(theirs), false);
});

test('outside git it says so and exits 0, so an install never fails on it', () => {
  const root = mkdtempSync(join(tmpdir(), 'nogit-'));
  const logs = [];
  assert.equal(installHooks({ root, log: (m) => logs.push(m) }), 0);
  assert.match(logs[0], /not a git checkout/);
});

// The merge half: two branches that each regenerated the snapshot merge without a conflict.
import { spawnSync } from 'node:child_process';
import { installMergeDriver } from './install-hooks.mjs';

function snapRepo() {
  const r = mkdtempSync(join(tmpdir(), 'snapmerge-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: r, encoding: 'utf8' });
  g('init', '-q', '-b', 'main');
  mkdirSync(join(r, 'src/data'), { recursive: true });
  writeFileSync(join(r, 'src/data/changelog-events.json'), '{"e":[1]}\n'); writeFileSync(join(r, 'page.md'), 'a\n');
  g('add', '.'); g('commit', '-qm', 'base');
  g('checkout', '-qb', 'side'); writeFileSync(join(r, 'src/data/changelog-events.json'), '{"e":[1,2]}\n'); g('commit', '-qam', 's');
  g('checkout', '-q', 'main'); writeFileSync(join(r, 'src/data/changelog-events.json'), '{"e":[1,3]}\n'); g('commit', '-qam', 'm');
  return { r, g };
}
const merge = (r) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'merge', '-q', '--no-edit', 'side'], { cwd: r, encoding: 'utf8' });

test('without the driver two regenerated snapshots conflict', () => {
  assert.notEqual(merge(snapRepo().r).status, 0);
});

test('with the driver they merge, ours kept, and no tracked file changes', () => {
  const { r, g } = snapRepo();
  assert.ok(installMergeDriver(r));
  assert.equal(g('status', '--porcelain'), '', 'installing must not dirty the wiki');
  assert.equal(merge(r).status, 0);
  assert.equal(readFileSync(join(r, 'src/data/changelog-events.json'), 'utf8'), '{"e":[1,3]}\n');
  installMergeDriver(r);
  assert.equal(readFileSync(join(r, '.git/info/attributes'), 'utf8').split('changelog-snapshot').length, 2, 'idempotent');
});

test('a real page conflict still stops the merge', () => {
  const { r, g } = snapRepo();
  installMergeDriver(r);
  g('checkout', '-q', 'side'); writeFileSync(join(r, 'page.md'), 's\n'); g('commit', '-qam', 'p');
  g('checkout', '-q', 'main'); writeFileSync(join(r, 'page.md'), 'm\n'); g('commit', '-qam', 'p');
  assert.notEqual(merge(r).status, 0);
});

// The settle half (supersuit-wiki#14): a pathspec commit, the house rule, leaves the tree clean.
// The pre-commit hook here is the real installed one; `wiki` is a stand-in that does what
// refresh-dates does under a hook: rewrite the snapshot and `git add` it.
import { chmodSync } from 'node:fs';
import { SETTLE_BEGIN, settleBlock } from './install-hooks.mjs';

function hookedWiki() {
  const r = mkdtempSync(join(tmpdir(), 'settle-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: r, encoding: 'utf8' });
  g('init', '-q', '-b', 'main');
  mkdirSync(join(r, 'src/data'), { recursive: true });
  mkdirSync(join(r, 'docs'));
  writeFileSync(join(r, 'src/data/changelog-events.json'), '{"n":0}\n');
  writeFileSync(join(r, 'docs/a.md'), 'a\n'); writeFileSync(join(r, 'docs/b.md'), 'b\n');
  g('add', '.'); g('commit', '-qm', 'base');
  mkdirSync(join(r, 'node_modules/.bin'), { recursive: true });
  const shim = join(r, 'node_modules/.bin/wiki');
  writeFileSync(shim, '#!/bin/sh\n[ "$1" = refresh-dates ] || exit 0\nn=$(git rev-list --count HEAD)\necho "{\\"n\\":$n}" > src/data/changelog-events.json\ngit add -- src/data/changelog-events.json\n');
  chmodSync(shim, 0o755);
  writeFileSync(join(r, '.git/info/exclude'), 'node_modules\n');
  assert.equal(installHooks({ root: r, log: () => {} }), 0);
  return { r, g };
}

test('a `git commit -- <files>` carries the refreshed snapshot and leaves no staged-and-modified snapshot behind', () => {
  const { r, g } = hookedWiki();
  writeFileSync(join(r, 'docs/a.md'), 'a2\n');
  writeFileSync(join(r, 'docs/b.md'), 'b2\n'); g('add', 'docs/b.md'); // someone else's staged work
  g('commit', '-q', '-m', 'a only', '--', 'docs/a.md');
  assert.deepEqual(g('show', '--name-only', '--format=', 'HEAD').trim().split('\n').sort(), ['docs/a.md', 'src/data/changelog-events.json'],
    'the commit should hold the named file and the refreshed snapshot, nothing else');
  assert.equal(g('show', 'HEAD:src/data/changelog-events.json'), '{"n":1}\n');
  assert.equal(g('status', '--porcelain'), 'M  docs/b.md\n', 'the snapshot is left dirty, or the other staged file was disturbed');
});

test('the settle never touches a snapshot whose working copy differs from HEAD', () => {
  const { r, g } = hookedWiki();
  writeFileSync(join(r, 'src/data/changelog-events.json'), '{"n":"staged"}\n'); g('add', 'src/data/changelog-events.json');
  writeFileSync(join(r, 'src/data/changelog-events.json'), '{"n":"edited"}\n');
  execFileSync('sh', [join(r, '.git/hooks/post-commit')], { cwd: r });
  assert.equal(g('status', '--porcelain'), 'MM src/data/changelog-events.json\n');
  assert.equal(g('show', ':src/data/changelog-events.json'), '{"n":"staged"}\n');
});

test('installHooks writes the settle into post-commit, once, beside an existing post-commit', () => {
  const root = mkdtempSync(join(tmpdir(), 'hooks-post-'));
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
  writeFileSync(join(root, '.git/hooks/post-commit'), '#!/bin/sh\necho theirs\n');
  installHooks({ root, log: () => {} });
  installHooks({ root, log: () => {} });
  const body = readFileSync(join(root, '.git/hooks/post-commit'), 'utf8');
  assert.ok(body.startsWith('#!/bin/sh\necho theirs'));
  assert.equal(body.split(SETTLE_BEGIN).length, 2);
  assert.ok(statSync(join(root, '.git/hooks/post-commit')).mode & 0o111, 'executable');
  assert.ok(settleBlock('wiki/').includes('f="wiki/src/data/changelog-events.json"'), 'a wiki in a subdirectory names its own snapshot');
});

test('a commit from a linked worktree stages the snapshot inside the wiki\'s own subfolder', () => {
  const r = mkdtempSync(join(tmpdir(), 'hooks-wt-'));
  const run = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8' });
  const shim = (root) => {
    mkdirSync(join(root, 'wiki/node_modules/.bin'), { recursive: true });
    writeFileSync(join(root, 'wiki/node_modules/.bin/wiki'), '#!/bin/sh\necho \'{"n":1}\' > src/data/changelog-events.json\ngit add -- src/data/changelog-events.json\n');
    chmodSync(join(root, 'wiki/node_modules/.bin/wiki'), 0o755);
  };
  run(r, 'init', '-q', '-b', 'main');
  mkdirSync(join(r, 'wiki/src/data'), { recursive: true });
  writeFileSync(join(r, 'wiki/src/data/changelog-events.json'), '{"n":0}\n');
  writeFileSync(join(r, 'wiki/a.md'), 'a\n'); writeFileSync(join(r, '.gitignore'), 'node_modules\n');
  run(r, 'add', '.'); run(r, 'commit', '-qm', 'base');
  assert.equal(installHooks({ root: join(r, 'wiki'), log: () => {} }), 0);
  const wt = join(r, 'node_modules-wt');
  run(r, 'worktree', 'add', '-q', '-b', 'side', wt); shim(wt); shim(r);
  for (const root of [wt, r]) {
    writeFileSync(join(root, 'wiki/a.md'), `changed in ${root}\n`);
    writeFileSync(join(root, 'wiki/src/data/changelog-events.json'), '{"n":0}\n');
    run(root, 'commit', '-qm', 'page', '--', 'wiki/a.md');
    assert.deepEqual(run(root, 'show', '--name-only', '--format=', 'HEAD').trim().split('\n').sort(), ['wiki/a.md', 'wiki/src/data/changelog-events.json'], root);
  }
});
