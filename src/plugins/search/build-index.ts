import path from 'path';
import fs from 'fs/promises';
import { glob } from 'glob';
import matter from 'gray-matter';
import { remark } from 'remark';
import strip from 'strip-markdown';
import { withBaseRoute } from '../../route-base';

export type SearchEntry = {
  id: number;
  title: string;
  path: string;
  section: string;
  headings: string[];
  content: string;
};

// The WHOLE stripped body goes in `content`, uncapped. The browser builds its MiniSearch engine
// from this file (SearchModal -> engine.ts buildEngine), so a word left out of the file cannot be
// found at all: a 2000-character cap here hid every term past it, and "Safety" found nothing on
// the page about safety (docusaurus-preset-wiki#3). The snippet is cut to a window around the
// match at query time (buildSnippet), so the full text never reaches the screen.

export async function buildSearchIndex(
  docsDir: string,
  docsBase = '',
): Promise<SearchEntry[]> {
  const files = await glob('**/*.{md,mdx}', { cwd: docsDir, posix: true });
  files.sort();

  const entries: SearchEntry[] = [];
  let id = 0;
  for (const relPath of files) {
    const fullPath = path.join(docsDir, relPath);
    const raw = await fs.readFile(fullPath, 'utf8');
    const parsed = matter(raw);
    const frontmatter = parsed.data as Record<string, unknown>;
    const body = parsed.content;

    if (frontmatter.draft === true || frontmatter.unlisted === true) continue;

    const title = String(
      frontmatter.title || extractFirstH1(body) || deriveTitleFromPath(relPath),
    );
    const headings = extractHeadings(body);
    const section = sectionFromPath(relPath);
    const docPath = withBaseRoute(computePath(relPath, frontmatter), docsBase);
    const content = await stripToText(body);

    entries.push({
      id: id++,
      title,
      path: docPath,
      section,
      headings,
      content,
    });
  }

  return entries;
}

function extractFirstH1(body: string): string | undefined {
  const match = body.match(/^#\s+(.+?)\s*$/m);
  return match?.[1]?.trim();
}

function extractHeadings(body: string): string[] {
  const out: string[] = [];
  const re = /^(##+)\s+(.+?)\s*$/gm;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body)) !== null) {
    const level = match[1].length;
    if (level !== 2 && level !== 3) continue;
    out.push(match[2].replace(/[`*_]/g, '').trim());
  }
  return out;
}

function deriveTitleFromPath(relPath: string): string {
  const base = path.basename(relPath, path.extname(relPath));
  return base
    .split(/[-_]/)
    .map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : ''))
    .filter(Boolean)
    .join(' ');
}

function sectionFromPath(relPath: string): string {
  const norm = relPath.replace(/\\/g, '/');
  if (!norm.includes('/')) return '';
  return norm.split('/')[0];
}

// DOCS-RELATIVE, always. The caller applies the docs routeBasePath, because a slug in
// frontmatter is itself resolved by Docusaurus relative to that base, so this function and the
// frontmatter agree with each other and neither knows where the docs are mounted. Returning an
// already-prefixed path here would double-prefix a slug. See src/route-base.ts.
function computePath(
  relPath: string,
  frontmatter: Record<string, unknown>,
): string {
  const slug = typeof frontmatter.slug === 'string' ? frontmatter.slug : '';
  if (slug) {
    return slug.startsWith('/') ? slug : '/' + slug;
  }
  const norm = relPath.replace(/\\/g, '/');
  const noExt = norm.replace(/\.(mdx?|md)$/, '');
  if (noExt.endsWith('/index')) {
    const dir = noExt.replace(/\/index$/, '');
    return dir ? '/' + dir : '/';
  }
  return '/' + noExt;
}

async function stripToText(markdown: string): Promise<string> {
  // Drop fenced code blocks and JSX-like component tags before strip-markdown,
  // which leaves component names and code untouched.
  const cleaned = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<\/?[A-Z][^>]*>/g, ' ')
    .replace(/<\/?[a-z]+[^>]*\/>/g, ' ');

  const file = await remark().use(strip).process(cleaned);
  return String(file).replace(/\s+/g, ' ').trim();
}
