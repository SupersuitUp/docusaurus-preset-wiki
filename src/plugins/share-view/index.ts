import path from 'path';
import fs from 'fs/promises';
import { glob } from 'glob';
import type { LoadContext, Plugin } from '@docusaurus/types';
import { focusPage, unfurlCard } from './focus';

// ---------------------------------------------------------------------------
// Emits a CHROME-LESS mirror of every built page at /share-view/<route>/ for
// single-page sharing out of a gated wiki. The edge middleware rewrites a
// genuine /s/<sig>/<route> request here (src/share/handleShare.ts), so a share
// recipient reads ONE page as a dedicated, scriptless document: no navbar, no
// sidebar, no table of contents, no links into the rest of the wiki.
//
// The mirror is derived from the real built HTML at postBuild, so it cannot
// drift from the page. The transforms live in focus.ts and are tested on
// their own. On a wiki with no gate the mirror is emitted and never served:
// handleShare redirects every share address to the canonical page.
// ---------------------------------------------------------------------------

const SHARE_VIEW_DIR = 'share-view';

async function siteTitle(siteDir: string, fallback: string): Promise<string> {
  try {
    const raw = await fs.readFile(path.join(siteDir, 'wiki.config.json'), 'utf8');
    const title = JSON.parse(raw).title;
    if (typeof title === 'string' && title.trim()) return title.trim();
  } catch {
    // No wiki.config.json: the Docusaurus title is the next best name.
  }
  return fallback;
}

// The head-only card a gated wiki answers a claimed unfurl bot with (focus.ts unfurlCard,
// docusaurus-preset-wiki#1). Must match UNFURL_CARD_PREFIX in src/share/signedRoute.ts.
const UNFURL_CARD_DIR = 'unfurl-card';

async function buildShareViews(outDir: string, title: string): Promise<{ views: number; cards: number }> {
  const pages = await glob('**/index.html', {
    cwd: outDir,
    nodir: true,
    ignore: [`${SHARE_VIEW_DIR}/**`, `${UNFURL_CARD_DIR}/**`, '404.html', 'search/**', 'login/**'],
  });
  let views = 0;
  let cards = 0;
  for (const rel of pages) {
    const html = await fs.readFile(path.join(outDir, rel), 'utf8');
    const out = focusPage(html, title);
    if (out !== null) {
      const dest = path.join(outDir, SHARE_VIEW_DIR, rel);
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, out);
      views += 1;
    }
    const card = unfurlCard(html);
    if (card !== null) {
      const dest = path.join(outDir, UNFURL_CARD_DIR, rel);
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, card);
      cards += 1;
    }
  }
  return { views, cards };
}

export default function shareViewPlugin(context: LoadContext, options: { title?: string } = {}): Plugin<void> {
  return {
    name: 'share-view-plugin',
    async postBuild({ outDir }) {
      const title = options.title ?? (await siteTitle(context.siteDir, context.siteConfig.title));
      const { views, cards } = await buildShareViews(outDir, title);
      console.log(`[share-view] emitted ${views} chrome-less share pages under /${SHARE_VIEW_DIR}/ and ${cards} unfurl cards under /${UNFURL_CARD_DIR}/`);
    },
  };
}
