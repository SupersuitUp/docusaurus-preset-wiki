#!/usr/bin/env node
// Fail the build on an MDX syntax error before `docusaurus build` does (docusaurus-preset-wiki#2).
//
// `Done in <4 months.` is ordinary prose, and MDX reads `<` as the start of a JSX tag: the build
// fails with "Unexpected character `4` (U+0034) before name". No other station parses MDX, so
// the page passed `wiki check` and the prebuild and then failed three production deploys on one
// wiki over two days. Rather than one regex per symptom, this station PARSES every doc with the
// same compiler and the same syntax extensions Docusaurus uses (front matter, directives, GFM,
// HTML comments) after the same preprocessing ({#heading-ids}, titled admonitions), so any MDX
// syntax error surfaces here with its file and line. It only parses: links, images and
// components are left to the build.
//
// The compiler is found through @docusaurus/mdx-loader, never declared here: the wiki's own
// Docusaurus is the one that will build it, so its compiler is the one whose verdict counts.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, sep } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { isDirectRun } from './is-direct-run.mjs';

/** The parser Docusaurus would use, resolved from the first base that has one, or null. */
export async function loadParser(bases) {
  for (const base of bases) {
    let loaderReq = null;
    try {
      const req = createRequire(base);
      let loaderMain;
      try { loaderMain = req.resolve('@docusaurus/mdx-loader'); } catch {
        loaderMain = createRequire(req.resolve('@docusaurus/core')).resolve('@docusaurus/mdx-loader');
      }
      loaderReq = createRequire(loaderMain);
    } catch { continue; }
    try {
      const load = async (name) => import(pathToFileURL(loaderReq.resolve(name)).href);
      const { createProcessor } = await load('@mdx-js/mdx');
      const plugins = await Promise.all(
        ['remark-frontmatter', 'remark-directive', 'remark-gfm', '@slorber/remark-comment'].map(async (n) => (await load(n)).default),
      );
      const utils = loaderReq('@docusaurus/utils');
      const processor = createProcessor({ format: 'mdx', remarkPlugins: plugins });
      const keywords = ['note', 'tip', 'info', 'warning', 'danger', 'caution', 'success', 'secondary'];
      const preprocess = (text) => {
        let out = utils.unwrapMdxCodeBlocks(text);
        out = utils.escapeMarkdownHeadingIds(out);
        if (utils.admonitionTitleToDirectiveLabel) out = utils.admonitionTitleToDirectiveLabel(out, keywords);
        return out;
      };
      return { processor, preprocess };
    } catch { continue; }
  }
  return null;
}

/** Every MDX syntax error in one document, as { line, column, message }. */
export async function mdxErrors(text, parser) {
  try {
    parser.processor.parse(parser.preprocess(text));
    return [];
  } catch (err) {
    const point = err?.place?.start ?? err?.place ?? {};
    const reason = String(err?.reason ?? err?.message ?? err).split('\n')[0];
    return [{ line: point.line ?? err?.line ?? 0, column: point.column ?? err?.column ?? 0, message: reason }];
  }
}

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir)) {
    if (e === 'node_modules' || e.startsWith('.')) continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.mdx?$/.test(e)) acc.push(p);
  }
  return acc;
}

/** Every syntax error under docs/, blog/ and src/pages/ of a wiki root. */
export async function scanTree(root, parser) {
  const hits = [];
  for (const f of ['docs', 'blog', join('src', 'pages')].flatMap((d) => walk(join(root, d)))) {
    for (const e of await mdxErrors(readFileSync(f, 'utf8'), parser)) {
      hits.push({ file: relative(root, f).split(sep).join('/'), ...e });
    }
  }
  return hits;
}

if (isDirectRun(import.meta.url)) {
  const root = process.cwd();
  const parser = await loadParser([join(root, 'package.json'), fileURLToPath(import.meta.url)]);
  if (!parser) {
    console.error('[wiki check] mdx: could not find the MDX compiler through @docusaurus/mdx-loader; skipped (the build will still parse every page).');
    process.exit(0);
  }
  const hits = await scanTree(root, parser);
  if (hits.length) {
    console.error('\n  MDX syntax errors that will fail `docusaurus build`:\n');
    for (const h of hits) {
      console.error(`    ${h.file}:${h.line}${h.column ? `:${h.column}` : ''}`);
      console.error(`      ${h.message}`);
    }
    console.error(
      `\n  ${hits.length} file(s). In prose, write a literal < as &lt; and a literal { as \\{ (or put it in \`code\`).\n`,
    );
    process.exit(1);
  }
}
