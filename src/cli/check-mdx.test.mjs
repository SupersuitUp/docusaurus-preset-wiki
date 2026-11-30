// The MDX syntax station (docusaurus-preset-wiki#2). `Done in <4 months.` passed every `wiki check`
// station and then failed `docusaurus build` with "Unexpected character `4` before name", three
// production deploys in a row on one wiki. The station parses each doc the way Docusaurus does,
// so every MDX syntax error surfaces before the build, not only this one. The NEGATIVES matter as
// much: the family's own idioms (HTML comments, {#heading-ids}, titled admonitions, code that
// demonstrates the broken form) must pass, or the station gets switched off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadParser, mdxErrors, scanTree } from './check-mdx.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const parser = await loadParser([join(HERE, '..', '..', 'package.json')]);

test('the compiler Docusaurus uses is found', () => {
  assert.ok(parser, 'loadParser resolved @mdx-js/mdx through @docusaurus/mdx-loader');
});

test('a < before a digit in prose is refused, with its line', async () => {
  const errs = await mdxErrors('---\ntitle: X\n---\n\n# X\n\nDone in <4 months.\n', parser);
  assert.equal(errs.length, 1);
  assert.equal(errs[0].line, 7);
  assert.match(errs[0].message, /Unexpected character/);
});

test('other MDX syntax errors are refused too: an unclosed tag, a stray brace', async () => {
  assert.equal((await mdxErrors('# X\n\n<div>never closed\n', parser)).length, 1);
  assert.equal((await mdxErrors('# X\n\nan {unclosed expression\n', parser)).length, 1);
});

test('the family idioms pass', async () => {
  const ok = [
    '---\ntitle: "A <b> in front matter is fine"\n---\n\n# X\n',
    '# X\n\n<!-- an HTML comment -->\n\ntext\n',
    '## A heading {#custom-id}\n\ntext\n',
    ':::note[About the sources]\n\nbody\n\n:::\n',
    '# X\n\n```\nDone in <4 months.\n```\n',
    '# X\n\nWrite `<4` in code.\n',
    '# X\n\nDone in &lt;4 months.\n',
    '# X\n\n<div className="x">ok</div>\n\n{/* an MDX comment */}\n',
    '| a | b |\n|---|---|\n| 1 | 2 |\n',
  ];
  for (const src of ok) assert.deepEqual(await mdxErrors(src, parser), [], src);
});

test('scans docs, blog and src/pages, names file and line', async () => {
  const root = mkdtempSync(join(tmpdir(), 'check-mdx-'));
  mkdirSync(join(root, 'docs', 'concepts'), { recursive: true });
  writeFileSync(join(root, 'docs', 'concepts', 'a.md'), '# A\n\nfine\n\nDone in <4 months.\n');
  writeFileSync(join(root, 'docs', 'b.mdx'), '# B\n\nfine\n');
  const hits = await scanTree(root, parser);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].file, 'docs/concepts/a.md');
  assert.equal(hits[0].line, 5);
});
