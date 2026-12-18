# Changelog

`@supersuit/docusaurus-preset-wiki`. One entry per version, newest first. Before the package
existed, the same framework shipped as copied files from `SupersuitUp/wiki-template`, and that
repo's `UPGRADE-LEDGER.md` recorded each version with a detector and a remedy; those entries are
carried in below under "Before the package" so the history reads in one place.

## Unreleased

**A commit from a linked worktree keeps the page-dates snapshot inside the wiki's own subfolder (#16).** In a worktree git runs the pre-commit hook with `GIT_DIR` set and no `GIT_WORK_TREE`, so after the hook stepped into `wiki/`, `git add` staged the snapshot at the repo root. The hook now names the top of the tree first. DETECTOR: a stray `src/data/changelog-events.json` at the root of a repo whose wiki is in a subfolder. REMEDY: take this release; the install rewrites the hook. Tests: `src/cli/install-hooks.test.mjs`, seen red on 1.27.0.

**A gated wiki no longer serves a page to anyone who claims to be a link-preview bot (#1).** The middleware let any request whose User-Agent matched the unfurl list (Slackbot, Twitterbot, facebookexternalhit ...) skip the gate, so `curl -A 'Slackbot-LinkExpanding 1.0'` read every gated page in full. A User-Agent is a claim. On a gated wiki, an unauthorized request from an unfurl User-Agent is now rewritten to the page's head-only card at `/unfurl-card/<route>/`, which the share-view plugin builds at postBuild from an allow-list of head tags (title, charset, description, `og:*`, `twitter:*`, canonical, icon) with an empty body; a non-page path (`.txt`, `.json`, `.zip`, a data file) meets the door. Link previews keep their title, description and image; open wikis are unchanged. DETECTOR: `curl -A 'Slackbot 1.0' <gated page>` returns article text. REMEDY: take this release and rebuild; nothing to change in an instance. Tests: `src/middleware.test.ts` (a claimed bot gets the card rewrite, never the page; non-page paths get the 401; an open wiki is unchanged), `src/plugins/share-view/focus.test.ts` (the card keeps share metadata, drops body, scripts, structured data and stylesheets), `src/gate/passwordGate.test.ts`, `src/gate/accountGate.test.ts`, seen red on 1.27.0.

**`wiki check mdx`: an MDX syntax error fails the check, not the deploy (#2).** `Done in <4 months.` is prose to a writer and a JSX tag to MDX, so it passed every station and the prebuild and then failed `docusaurus build` with "Unexpected character `4` (U+0034) before name"; one wiki lost three production deploys over two days to it. The new station parses every doc under `docs/`, `blog/` and `src/pages/` with the compiler and syntax extensions the wiki's own Docusaurus uses (found through `@docusaurus/mdx-loader`: front matter, directives, GFM, HTML comments, after the `{#id}` and admonition-title preprocessing), and names file, line and column for any MDX syntax error, not only this one. It parses only; links, images and components stay the build's job. It runs inside the full `wiki check`, after `admonitions`. DETECTOR: `wiki check mdx`. REMEDY: in prose write `&lt;` for a literal `<` and `\{` for a literal `{`, or put it in code. Tests: `src/cli/check-mdx.test.mjs` (refuses `<4` with its line, an unclosed tag and a stray brace; passes front matter, HTML comments, heading ids, titled admonitions, fenced and inline code, `&lt;`, JSX and MDX comments, tables; scans the tree with file and line), seen red before the station existed.

**Search finds a word anywhere on a page, not only in its first 2000 characters (#3).** `search-index.json` stored each page's stripped text cut at 2000 characters, and the browser builds its search engine from that file, so a term past the cut could not be found: "Safety" found nothing on getfreedom.wiki although the page about it used the word several times. The index now carries the whole stripped body; the result snippet is still a short window around the match. The file grows with the wiki's text (on a gated wiki it stays behind the gate, #7). DETECTOR: search a word that first appears late in a long page. REMEDY: take this release and rebuild. Tests: `src/plugins/search/build-index.test.mjs` (a term first used after character 2000 is found, with a snippet around it), seen red on 1.27.0.

**`wiki hero` no longer publishes the prompt as the image's alt text (#5).** The alt was the `--beats` strings verbatim, and a beat is a prompt: camera physics and negation blocks ("ABSOLUTELY NOT: a denim jacket") were read aloud by screen readers and shipped in the page HTML. The alt is now `--alt <text>` when given, else the strip's title and its panel labels, the words actually in the picture; a beat never reaches it. DETECTOR: `wiki hero <slug> ... --dry-run` and read `alt`. REMEDY: pass `--alt` with a plain description of the picture; rewrite any published alt that carries beat text. Tests: `src/cli/hero.test.mjs` (a beat with a negation block never reaches the alt; `--alt` wins verbatim), seen red on 1.27.0.

**`wiki check table-css`: an instance's copied table rule can no longer cancel the phone table fix (#10).** Several instances carry the old framework rule `.markdown table { display: table; width: 100% ... }` in `src/css/custom.css`; it loads after `wiki.css`, so even on 1.26.0 a wide table widens the whole page on a phone. The new station refuses a top-level rule whose selector list holds `.markdown table` and that sets `display: table`, naming file and line; a rule inside an `@media` block, a cell or header `display`, and `display: block` pass. Like `dates-hook`, a deploy or CI build (`VERCEL` or `CI` set) only warns; the local build fails. DETECTOR: `wiki check table-css`. REMEDY: delete the copied rule (wiki.css already styles markdown tables). Tests: `src/cli/check-table-css.test.mjs`, seen red before the station existed.

**`wiki check provenance` skips gitignored images (#12).** It walked every folder, so two leftovers from an interrupted render in supersuit-wiki's gitignored `video/out/` failed the local prebuild although they can never be committed or deployed. In a git checkout the check now covers only what git would publish (`git ls-files --cached --others --exclude-standard`): tracked images, and untracked ones that are not ignored. A tracked image inside an ignored folder is still checked; outside git, every image is checked as before. DETECTOR: an image under a gitignored path, with no recipe, fails `wiki check provenance`. REMEDY: take this release. Tests: `src/cli/test-image-provenance.mjs` (a gitignored image passes and the same image unignored fails; a tracked image under an ignored folder is still checked), seen red on 1.27.0.

**`wiki check provenance` reads recipes that name the hypercontext recipe standard (#13).** The check ignored `standard` and judged every recipe by its own three shapes, so a recipe under `https://hypercontext.wiki/standards/recipe/v1` or `/v2` was refused in two cases: a derive recipe written as `made_by` / `from` / `tool` / `created` (an engine writes this shape for pictures it cuts out of other pictures) was read as a model recipe with no model, prompt or inputs; and a standard recipe in a mode that runs no model (`import`) was refused for having neither `seed` nor `params`. A recipe that names the standard is now read by its rules: `derive` needs a source, `generate` / `edit` / `image-to-video` need model, prompt and inputs, any other mode needs a generator; under that URL `made_by`, `from` and `tool` are read as `mode`, `derivedFrom` and `generator`. A recipe with no `standard` is judged exactly as before. DETECTOR: a picture whose recipe names the standard fails `wiki check provenance` with "no `model` or `provider`". REMEDY: take this release; a wrapper recipe written to work around it can stay. Tests: `src/cli/test-image-provenance.mjs` (the `made_by` dialect passes and still needs its source; a standard `import` recipe passes; a standard `generate` recipe with no prompt is refused; a copy recipe that wraps its upstream recipe passes), seen red on 1.27.0.

## 1.27.0 (2026-11-27)

**`wiki check dates-hook`: a wiki that never installs the page-dates hook is caught, instead of its dates freezing (#11).** The snapshot behind every page's Created / Updated line and /changelog refreshes only from the pre-commit hook, and only `prepare: wiki install-hooks` installs that hook. `wiki upgrade` and `wiki migrate` add the `prepare`, but a wiki that took new versions straight from npm never got it, and nothing said so. The Continental Works team wiki froze at 2026-11-06 while pages kept deploying through 2026-11-26, and six other wiki repos plus wiki-template had the same gap. The new station reads `package.json` and fails when no `prepare` runs `wiki install-hooks`, naming the one-line fix. On Vercel or CI (`VERCEL` or `CI` set) it warns and passes, because a minor reaches every wiki through its caret range and a failing deploy is worse than stale dates; the local build, where the fix is made, fails. It runs inside the full `wiki check`. DETECTOR: `wiki check dates-hook`. REMEDY: add `"prepare": "wiki install-hooks"` to scripts and run `npx wiki install-hooks` once. Tests: `src/cli/check-dates-hook.test.mjs` (passes with prepare, chained or alone; fails without it, with a prepare that does not install the hook, and with no package.json; warns and passes under VERCEL and CI; listed in `--help`), seen red on 1.26.0; the minimal site in `wiki.test.mjs` and `test/fixture-site` now carry the `prepare` a clean wiki has.

## 1.26.0 (2026-11-10)

**On a phone, a wide table scrolls inside its own box and never widens the page.** `wiki.css` set
`.markdown table { display: table; width: 100% }` at every width, which replaced Infima's
`display: block; overflow: auto`. A table box cannot scroll, so a table whose cells could not
shrink any further pushed the whole page wider than the phone: hypercontext.wiki/soul, with a
four-column table of long text, laid out at 555px inside a 390px viewport, and every paragraph on
the page scrolled sideways with it (Gary, 2026-11-10). Below 996px (the Docusaurus mobile
breakpoint) a markdown table is now `display: block; max-width: 100%; overflow-x: auto`, its cells
keep a `min-width` of 8.5rem and wrap with `overflow-wrap: break-word`, and an edge shadow shows on
whichever side has more table (scroll-attached cover gradients over `--ifm-background-color`, no
script, so raw HTML tables get it too). The header tint is translucent on narrow screens so it does
not paint over the shadow. Desktop is unchanged. DETECTOR: render any page with a wide table at
390x844 with device emulation; `document.documentElement.scrollWidth` above 390 is the defect.
REMEDY: take this release; nothing to change in an instance unless its own custom.css sets
`display: table` on `.markdown table`. Tests: `src/theme/wiki.css.test.mjs` (the narrow rule is
`display: block`, scrolls on x, caps at 100%; two covers and two edge shadows; cells have a
min-width and break long tokens; the header tint is not the opaque one), seen red on 1.25.0.

## 1.25.0 (2026-10-28)

**A forward of a forward of a shut superlink no longer opens (#9).** Rule 7 of the superlink
standard (https://hypercontext.wiki/standards/superlink/v1) is that a forward never outlives its
parent, but the edge checked only a link and its immediate parent against `superlinks.shut`, so for
A -> B -> C, shutting A shut B while C still opened. The token signs only the immediate parent, so
the rest of the chain now comes from a committed lineage, `superlinks.parents` in `wiki.config.json`
(forwarded rid -> the rid it was forwarded from), read by `createMiddlewareFromConfig` and passed as
`parents` to `handleShare`/`verifySuperlink`. The edge walks from the SIGNED parent (the lineage can
never reparent a link out of a shut chain), follows at most `MAX_FORWARD_DEPTH` (16) ancestors, and
fails closed past that bound or on a loop. DETECTOR: a wiki whose `superlinks.shut` names a link
that has forwards two or more levels deep. REMEDY: once a release carries this, record each forward
in `superlinks.parents` beside `shut`; a rid with no entry ends its chain the way a root does.
Tests: `src/share/superlink.test.ts` (A -> B -> C with A shut refuses C; an unshut chain opens;
shutting B refuses C but not A; a lying lineage cannot reparent; 16 ancestors open, 17 or a loop
refuse), `src/share/handleShare.test.ts` (410 for C), `src/middleware.test.ts` (the config key
reaches the edge), `src/config-schema.test.ts` (the schema accepts `parents`).

## 1.24.0 (2026-10-28)

**The Share button is a public export, `@supersuit/docusaurus-preset-wiki/share-button`.** Four
theme-classic wikis (hyperagency, appliedai, agenticbusiness, truth-management) render it from
their own `DocMetaRow` and imported it by a file path into node_modules
(`@site/node_modules/@supersuit/docusaurus-preset-wiki/lib/theme/ShareButton`), which skips the
`exports` map and would break silently on any change to the build layout. DETECTOR: `grep -rn
"node_modules/@supersuit/docusaurus-preset-wiki" src/` in a wiki. REMEDY: once a release carries
this, switch that import to the subpath. Tests: `src/theme/ShareButton/share-button-export.test.mjs`
resolves the subpath under the import and require conditions, loads the component, and checks
the declared types file is emitted.

**Test files no longer ship in the package (#8).** `tsc` compiled every `src/**/*.test.mjs` into
`lib/` (the tsconfig excluded only `.test.ts`/`.test.tsx`, and `allowJs` is on), and `files:
["src"]` shipped every source test as well: 63 test files in the 1.23.0 tarball, none of them
imported by any export. DETECTOR: `npm pack --dry-run --json | grep '\.test\.'`. REMEDY: none for
consumers; the tsconfig excludes `*.test.mjs`/`*.test.js`, `copy-assets` skips any `.test.`
file, `files` negates `lib/**/*.test.*` and `src/**/*.test.*`, and `build` now empties `lib/`
first so a stale compiled file cannot ride along. Tests: `test/package-contents.test.mjs`
(`npm run test:packed`) packs the package and refuses any `.test.` path or exports target.

## 1.23.0 (2026-10-28)

**The bulk exports of a gated wiki are behind the account (supersuit-wiki#15, approved by Gary
2026-10-28).** `llms.txt`, `llms-full.txt` and `search-index.json` are the text of every page in one
file, and they were served open: on the Supersuit Wiki every page answered 401 while
`/llms-full.txt` (3 MB) and `/search-index.json` answered 200 to anyone, and every other
account-gated wiki served its `search-index.json` the same way.

- The account gate KEYS them (`DEFAULT_KEYED_PATHS`, overridable as `keyedPaths`), decided before
  `openPaths`, so no wiki's openPaths can reopen them. One request, never a 303: the hourly key as
  `?k=` or `Authorization: Bearer <key>`, a pass, or the grant a signed-in browser holds (the
  search box keeps working). Anything else is a plain-text 401 with `WWW-Authenticate: Bearer`; an
  allowlist answers 403 to a holder not on it. Act mode leaves them open, as its pages are.
- `llms.txt` and `llms-full.txt` left `DEFAULT_OPEN_PATHS`.
- The `skills-are-pages` matcher no longer skips `llms.txt`, `llms-full.txt` or
  `search-index.json`, so the gate sees them. **A wiki on that variant must copy the new literal
  into its middleware.ts** when it takes this release; `wiki check middleware` names it.
- **The family (`default`) matcher now sends `search-index.json` to the gate too
  (docusaurus-preset-wiki#7).** It skipped every `.json`, so the middleware never ran on the
  search index and 17 account-gated wikis served the full text of every page to anyone while their
  pages answered 401. Every other `.json` (manifest, recipes, `old-routes.json`) is still skipped.
  **Every instance must copy the new literal into its middleware.ts.** DETECTOR: `wiki check
  middleware` fails on the old literal, prints the new one, and says why the old one was retired
  (matcher.json now keeps retired literals for exactly that). REMEDY: paste the literal it prints.
  Tests: src/middleware.test.ts (the family matcher reaches `/search-index.json`, `/llms.txt`,
  `/llms-full.txt` and still skips other `.json`) and src/cli/wiki.test.mjs (the check refuses the
  pre-#7 literal and names both the new literal and `search-index.json`); seen red before the fix.

## 1.22.0 (2026-10-27)

**Act mode: a Freedom-account wiki can be public to READ and ask for sign-in only to ACT.** The
account gate had one shape, a door over every page, so a wiki that should be readable by anyone
(the AI wikis Continental Works owns) could either lock out every reader or drop the gate and lose
the signed-in maker on every share. Gary approved act mode on 2026-10-27, following the superlink
standard (https://hypercontext.wiki/standards/superlink/v1: reading never needs sign-in; acting does).

- `createFreedomAccountGate({ mode: 'act' })`, or `"gate": { "type": "freedom-account", "mode": "act" }`
  in `wiki.config.json`. The default stays `read`, unchanged.
- In act mode every page is served with no door. A pass or key is still redeemed, a grant still
  names its reader, and the verdict marks a reader who may read but not act (`cannotAct`).
- `/s/mint` (one-page shares and superlinks) with no grant goes to the same sign-in URL, returning to
  the page with `?act=share`: a navigation gets a 303, the Share button's fetch gets
  `401 {error: "sign_in_to_act", signIn}` and sends the reader there. Back on the page, the button
  finishes the mint and shows the link. A signed-in reader off `allowEnv` reads but gets 403 on mint.
- A superlink minted in act mode reports the signed-in reader as its maker in the `mint` event.
- A share address opened by someone with no grant serves the one-article view, so the read counts
  against the link.
- `gate.mode` is in `wiki.config.schema.json`; an unknown mode, or a mode on a non-account gate, is
  an error at build.
- DETECTOR: `"mode": "act"` in a wiki's gate block is flagged by the editor, or a page on that wiki
  still answers 401 with the door.
- REMEDY: bump the package, set `"gate": { "type": "freedom-account", "mode": "act" }`.
- Tests: src/gate/accountGate.test.ts (act mode a, b, c, allowlist, share address; read mode d),
  src/gate/fromConfig.test.ts (the config key and its refusals), src/config-schema.test.ts (every
  gate key is in the schema), src/share/mintAndCopy.test.ts (the sign-in hand-back, `actReturn`).

## 1.21.1 (2026-10-26)

**`superlinks` is a key the config schema knows, and a wiki with its own middleware can use superlinks.**
1.21.0 documented `superlinks.shut` in `wiki.config.json` while `wiki.config.schema.json`
(`additionalProperties: false`) refused it, so an editor flagged a correct config. And a wiki not yet
on `createMiddleware` (one with its own gate) had no way to reach the superlink functions.

- `wiki.config.schema.json` gains `superlinks: { shut: [12-character ids] }`.
- `./middleware` exports `mintSuperlink`, `verifySuperlink`, `parseSuperlink` and `sendEvent`.
- DETECTOR: an editor flags `superlinks` in `wiki.config.json`; or `import { verifySuperlink } from
  '@supersuit/docusaurus-preset-wiki/middleware'` is undefined.
- REMEDY: bump the package.
- Tests: src/config-schema.test.ts (every WikiConfig key is a schema property, which would have caught
  1.21.0), src/share/superlink.test.ts (the exports).

## 1.21.0 (2026-10-26)

**Superlinks: a wiki article sent to one person as a link that knows which link it is.** The
one-page share named the page and nobody, so every share read was anonymous and a link could only
be shut by rotating the secret, which shut them all. Superlinks step 4 (Gary's design, approved
2026-10-26).

- `/s/mint?path=<route>&to=<name>[&forward=off|signed-in|open][&group=1]` mints a superlink for an
  authorized reader on a gated wiki; refused 403 on an open wiki, 400 for a bad name or setting.
- `/s/<rid>.<parent>.<f><exp>.<sig>/<route>` serves the one-article view (a member is redirected to
  the page); the read event carries `link: { rid, parent? }` and `reader: "link:<rid>"`.
- A `mint` read event carries `link: { rid, label }` to the sink: the only place the name goes.
- `superlinks.shut` in `wiki.config.json` (or `shut` on `createMiddleware`): a listed id, and every
  link forwarded from it, answers 410. Expired links answer 410 too.
- `wiki share <route> --to NAME [--group] [--forward ...]`; never falls back to the whole-wiki link.
- DETECTOR: `wiki share /x --to Someone` prints "unknown argument" or a `?key=` link, or a share read
  event has no `link`.
- REMEDY: bump the package; add `superlinks: { shut: [] }` to `wiki.config.json` when a link must be shut.
- Tests: src/share/superlink.test.ts, src/share/handleShare.test.ts (superlink serving, 410, named
  mints), src/analytics/reads.test.ts (a read names the link; a mint names the person once),
  src/cli/unlock-link.test.mjs (`--to`).

## 1.20.1 (2026-10-23)

**A machine without Pillow no longer stops the image tools.** `wiki hero` publish, `wiki icons` and `wiki optimize-images` used to refuse when python3 could not import Pillow (macOS's never can) and print a uv recipe for a person to retype. They now run through `uv run --with pillow python3` when uv is on PATH, and only refuse when neither works. One helper, `src/cli/pillow-python.mjs`, decides for every caller. Earned when two wiki publishes in one evening hit a missing Pillow.

## 1.20.0 (2026-10-23)

**Only the accounts a wiki names can make one-page share links.** On a Freedom-account wiki, anyone admitted could press the Share button and mint a `/s/<sig>/<route>` link that opens that page to anyone at all, so reading a page carried the right to hand it to a stranger. A new `gate.shareAdminsEnv` names an environment variable of account ids (for example `WIKI_SHARE_ADMINS`); when it is set, `/s/mint` answers 403 `not_share_admin` to every other reader, an hourly `?k=` key names no admin, and a missing or empty variable lets nobody mint (fails closed, like `allowEnv`). The Share button tells a non-admin "only wiki admins can share pages" instead of copying a link. Links already minted keep opening: this limits who makes links, never who follows them. Absent, nothing changes. Gary, 2026-10-23: only admins should create share links.

- **DETECTOR:** a gated wiki whose `wiki.config.json` gate has no `shareAdminsEnv`, where sharing should belong to admins.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, add `"shareAdminsEnv": "WIKI_SHARE_ADMINS"` to the gate block, and set `WIKI_SHARE_ADMINS` (comma-separated account ids) on the Vercel project before deploying, or nobody can share.
- Tests: handleShare.test.ts (admin mints, non-admin, key reader, no reader and empty list refused; an existing link still opens), fromConfig.test.ts (the env var is read per request; absent keeps every reader), mintAndCopy.test.ts (a 403 `not_share_admin` comes back as `adminOnly`).

## 1.19.1 (2026-10-18)

**`wiki refresh-dates` no longer corrupts the snapshot it stages into a rename commit, and the TL;DR helpers are importable as `@supersuit/docusaurus-preset-wiki/tldr`.** The pre-commit hook runs before the commit exists: the working tree already carries a page's new name while `git log` still files its whole history under the old one. The collector resolved renames only from history, so a staged rename orphaned the page: every historical event kept the old docKey with a blank `routePath` and the old title recovered from history, and the new key lost its Created date. That wrong file was staged into the very commit, and the commit after it rewrote ~2,000 lines back. getfreedom-wiki restored the file from HEAD and committed with `--no-verify` on every commit from 2026-10-16 to 10-18. The collector now reads staged renames (`git diff --cached -M`) as the newest aliases, so the snapshot staged into a commit equals what the next full refresh writes on every event the two share. A staged DELETION was already right by contract and is unchanged: the page's events stay, unlinked (blank `routePath`, which the changelog renders as plain text); its `removed` event arrives with the commit itself.

- **DETECTOR:** a commit that renames a doc page and whose `src/data/changelog-events.json` diff blanks `routePath` on that page's events or brings back its old title.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`; run `wiki refresh-dates` once on a clean tree and commit the snapshot if it moved. A wiki importing `.../lib/tldr/tldr.mjs` by file path switches to `@supersuit/docusaurus-preset-wiki/tldr`.
- Tests: collect.test.ts gains a staged rename (new key, route, title and birthday) and a staged deletion (events kept, never linked); new refresh-dates.test.mjs runs the hook on a rename-and-delete fixture and asserts the staged snapshot matches the next refresh event for event (red on 1.19.0); tldr.test.mjs resolves the `./tldr` export.

## 1.19.0 (2026-10-18)

**TL;DR is a preset convention: `tldr:` frontmatter renders as a block, is gated by `wiki check tldr`, and is spliced into the llms files.** Supersuit Wiki carried this as a local remark plugin, a local script and local CSS, so every other wiki would have had to copy it. It now ships here. A page with `tldr:` frontmatter gets a `wiki-tldr` block above its body (the remark plugin skips a page that already carries one, so a wiki that still has its own plugin running after the preset's does not draw it twice), `wiki check` fails a page whose TL;DR is malformed or missing where `tldr.require` demands it, and `llms.txt` and `llms-full.txt` carry a `TL;DR:` line per page.

- **DETECTOR:** a wiki with a local `src/remark/tldr.mjs`, `scripts/tldr.mjs` or `.wiki-tldr` rules in its `custom.css`.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, delete those files and the local remark wiring in `docusaurus.config.ts` in the SAME commit as the bump, and drop the `scripts/tldr.mjs` steps from `prebuild`.
- Tests: the gate, the renderer (including the double-block guard) and the llms splice each have their own cases.

## 1.18.1 (2026-10-17)

**An empty `gate.door.body` draws no line.** A door can now be one sentence and a button: `"door": { "heading": "This website is gated.", "body": "" }`. Before, an empty body rendered an empty paragraph, and leaving it out brought back the default early-access line. First use: the Supersuit Wiki (Gary, 2026-10-17: "This website is gated. That's it").

- **DETECTOR:** a door configured with `"body": ""` showing a blank gap under its heading.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`.
- 1 new test: an empty body leaves no `<p></p>`, no default line, and the Sign in button.

## 1.18.0 (2026-10-17)

**The sign-in door can wear the Maison: `gate.door.theme: "maison"`.** The Supersuit Wiki took the Maison on 2026-10-16 (continental-works-universe `canon/craft/the-maison.json`, the Continental Works brand since 2026-10-15) and its door was still the neutral card, so a reader met a different house at the door than the one behind it (Gary, 2026-10-17: "The supersuit wiki gating screens need to be updated to new branding same with the redirect pages"). The new theme draws the door, the signed-out and expired states, and the not-allowed page the way the kit says a product surface wears the Maison (`maison-kit.json` piece `product-ground-follows-phone`): stone in light mode (marble ground, ink type, walnut Sign in), night in dark mode (night ground, mist type, bronze Sign in), chosen by the reader's phone, with a `theme-color` per scheme. DM Serif Display inscribes the heading and DM Sans at 400 and up reads the rest (`maison-type`). Every colour is one of the seven house tokens or a mix of two, so nothing on the door is saturated (no-go `decorative-colour`). The words are unchanged. The Ascent stays available, and its schema description now says it is archived.

- **DETECTOR:** a wiki whose site wears the Maison (`@continentalworks/ascent/maison/*.css` in its `custom.css`) and whose `wiki.config.json` gate has no `door.theme`, or `"neutral"`.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, set `"door": { "theme": "maison" }` in the gate block, redeploy.
- 1 new test, and the config test gains a case: on the door and the not-allowed page, the seven token hexes, both faces, the dark media query, both `theme-color` metas, walnut then bronze as the pressed colour, no colour that is not a house token, nothing of the Ascent or the neutral card, and no reading weight under 400.

## 1.17.2 (2026-10-12)

**The Ascent door's sixth stripe is mulberry.** On 2026-10-12 Gary changed the sixth stripe of the Continental Works ribbon from tomato `#DB371F` to mulberry `#A12A5E`, its hover and press colour from deep red `#D63219` to deep mulberry `#8A2451`, and the token names with them ("Update color name and update Abu and propagate across all surfaces"; source of truth: continental-works-universe `canon/craft/the-ascent.json`). The sign-in door with `gate.door.theme: "ascent"` types its own copy of that palette because it runs at the edge with no file access, so it still drew the old one: the Sign in button, its hover, the error bar, the last stripe of the thread across the top, and the sixth strand of the climbing ribbon, its turn and its fan. All of them are mulberry now, and the door's own custom properties are `--mulberry` and `--deepmulberry` (the ribbon's order names end `mulberry`). Nothing outside the door's HTML reads those names, so there is no alias. The button keeps its size; cream on mulberry is about 5.7:1, so the size is no longer what makes it readable, and the comment that said so is corrected. The neutral door is untouched.

- **DETECTOR:** a wiki with `gate.door.theme: "ascent"` whose door has a red-orange Sign in button, or `curl -s <wiki>/ | grep -ci 'DB371F'` answering anything but 0.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki` in the wiki and redeploy. A wiki on the neutral door needs nothing.
- No new tests (403 total); the two Ascent door tests now pin `--mulberry: #A12A5E` on the button and the error bar, `--deepmulberry: #8A2451` on hover and press, the six stripes ending `#A12A5E`, the order names ending `mulberry`, and refuse `#DB371F`, `#D63219`, `#C22D55` (raspberry, which the stripe was for an hour), `tomato` and `deepred` on both the door and the not-allowed page.

## 1.17.1 (2026-10-09)

**The house eyes line judges the faces the camera sees, not the people it stands behind.** `wiki hero` read every render back against "every person's eyes are open and clearly visible unless plainly asleep", and the org's cartridge puts the camera behind the operator, so his eyes are never in frame. Three correct appliedai.wiki heroes (superproject, the plan map, the defensible plan) were refused in every round on 2026-10-09 and published only by a person overruling the gate. The line now asks that every face seen from the front, three-quarter front or full profile has its visible eyes open, still calls a closed, blank or hair-hidden eye there a DEFECT, and says a person seen from behind or over the shoulder is never a DEFECT under it.

- **DETECTOR:** a hero refused with an eyes DEFECT whose note says the person is seen from behind or from the side.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki` in the wiki, or rebuild the local checkout (`npm run build`) when rendering through it.
- 1 new test (403 total): the eyes line names the faces it judges, still refuses a closed eye on them, and exempts a person seen from behind. The pixel-level proof is `tests/readback` in `SupersuitUp/wiki-style-packs`: the three refused heroes now come back with no DEFECT, and a strip shot from in front of the laptop is still refused, by that pack's camera line.

## 1.17.0 (2026-10-02)

**A wiki can wear its owner's brand universe: `brand.json` at the site root.** freedom#163. Gary: "Personal wikis default to hyper agentic age" (the AI wikis first). A wiki builds from its own repo and cannot read the universe on its owner's machine, so Freedom emits the colors (`freedom-brand.mjs emit --universe <universe> --surface wiki`, from the roles the universe declares in `identity.surfaces`) into `brand.json`, and `defineWikiConfig` injects them as `html[data-theme=light|dark]` variables: ground, text, accent and seven accent shades, one step more specific than a wiki's own `custom.css`. `theme-color` follows the ground. A wiki not built through `defineWikiConfig` adds `brandHeadTags(siteDir)` from `@supersuit/docusaurus-preset-wiki/brand` to its own `headTags`, so every family wiki reads the file through one implementation.

- **DETECTOR:** a wiki whose owner has a declared brand and whose `<head>` has no `style[data-brand=universe]`.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, then write `brand.json` with the emit command. No `brand.json`, no change, so this release moves nothing by itself.
- 6 new tests (402 total): no file changes nothing, both themes land, no dark set leaves dark alone, a malformed file fails the build by name, shades, `brandHeadTags` is the same tag.

## 1.16.3 (2026-10-01)

**No card on the Ascent door: the ribbon is the frame.** The ribbon climbs the left side and runs across the top, so the white card inside it said the same thing twice (Gary: "The white square in middle feels redundant because of the nice stripe frame"). The words now sit on the paper inside the ribbon.

- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`.
- The rise test refuses a background on the door's main.

## 1.16.2 (2026-10-01)

**The Ascent door's ribbon runs edge to edge.** The thread across the card's top now continues past the card to the screen's right edge, so every strand meets an edge of the screen at both ends (Gary: "Strand should always end to end of page too"). The door also refuses vertical overscroll, so Safari's rubber band cannot pull the card away from a ribbon drawn to the viewport.

- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`.
- The rise test now asserts the thread's right edge reaches the viewport.

## 1.16.1 (2026-10-01)

**The Ascent door loses its teal frame and its ribbon now rises.** Same night as 1.16.0, from Gary on his phone: "let's drop the teal container" and "I don't love the stripes not representing context flowing from bottom to up". The flat stripe band across the card was decoration; it is now the end of one ribbon (`riseHtml()`): six strands fan in at the bottom of the screen (teal and aqua from the side, the rest through the bottom edge, never crossing), close into one ribbon, climb the card's left side and turn through a quarter circle, teal outside, into the thread across the card's top. Static, no script. The not-allowed page carries it too. The neutral door is untouched.

- **DETECTOR:** an Ascent door with a teal border round the window, or a flat stripe band inside the top of the card.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`.
- 1 new test (396 total): no frame, turn radii landing each strand on its thread row, side and bottom entries in ribbon order.

## 1.16.0 (2026-10-01)

**The sign-in door can wear the Continental Works look.** `gate.door.theme: "ascent"` dresses the account gate's door and its not-allowed page in the Ascent (continental-works-universe `canon/craft/the-ascent.json`, the system continentalworks.ai is built on): a fixed teal poster border with a rounded window onto paper, the six-stripe ribbon teal to tomato across the top of the card, Fraunces at full softness for the wiki's name and the heading, and a tomato Sign in pill set large. getfreedom.wiki took the Ascent the same day and its door was still the neutral card.

- **Default unchanged:** no theme, or `"neutral"`, is the plain card it always was. The theme changes the look only, never the words.
- **Refused at build:** a `door.theme` that is not `neutral` or `ascent` throws from `gateFromConfig`, and the schema enumerates the two.
- **ADOPT:** add `"theme": "ascent"` under `gate.door` in `wiki.config.json`, then `pnpm update @supersuit/docusaurus-preset-wiki`.
- 3 new tests (395 total); the two Ascent tests fail with the theme removed.

## 1.15.3 (2026-09-24)

**`wiki check page-graphics --accept` now does what the gate tells you to run.** The first-run message says to freeze the baseline with that command, and the `wiki` dispatcher dropped every flag for this check, so it ran a plain check, wrote no baseline, and exited 0. Found adopting the gate on getfreedom.wiki. `--json` was dropped the same way.

- **Flags reach the check:** `wiki check page-graphics --accept` writes `docs/.page-graphics-baseline.json`, and `--json` prints the report.
- **`--json` is no longer cut off at 64KB through a pipe.** The script called `process.exit()` while stdout was still draining; on a wiki with a long findings list the output stopped mid-string and failed `JSON.parse`. It now sets `process.exitCode` and lets stdout drain.
- The baseline file's comment and the script header name `wiki check page-graphics --accept` instead of a `scripts/` path no consumer has.
- **DETECTOR:** `wiki check page-graphics --accept` on an un-baselined wiki printing the first-run report again instead of `baseline: N route(s)`.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, then run it again.
- 2 new tests (391 total), both red before the fix.

## 1.15.2 (2026-09-24)

**A mermaid chart counts only when it carries an accessible name, the same rule an image embed already met.** 1.15.1 counted any ` ```mermaid ` fence, which made an untitled chart a graphic while an image with an empty alt was not one. A mermaid chart with no `accTitle` or `accDescr` renders an SVG with no accessible name, so for a screen-reader user the page is still bare.

- **Counts:** a mermaid fence with an `accTitle:`, an `accDescr:`, or an `accDescr { ... }` block on a line of its own. The same words inside a node label do not count.
- **Does not count:** an untitled mermaid fence, reported as `mermaid-without-title`, with a fix line saying to add `accTitle:`.
- Measured on getfreedom.wiki: 74 pages carry a titled chart and pass; 92 carry only untitled charts and are owed a title.
- **DETECTOR:** `wiki check page-graphics` listing a page as `mermaid-without-title`.
- **REMEDY:** add an `accTitle:` line (the sentence an alt would carry) to the chart, or `--accept` to grandfather it on a wiki adopting the gate.
- 1 new test (389 total); requiring the title, anchoring it to a line, the block form of `accDescr` and the case-specific fix each fail a test when removed.

## 1.15.1 (2026-09-24)

**The page-graphics gate stops reporting real graphics as missing.** On supersuit.wiki it counted a component only when it was a DEFAULT import from `@site/...` or a relative path, so a page drawn with the package's own house figure (`import { Loop } from '@supersuit/docusaurus-preset-wiki/figures'`), or with an `<svg>` written straight into the MDX, read as "no graphic". Fences were stripped unread, so getfreedom.wiki's mermaid charts did not count either: 115 of its pages carry one and every one was reported bare.

- **Now counts:** a named or aliased import (`{ Loop }`, `{ Loop as Cycle }`) from `@site`, a relative path, or `@supersuit/docusaurus-preset-wiki/figures`, used as an element; an inline `<svg>`, bare or inside a `<figure>` (kind `inline-svg`); a ` ```mermaid ` or `~~~mermaid` fence (kind `mermaid`).
- **Still does not count:** anything inside a code fence, including a mermaid block shown inside a longer fence as an example (fences now close only on a run of the same character at least as long, per CommonMark); anything inside inline code; a figure imported but never rendered; a theme or UI-kit component such as `Tabs` or `Admonition`.
- One page changes the other way: supersuit.wiki's graphic-style reference mentioned `![...](...)` in inline code and was being counted as an embed. It is default-exempt, so nothing fails.
- **DETECTOR:** a page with a house figure, an inline SVG or a mermaid chart listed by `wiki check page-graphics`.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, then `wiki check page-graphics --accept` on an adopted wiki to drop the routes that now pass from its baseline.
- 7 new tests (388 total), each mutation-checked: removing the figures source, named-import parsing, the SVG branch, the mermaid branch, the source filter, fence stripping, nested-fence handling, inline-code stripping or the usage check fails at least one.

## 1.15.0 (2026-09-24)

**The account gate's door can say who the wiki is for.** The Continental Works team wiki, restricted to its two owners by 1.14.0's allowlist, greeted them as members of "an early access program" and told them to use "the Google account you were invited with", because the door's words were hard-coded for the early-access wikis.

- **`createFreedomAccountGate({ door: { heading, body } })`** sets the door's heading and line, escaped as plain text. Absent, the early-access wording stays exactly as before (`DEFAULT_DOOR_HEADING`, `DEFAULT_DOOR_BODY` are exported).
- **`gate.door` in wiki.config.json** does the same for a config-driven wiki; the schema documents it.
- **DETECTOR:** a restricted or non-early-access wiki whose door reads "early access program".
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki` and pass `door` (or set `gate.door`).
- 1 new test (381 total): a wiki's own words replace the default and are escaped, and the default still reads as early access.

## 1.14.0 (2026-09-24)

**The Freedom-account gate can admit a named list of accounts instead of every active one.** The Continental Works team wiki needed a sign-in that admits exactly two people, and the gate could only say yes to anyone with an active Freedom account.

- **`createFreedomAccountGate({ allow })`**: a list of canonical account ids, or a function read per request so the ids can live in an env var. Absent: every active account, exactly as before. Present and empty or unset: nobody, because an allowlist fails CLOSED.
- **A signed-in account not on the list meets a 403** (`notAllowedPage`) that names the account it is signed in as, since the likeliest cause is the wrong Google login, and offers Sign out. Its verdict is unauthorized, so a share link still serves it and the read beacon drops its pings. A grant bought with the bare hourly key names nobody and is never on a list.
- **`gate.allowEnv` in wiki.config.json** names the env var holding the ids (comma or whitespace separated), so a config-driven wiki gets the same thing without an edit to its middleware. The ids stay in the deployment, never in the committed config.
- `grantReader`, `parseAllowList`, `notAllowedPage` and `GRANT_COOKIE` are now exported from `./middleware`, so a wiki's serverless function can ask the same question the edge does.
- **DETECTOR:** none needed; nothing changes for a wiki that does not set `allow` or `allowEnv`.
- **REMEDY:** to restrict a wiki, `pnpm update @supersuit/docusaurus-preset-wiki`, set the env var on the project, and add `"allowEnv": "<NAME>"` to its `gate` block.
- 5 new tests (380 total): listed accounts admitted, a stranger's 403 naming them with Sign out, the key grant refused, anonymous still the door, the function read per request, empty and unset lists failing closed, sign-out reachable while refused, the parser, and `allowEnv` from config both ways. Three of them fail with the list check removed.

## 1.13.0 (2026-09-23)

**`wiki migrate` moved getfreedom-wiki, the largest copy-based wiki, and six things it got wrong on the way are fixed at the source.** One of them would have put a password door in front of a Freedom-account wiki.

- **A mirrored Freedom-account gate was classified `open`** and replaced by the config middleware, reading a `gate` block with no `type`, which is the PASSWORD gate. `middlewareKind` now returns `account` for any file calling `createFreedomAccountGate`; migrate keeps it as `middleware.pre-package.ts`, writes `gate.type: "freedom-account"` plus the literal `signInUrl` and `openPaths` it finds (a regex behind a const included), and exits 3 naming a person.
- **A named matcher variant, `skills-are-pages`** (`src/cli/matcher.json` `variants`, chosen by `matcher` in wiki.config.json). The family matcher skips `/skills/` wholesale; on a wiki whose `/skills/*` routes are gated docs pages that publishes them. `wiki check middleware` now holds a wiki to the literal it NAMES and refuses an unknown name. migrate picks the variant when the old matcher let `/skills/` through, so it fails closed.
- **One owned-paths list** (`src/cli/owned.mjs`) for `wiki check owned-files` and `wiki migrate`. The check had grown four scripts the migration never deleted, so a migrated wiki could refuse its own prebuild.
- **migrate keeps the wiki's own scripts.** It used to drop every `check*`/`test*` key; now only a script that runs a deleted file goes, and the prebuild keeps the wiki's own steps after `wiki check`, named in the output.
- **Every markdown tree, not only `docs/`**: migrate's import rewrite and `wiki optimize-images`' reference rewrite both scan a plain-language mirror or any second docs tree. The optimizer also renames a converted image's entry in `scripts/image-provenance-baseline.json`, or the provenance gate calls the `.webp` unrecorded.
- **`llms.txt` is grouped and briefed** (lifted from getfreedom's generator): the optional `llms_preamble` paragraph, a pointer to `llms-full.txt`, sections in `llms_sections` reading order then A to Z then root pages, section names from their index page, and lines that are only a component or a `<video>` stripped from the full text. A wiki with neither field gets the same pages, now grouped by folder.
- migrate names any `src/theme/DocItem` or `MDXComponents` it deleted, since a customised one should be restored as an override.
- **DETECTOR:** a wiki that mirrored `createFreedomAccountGate` and ran `wiki migrate` before 1.13.0 has `wiki.config.json` `gate` with no `type`.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`. A wiki whose `/skills/*` are gated pages sets `"matcher": "skills-are-pages"` and copies the literal `wiki check middleware` prints. Optional: `llms_preamble`, `llms_sections`.
- 12 new tests (375 total): the account kind and its settings, the variant check both ways, the owned lists agreeing, script keeping, markdown trees, an end-to-end migration of the v1.1.3 template carrying an account gate and a plain mirror, the optimizer across trees and the baseline, and four for the llms generator. The llms and optimizer tests were run against the old code and fail there.

## 1.12.3 (2026-09-23)

**Two branches that each committed a page no longer conflict on the changelog snapshot.** Every branch regenerates `src/data/changelog-events.json` from its own history in the pre-commit hook, so any two of them conflicted on it, and the conflict blocked landing real work behind a generated file (five times in one afternoon in getfreedom-wiki).

- Either side of that conflict is a correct snapshot one commit behind, which the file already promises, and the next commit's hook refreshes it. `wiki install-hooks` (run by `prepare`) now registers a `changelog-snapshot` merge driver that keeps our side, and names the file for it in the clone's own `info/attributes`. **Nothing tracked changes on install**, so a wiki's tree stays clean.
- A real conflict anywhere else still stops the merge.
- **DETECTOR:** `git config merge.changelog-snapshot.driver` prints nothing in a wiki clone.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, then any `pnpm install` (its `prepare` runs `wiki install-hooks`). No wiki content changes.
- 3 new tests: the conflict without the driver, a clean merge keeping ours with no tracked change, and a page conflict still refused.

## 1.12.2 (2026-09-23)

**Eleven CLIs, including five gates, did nothing and exited 0 when invoked through a symlink.** pnpm installs every package as a symlink into `.pnpm/`, so this was every consumer of this package.

- Each CLI guarded its entry point by comparing `import.meta.url` to `process.argv[1]` by hand, in three different spellings. Through a symlink those are the link and the target, so the comparison is false: the file imports cleanly, runs nothing, and **exits 0, which reads as a pass**. Measured on the installed 1.12.1: `check-links`, `check-voice` and `check-page-graphics` each printed nothing at all when run by path out of `node_modules`. One spelling, `` `file://${process.argv[1]}` ``, additionally breaks on any path containing a space.
- **No build was broken by this.** `wiki check`, which is what `prebuild` runs, spawns each gate by a resolved path and was always correct. The failure was for anyone running a gate directly, who got silence and a zero exit and had every reason to read it as clean. That is the "declared gate that never runs" failure this package's own `check-links` header was written about, arriving in the guard rather than in the gate.
- `src/cli/is-direct-run.mjs` is now the single `isDirectRun(import.meta.url)`, resolving both sides through `realpath`. All eleven delegate to it.
- **`is-direct-run.test.mjs` refuses a twelfth copy.** It greps `src/cli` for the three hand-rolled spellings and fails naming the offenders, because a header telling the next author to use the helper changes nothing about what the next author types. Verified to fail when one is reintroduced.
- **DETECTOR:** run any gate by path out of an installed `node_modules` (`node node_modules/@supersuit/docusaurus-preset-wiki/lib/cli/check-voice.mjs .`). Silence and exit 0 is the defect; every gate prints a line even when it finds nothing.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`. No wiki content changes.
- 6 new tests: symlinked and spaced paths, imported-vs-run through spawned fixtures, both symlink regressions in `check-links.test.mjs`, and the anti-duplication assertion. All verified to fail without the fix.

## 1.12.1 (2026-09-23)

**The same defect was in four places, not two.** 1.12.0 fixed the link gate and the changelog plugin. Sweeping for other copies of "derives a doc URL from the `docs/` tree without applying `routeBasePath`" found two more, both shipping 404s on any wiki whose docs are not at the root.

- **Search results.** `buildSearchIndex` built every entry's `path` from the file path or the frontmatter slug with no base, so on a moved wiki **every search hit was a 404**. The plugin now passes the base in.
- **`llms.txt` and `llms-full.txt`.** Every URL in the agent-facing index was built as `$BASE_URL/$url_path` straight off the docs tree, so the whole index pointed at 404s. On an edge knowledge wiki, whose first reader is an agent, this was the worst of the four. The base is folded into `BASE_URL` in the bridge rather than threaded through the shell script.
- **One reader per input, and a test that they agree.** `src/route-base.ts` (from `siteConfig`, for plugins) and `src/cli/docs-base.mjs` (from the config file, for CLI gates that run before Docusaurus). Two exist because the inputs genuinely differ; `src/route-base.test.mjs` holds them to identical answers on identical inputs, so a fix cannot land in one and not the other. The changelog plugin, the search plugin and `check-links` all now delegate rather than carry their own copy.
- **The contract is `''` for a root-mounted wiki**, so the base composes by concatenation and every caller's falsy check means the same thing. A caller still passing `'/'` is accepted and treated as no base, so it cannot double-prefix.
- **DETECTOR:** on a wiki with a non-root `routeBasePath`, open `llms.txt` and follow any URL, and run a search and follow any hit. A 404 from either is this defect. Both are invisible from the build, which reports success.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, rebuild, redeploy. Root-mounted wikis are unaffected: every path normalizes to the previous behaviour.
- 14 new tests (4 search, 5 cross-reader agreement, plus the 1.12.0 suites now covering the shared module). The search tests were verified to FAIL without the fix: 3 of 4 bite.

## 1.12.0 (2026-09-23)

**Both link gates now know where the docs actually live.** A wiki that moves its docs so a homepage can own `/` (`routeBasePath: '/wiki'`) was served two independent, silent 404 factories, and together they held a production deploy at an hour stale while every local check read green.

- **`check-links` read `routeBasePath` instead of assuming `/`.** It derives routes from the `docs/` tree, so with no knowledge of the base it built every route one prefix short and then INVERTED its own verdict: correct links were reported broken and broken ones passed. It told an agent to strip the `/wiki` prefix off 20 correct links across a corpus. The local build passed, because Docusaurus' `onBrokenLinks` does not fire locally on 3.10.1, and five consecutive Vercel production builds failed, because it does fire on a clean CI install. Both config spellings are read: the declared `docs.routeBasePath` preset option and the imperative `classic[1].docs.routeBasePath = '...'` assignment used where the preset hardcodes the option; an imperative assignment wins, being an override. `--route-base <path>` overrides both. A root base normalizes to empty, so **nothing changes for a wiki whose docs are at `/`**.
- The detected base now prints on success (`41 routes under /wiki`) and the failure hint names it. What made this expensive was that the output gave no sign the gate held a different idea of the routes than the build did. The footer no longer claims `onBrokenLinks` never fires; it is unreliable locally and does fire on a clean CI install.
- `check-links.mjs` guards its CLI behind `main()`. Importing the module for its pure helpers walked a directory, printed, and called `process.exit`, which silently truncated its own first test run to one test.
- **`creation-date` moves changelog routes under the docs base.** `routePathFor` builds a route from a page's own `slug:`, which Docusaurus resolves relative to `routeBasePath`, so on a moved wiki every changelog link was a 404. The plugin is the only layer that can see both halves, so the prefix is applied there rather than threaded through the collector.
- **DETECTOR:** on a wiki with a non-root `routeBasePath`, run `wiki check links`. If it reports zero problems while the site's own in-docs links omit the base, or reports the prefixed links as broken, this defect is present. The honest confirmation is a clean-install build (CI), where `onBrokenLinks` fires.
- **REMEDY:** `pnpm update @supersuit/docusaurus-preset-wiki`, then prefix in-docs links with the base. Every instance's range is a caret, so no `package.json` edit is needed. Root-mounted wikis need no action.
- 14 tests: 9 in `src/cli/check-links.test.mjs` covering both directions of the inversion and both config spellings, 5 in `src/plugins/creation-date/route-base.test.mjs` including the double-prefix case, which would be a silent 404 of its own.

## 1.11.0 (2026-09-22)

**Dark mode follows the stylesheet again.** Every text colour here now reads a `--wiki-*` token that declares its dark value in this same file, so a rule and the dark half of that rule cannot be separated by an edit to either one.

- Thirteen hardcoded light-mode colours became seven tokens (`--wiki-text-body`, `-heading`, `-lede`, `-quote`, `-sidebar`, `-faint`, `--wiki-code-color`), each with a `[data-theme='dark']` value. An instance may still override any token or any rule in its own `custom.css`; those selectors carry `[data-theme='dark']` and win on specificity either way.
- **The defect.** Dark mode lived in each instance's `custom.css` keyed to `h1 + p`. 1.8.0 moved the definition line here to `:is(h1, header, .doc-meta-slot) + p`, because the meta row now sits between the title and the line. The instance overrides stopped matching, this file kept applying, and the italic definition line under every H1 rendered `#555` on a near-black page: **2.5:1, against a 4.5:1 floor.** Measured on 16 of the 20 live wikis that could be read; it read as a styling opinion rather than a defect and shipped for a month.
- **DETECTOR** (live site or built output, not source): load a doc page, set `data-theme="dark"`, and compute the WCAG contrast of the definition line's computed `color` against its effective background. Below 4.5 is the defect. A source grep encodes one spelling of it; this encodes the defect.
- **REMEDY** for an instance: `pnpm update @supersuit/docusaurus-preset-wiki`, rebuild, deploy. Every instance's range is a caret, so no `package.json` edit is needed. The stale `h1 + p` dark block in an instance's `custom.css` becomes dead code and is harmless; it can be deleted whenever that file is next touched.
- `src/theme/wiki.css.test.mjs` refuses a raw text colour in a rule, a token with no dark value, a dark token below 4.5:1 on `#111111`, and a definition-line selector that has lost the meta row.

## 1.10.2

- On a gated wiki, a `/_wiki/read` beacon from someone the gate would not let in is dropped instead of counted as an `anonymous` read. Nobody reads a gated page without passing the door, so those pings were scripts and stale tabs, and they outnumbered the real reads on the first dashboard (2026-09-21). Still answered 204. Open wikis are unchanged.

## 1.10.1

- `wiki gate set` no longer mints or rotates `WIKI_GATE_SECRET` on a `freedom-account` wiki. The hourly `?k=` key is derived by the portal from ITS secret, so a wiki-local one meant every key link met the door (supersuit.wiki, found 2026-09-21 by the first named-key read). New `--key-secret "<portal's WIKI_GATE_SECRET>"` sets it; without it the command says the key links open the wiki only if the value already matches.

## 1.10.0 (2026-09-21)

**The hourly key can say who it was issued to.** 1.9.0 logged every reader who came in on the portal's `?k=` link as `reader: "key"`, because the bare key proves an account asked this hour and not which one (the gap named in the reader-analytics design doc).

- The account gate accepts a NAMED key beside the bare one: `<uid>.<sig>`, uid matching the gate's UID rule, sig = first 32 hex of HMAC-SHA256(`WIKI_GATE_SECRET`, `wiki-gate:<hour>:<uid>`), valid this hour and the last. Its grant carries the uid, so `verdict.reader` and every analytics event it buys name the account. The bare key is unchanged and still grants `key`.
- `namedHourKey(secret, at, uid)` is exported. The portal's `/api/wiki-key` returns it as `named` beside the unchanged `key`; the Freedom plugin prefers it, older plugins ignore it. The test holds it to a node:crypto oracle and to a fixed vector the portal's test shares.
- A wrong uid, a forged or foreign-secret sig, a stale hour or a malformed value is the door with no cookie.

## 1.9.0 (2026-09-21)

**Reader analytics: who actually reads a gated wiki.** Gary, 2026-09-21: "I want analytics on who's actually reading our wikis ... a really great default thing that we can instrument into our Docusaurus template on NPM." Design: `projects/2026-09-13-wiki-framework-as-a-package/documents/2026-09-21-205834-wiki-reader-analytics-design.md` in the workspace.

- **A client module** (`src/analytics/client.ts`, registered by the theme's `getClientModules`) beacons `{path, title, ref}` to `/_wiki/read` on every route, `ref` on the first only, with `sendBeacon` (fetch `keepalive` as the fallback). Skipped under `navigator.webdriver`, on localhost, at SSR, and on a same-page hash or query change.
- **The middleware names the reader, never the browser.** `/_wiki/read` runs right after the bot block and is always `204`. The reader is the gate's verdict on the same cookies presented as a GET, so the password gate never parses a beacon as its form. `GateVerdict` gains `reader?`: the account gate sets the grant's uid (`key` for an hourly-key grant), the password gate sets `password`. Door knocks (a 401 HTML refusal of a GET, prefetches excluded) and served share mirrors are logged too, as `kind: "door"` and `kind: "share"`. Unfurl bots are never counted.
- **The event and its signature** are fixed by the design doc so the portal receiver can be built against it: `{ v: 1, kind, host, path, title?, ref?, reader, at, country?, device }`, posted with `x-wiki-read-sig` = first 32 hex of HMAC-SHA256(pass secret, `wiki-read:v1:` + body). No IP, no User-Agent, and `ref` is cut to origin + path so a credential in a referring query string never leaves the edge. The test holds the signature to a node:crypto oracle.
- **On by default only where it means something**: a `freedom-account` gate reports to `<origin of signInUrl>/api/wiki-reads` (exposed as the gate's `readSink`); `analytics: { endpoint }` in wiki.config.json (new, in the schema) or `WIKI_ANALYTICS_URL` names another; `analytics: false` turns it off; an open wiki with no endpoint sends nothing. `createMiddlewareFromConfig` reads the block.
- **The middleware takes Vercel's `(request, context)`** and hands each send to `context.waitUntil`, else awaits it for at most 800 ms. A sink failure never changes a response.
- `src/analytics/reads.ts` imports nothing from the rest of the package, so a wiki not yet on it can mirror the one file (getfreedom-wiki does).

## 1.8.2 (2026-09-20)

- `wiki upgrade` re-reads package.json after the package manager has written the new specifier before it adds `prepare`. 1.8.1 wrote the object it had read BEFORE the install back over the file, so the dependency line went back to its old range while the lockfile carried the new one, and all 17 wikis upgraded that evening failed their Vercel install with `ERR_PNPM_OUTDATED_LOCKFILE` (repaired by hand, one commit each). `addPrepareToPackageJson` is the tested piece.

## 1.8.1 (2026-09-20)

Two rules that had lived in one wiki's copy of the creation-date plugin each, lifted into the shared collector. They were committed under a force-moved `v1.8.0` tag after 1.8.0 had already published, and the publish workflow rightly refused the version, so they ship here.

- A changelog row whose page has since been deleted keeps its event and loses its link, on every build. The snapshot row still carried the route the page had the day it was written, a shallow clone never regenerates rows, and the changelog then linked a page that was gone: the production build failed on a broken link while the laptop build (full clone, fresh snapshot) passed. getfreedom-wiki fixed this in its own copy of the plugin on 2026-09-05 and the fix never reached the package or any other wiki; lifted here with a test.
- A page hidden with a `_` prefix and later restored gets its history back (birthday, updates, changelog rows); one still carrying the underscore, or hidden and then deleted, leaks nothing. appliedai-wiki carried this in its own copy of the collector since 2026-08-12 (unhiding nine drafts); lifted with a test.

## 1.8.0 (2026-09-20)

Every page shows Created / Updated, in production, in the share mirror, and on the pages the changelog leaves out. Gary, 2026-09-20: "why dont the supersuit and the freedom wikis or so many of the articles not have create and edit dates on the articles - fix and lift all boats - this should be default on for wikis". Three gaps, measured that day, each closed at its source:

- **The snapshot no longer goes stale.** Production reads `src/data/changelog-events.json` because Vercel's clone is shallow, and until now only a local build on a full clone rewrote it, and someone then had to commit it. A page committed after the last refresh had dates only while its commit sat inside the clone window (about ten doc-touching commits); getfreedom-wiki takes thirty commits a day, so three pages had no dates in the 17:27 deploy. `wiki refresh-dates` rewrites the snapshot from full history and stages it; `wiki install-hooks` writes the pre-commit hook that runs it (idempotent, keeps any hook already there, worktrees share it); `wiki migrate` and `wiki upgrade` give the instance `"prepare": "wiki install-hooks"` so every install and every clone gets the hook. The snapshot then lags HEAD by exactly one commit and HEAD is always inside the window, so the merge is complete. A shallow build that still cannot date a page WARNS with the list and the fix, instead of rendering nothing. `--check` exits 1 when the snapshot is behind, for CI.
- **Every page is dated, not only the changelog's.** The plugin now publishes `pageDates` (created, updated, keyed by docKey) for every built page BEFORE the changelog exclusions, so section indexes, `intro` and the front page carry dates while `/changelog` still does not list itself. On a shallow clone `created` comes only from a genuine "new" event inside the window; the oldest visible edit of an older page is never called its birthday. `PageDates` looks its page up by `useDoc().metadata.source`, which is exact, and falls back to the route match through the event stream for a snapshot written before this release. The snapshot file carries both; an old one still reads.
- **The row is server-rendered.** `DocItem/Content` is ejected from theme-classic (fifteen lines, kept verbatim) and renders `DocMetaRow` in the tree under the H1: after the synthetic `<header><h1>` when frontmatter titles the page, and, through a placement context and the new `MDXComponents/Heading` wrapper, after the markdown `# Title` when the page writes its own. No portal, no `useEffect`, no flash; the chrome-less `/s/<sig>/<route>` mirror is derived from the built HTML and therefore shows the dates for the first time (its CSS now hides only `.doc-share-button`, not the whole `.doc-meta-slot`). `wiki.css` styles the italic definition line as the paragraph after `h1`, `header` OR `.doc-meta-slot`: the old `h1 + p` never matched a synthetic-title page and stopped matching a content-H1 page the moment the portal put the row there, so the 1.1rem grey line had been rendering as body text on every wiki. `@docusaurus/plugin-content-docs` is deliberately NOT declared as a peer: as `^3.10.1` it pulled 3.10.2 beside theme-classic's pinned 3.10.1 and the two DocProvider contexts broke every page; undeclared, the import lands on the one copy the site already has.
- The fixture test installs the PACKED tarball rather than a `file:` link (a link resolves to the checkout and its own node_modules shadow the site's), and asserts the row is in the static HTML on both title paths, on the front page, and in the mirror; that `refresh-dates --check` sees the build's snapshot as current, a doc commit makes it stale, and the hook carries the refresh into the next commit.

## 1.7.0 (2026-09-20)

- **The gate is declared in `wiki.config.json`.** `createMiddlewareFromConfig(wiki)` reads the `gate` block (`type`: `password`, the default; `freedom-account`; `none`; plus `unlockParam`, `machinePaths`, `signInUrl`, `openPaths`, `grantDays`, `title`, all in the schema) and builds bot-block, share layer and the declared gate, so switching a wiki from open to password to Freedom-account is a config edit and never an edit to middleware.ts (Gary, 2026-09-20: "make it an easy built in wiki config for the npm package"). An unknown type refuses at construction rather than silently opening. The template's middleware.ts, the fixture site and both `wiki migrate` shapes now emit this form; a migrated password gate writes `{ type: 'password', machinePaths: 'gated' }` into the config rather than into the middleware. `gateFromConfig` and `unlockParamFor` are exported beside it.
- `wiki gate set --type freedom-account [--pass-secret <the portal's>]` writes `gate.type`, sets `WIKI_PASS_SECRET`, mints the family secrets if absent, DELETES `WIKI_PASSWORD` (it would open nothing and read as a lock in the dashboard), reads every value back by length, redeploys, and runs the account checks live: 401 with the sign-in link and no password form, the hourly `?k=` link 303s clean, the grant admits, a wrong key and a password link are refused, GPTBot 403, Twitterbot 200, og card and manifest open. `wiki gate status` and `wiki gate link` on an account wiki need no password: the key is read from the project. `set --type password --password "<word>"` goes back.
- `pnpm share` (`wiki share`) on a freedom-account wiki: the unlock parameter is `k` by type, the credential is `WIKI_KEY` (the portal's hourly account key, which the Freedom plugin's `wikiKey()` fetches with the operator's own login), and every message names the account key rather than a password.
- `createFreedomAccountGate({ signInUrl, secret?, keySecret?, grantDays?, openPaths?, title? })`: a GateFn for a wiki that is for people running Freedom. A stranger meets one card whose button goes to the Freedom portal's sign-in (`<signInUrl>?to=<url>`, default `https://freedom.continentalworks.ai/wiki/sign-in`); the portal runs its Google sign-in, checks the account is active with the same check the CLI uses, and bounces back with `?pass=v1.<uid>.<exp>.<sig>`, which the gate swaps for a seven-day `fw_gate` grant cookie and a 303 to the clean URL. The portal's hourly `?k=` key keeps opening the door, this hour and the last, so an operator's links from `/freedom:profile` never meet it. Pass and grant are HMAC-SHA256 over `wiki-pass:`/`wiki-grant:` labels with `WIKI_PASS_SECRET` (falling back to `WIKI_GATE_SECRET`); the test holds the Web Crypto side to a node:crypto oracle, which is what the portal signs with. Machine paths (skills, generators, llms.txt, media) are served first, before any redemption, so a keyed fetch of a SKILL.md is one request and never a 303 (freedom#137); `openPaths` replaces that default for a wiki whose `/skills/` is a docs reference. No secret fails open with `x-wiki-gate: gate-misconfigured-no-secret`. Exported from `/middleware` with `hourKey`, `mintPass`, `grantCookieValue`, `hasValidGrant`, `DEFAULT_OPEN_PATHS`. First wikis: supersuit.wiki and getfreedom.wiki (Gary, 2026-09-20: "gated by firebase/google auth ... users of freedom only").
- `wiki check retired-words`: refuses a live page that uses a word the operator retired. Config is `retired_words` in wiki.config.json (`words[{name, pattern, since, use}]`, `exempt[]` globs); a wiki not yet on the package reads `scripts/retired-words.json` with the same shape. First entries: worklife (2026-09-19, the thing is life infrastructure). Jarvis stays per-wiki because the meta pages that say it was retired must be allowed to say so.
- `wiki hero` refuses a panel caption of fewer than four words or more than twelve, naming the offender. A caption is a short plain sentence, never a one- or two-word tag: a hero shipped with bands reading "the phone" and "the glasses" on 2026-09-18 and the rule was named from a phone ("short sentences in very plain language not just 1-2 words"). The band carries about twelve words.

## 1.6.0 (2026-09-18)

- `wiki hero` publishing keeps the full-size render. `publishHero` now writes `illustrations/<slug>.png` and the FULL recipe beside it (`asset` repo-relative, the adapter's model, prompt and refs as written, the read-back in full with `vision`, `publishedFrom` and `history`), and the served `static/.../<slug>.webp.recipe.json` is a `derive` record (`mode`, `derivedFrom`, `sourceRecipe`, `generator`, `generatedAt`, the pack id and inputs, `readback: { rounds, overruled, verdicts }`) carrying no prompt and no absolute path, which the provenance gate already accepted. Before this the only PNG went under `static/`, the optimizer unlinked it, and the 2560-wide render existed nowhere after approval while the served sidecar shipped the whole prompt and `/Users/...` ref paths. `--json` adds `sourcePng` and `sourceRecipe`.
- `--publish <png>` records `overruled: true` only when a DEFECT verdict was published over; a round that read back clean and was published from the file is not an overrule (every clean frapp approval was recorded as one, because the readback file's presence was the test). Each round's `<png>.readback.json` now carries `vision`, the model that looked, and `--publish` carries it into the recipe instead of reporting the vision as skipped.

- `wiki hero <slug>`: one command that renders a page's hero through the wiki's Style Pack, reads it back, and publishes it. The `hero` block of `wiki.config.json` (or a legacy `hero_register`, migrated in memory: its register sentence becomes an inline pack, `multipanel` becomes `row`, and no layout at all becomes `row`, which is what the shell door had been rendering all along) supplies the pack, the layout, the size, the model and the declared props; the page supplies `--title`, `--labels` and `--beats`. The compiler puts the style line, the palette, the row or two-by-two grid law, the beats verbatim, the prop law, the exact-spelling text law and the pack's negatives into one prompt with the anchor first, up to three style refs and every prop photo last, and `--dry-run` prints all of it as JSON for nothing. The render goes through the Agentic Brand Universe on-brand-image adapter (`$ABU_ADAPTER`, else the newest installed `abu` plugin), falling back to the wiki's own `illustrations/scripts/generate.py` with a printed note that entities and `--ref-first` are not on that path, else a refusal naming the install. The pack is applied ONCE, by the compiler, so ABU is handed the prompt and the refs and never `--style-pack`, which would append the style line and the poles a second time and cannot read a migrated register anyway. Read-back is one Responses API call (OPENAI_API_KEY, model in `WIKI_HERO_VISION_MODEL`) carrying the PNG and every assertion: the five wiki-layer gate lines, the pack's, the wiki's, the adapter's own `guardGate`, and one per declared string checked character for character, answered in strict JSON and parsed strictly, because a read-back that guesses is a gate that is open. A DEFECT re-rolls with every defect seen so far appended as corrections (the union across rounds, so a fixed defect cannot quietly return untold), up to three rounds; `--tier fast` renders the flare model at high, 1536x1024, never the wiki's premium size; one that survives publishes nothing and exits 3. The winner is published through `optimize-images.py`, now able to take the files to convert as arguments, so the hero satisfies the weight gate by the very code that enforces it and its recipe carries the same transform record as every other converted image, plus `readback: { rounds, verdicts, history }`, the pack id and the inputs; the published recipe passes `wiki check provenance` by test. Every round's verdicts are written beside it as `<png>.readback.json`, ABU's own convention, and `--publish <png>` publishes a round a person has looked at and overruled, rendering nothing, asking nothing, and carrying those verdicts into the recipe marked `overruled`. `--write` puts `image:` in the page's frontmatter and the image line under its italic definition, idempotently; `--json` prints `{ png, webp, recipe, verdicts, rounds, history }` for a frapp to read. `readHeroConfig` returns `root`, so a caller resolving relative prop paths never splices it in. First real render, hyperdocumentation-wiki's capture page through ABU 1.29.1: three rounds, each refused by the read-back, one of the four surviving defects being a line in that wiki's own `gate` that only fits its start-here page; the third round was published by hand with `--publish` and the wiki's weight and provenance gates passed on it.
- `wiki hero` reads three more things. A pack's `pairings` (a string each, or the `{ rule, subject, shownAs, from, at }` entry the hero-review frapp writes with Make-it-a-rule) are emitted as one "Standing rules for every scene:" block between the layout law and the beats, one line each, deduplicated; until now the frapp wrote them and nothing read them. `hero.tier` (`best` or `fast`) is the tier a render runs at when no `--tier` flag is given, and the recipe records the tier that actually ran. A prop under `hero.props` may be `{ refs, gate }` as well as a bare list of photos; its `gate` lines join the read-back only on a render that passes that prop, so a wiki-wide gate holds only wiki-wide truths (hyperdocumentation's "smart glasses match the prop photos" moves onto the prop, and its "labeling happens in the machine" becomes a pairing of the watercolor pack). `readHeroConfig` hands every prop back as `{ refs, gate }` whichever way the file wrote it, and `normalizeProp` is exported for the CLI's ad hoc `--prop name=path`, which merges into the declared prop instead of replacing it. The schema carries `tier` and the two prop shapes.

## 1.5.0 (2026-09-17)

- `wiki migrate` no longer overwrites a wiki's own password gate with an open one. The template never shipped a password gate ("a gated wiki adds its gate BELOW the share layer"), so every pre-package `middleware.ts` that reads `WIKI_PASSWORD` was written by a person, and the step that treated it as the template's and replaced it with `createPasswordGate()` was replacing a hand-written door with the family default in 100% of the cases it fired. The family default leaves machine paths OPEN, so a private wiki whose own gate covered `.md` and `.txt` came out of a SUCCESSFUL migration serving `/llms-full.txt`, its entire corpus in one file, to anyone holding the URL, for about twenty minutes, with every live check green because they ask about the home page and about assets. Now the operator's file is kept byte for byte as `middleware.pre-package.ts` (the same pattern the config step already used), the package gate is written CLOSED (`createPasswordGate({ machinePaths: 'gated' })`, because the false positive costs a re-run and the false negative costs a published corpus), a NEEDS A PERSON note names the two files, and the verb exits 3 so nothing downstream commits or pushes it. `middlewareKind(text)` is exported and tested: `open`, `password`, or `identity`, with identity winning over password because such a file reads both. The fixture test asserts the exit code, the kept file, the closed gate and that the written literal still passes `wiki check middleware`, and was watched fail against both an open gate and a silent exit. Reported with the fix for the consuming skill by @brayantenesaca10-boop (ContinentalWorks/freedom#159, freedom-dev#164); this is the producer half, so a migration run by hand rather than through Freedom is covered too.

## 1.4.0 (2026-09-16)

- `machinePaths: 'gated'` now SERVES a machine path to a correct `?key=`, in one request, instead of 303ing to a clean URL and setting a ticket. The redirect is right for an HTML page, where it gets the password out of the address bar, out of the referer and out of history, and leaves a cookie so the rest of the visit needs no key. Every one of those reasons is about a browser. A machine path is fetched by a program: no address bar to clean, and frequently no cookie jar, so the redirect was an instruction the caller could not follow. A single stateless `fetch` landed on the clean URL carrying no ticket, got a 401, and reported it as a wrong password: `registry.mjs probe --key` printed `llmsFull: "gated: the key was refused"` on a wiki whose password was correct and where `curl -L -c jar -b jar` returned the whole file. So `machinePaths: 'gated'` was unusable by the only caller it exists for, and its own done-condition could never be met. Reported by @brayantenesaca10-boop (ContinentalWorks/freedom#137), who worked around it by hand-writing a gate that does exactly this, which is the tell that the shipped one was wrong. No access is granted that the redirect did not already grant, since a caller with the right password could always get there in two requests with a jar; what goes is the jar. A page still redirects, pinned by its own test so the machine-path case cannot widen into it, and a wrong key or no key is still 401 on both.

## 1.3.1 (2026-09-15)

- The paragraph inside a blockquote kept the `.markdown p` bottom margin, and that margin sits INSIDE the left rule, so every quote on every wiki rendered with a blank line hanging off its end. Measured on supersuit.wiki before the fix: 4px of space above the text and 25.6px below, against a 27.2px line height, which is why the quote reads as sagging rather than as evenly padded. Zeroing the margins on the first and last child makes the rule wrap the text evenly at 4px / 4px, and leaves the gap BETWEEN paragraphs of a multi-paragraph quote untouched, because only the outer children match. Reported by the owner off a phone screenshot, which is the only place it is obvious: on a wide column the trailing gap reads as ordinary padding. The fixture test asserts the reset survives minification into the shipped bundle, because nothing fails when the rule is dropped and the quote simply sags again. Every wiki still carrying the framework as copied files got the same fix in its own `custom.css` the same day, so a migration onto this package does not regress it.

## 1.3.0 (2026-09-14)

- `@supersuit/docusaurus-preset-wiki/figures` exports `<Loop>`, the drawn cycle the new check points at when it refuses a typed one. A gate that names a rule and leaves each wiki to invent the remedy gets worked around, and the remedy here is not obvious: the first hand-written version of this figure got two things wrong that a reader would have paid for. An arrowhead sized with ONE number for length and width comes out near-equilateral, so at page size the eye cannot tell which corner is the tip and the loop reads as having no direction; and a wide ring squeezed into a phone column renders its labels at about six CSS pixels, so `<Loop>` ships a stacked layout under 700px chosen by media query, off the same beats array, and the two cannot disagree. Geometry is computed from one ellipse and N angles rather than hand-placed, `currentColor` makes one asset correct in both themes, and the generated `aria-label` reads the beats in order, which is the half of a figure a fenced ASCII ring cannot carry at all. Usage: `<Loop beats={[...]} middle={[...]} caption="..." />`.

- `wiki check ascii-diagrams`, new and in the default prebuild order between `admonitions` and `links`. A diagram on a page is RENDERED, never typed out of dashes, pipes and arrows inside a fence: the typed kind cannot theme with the page, is unreadable on a phone column, and hands a screen reader a wall of punctuation. It is also the cheapest thing in the world to write and it looks correct in the editor it was aligned in, so nothing downstream ever complains. The check reads only fences with NO language tag, and needs several lines carrying box marks plus at least one line that is nothing but marks, so a real code fence, a markdown table and an arrow in prose all pass untouched. Nine tests, six of them negatives, because a gate that fires on real code gets switched off and is then worse than having none. Earned on supersuit.wiki, where a new concept page shipped a four-beat loop as a fenced ASCII ring and the only thing that caught it was the owner reading the page. The failure message names the fix and points at `supersuit-wiki src/components/ImaginationLoop/`, which also carries the two things a first attempt at a drawn figure gets wrong: an arrowhead sized with one number for length and width comes out near-equilateral and reads as having no direction, and a wide ring squeezed into a phone column renders its labels at about six CSS pixels. Two false positives were found by sweeping all 30 registered wikis before this shipped anywhere, and both are now tests: a DIRECTORY TREE is built from the same box-drawing characters as a picture and is the correct way to show a repo layout, and a fence carrying Docusaurus meta (```bash title="Terminal", ```js {1,3}) was not recognised as an opener at all, so its CLOSER was read as an untagged opener and the prose after an ordinary shell block was scanned as fence contents. The sweep now reports two real diagrams across the fleet, which is the number a gate should find on the day it lands.

## 1.2.0 (2026-09-14)

- `createPasswordGate` takes `machinePaths: 'open' | 'gated'`. Open is the default and is unchanged, so no deployed wiki behaves differently on upgrade. `'gated'` puts `.md`, `.txt`, audio, video, `.pdf` and `/llms.txt` behind the same door and the same `?key=` link as every page, leaving `/skills/` and `/generators/` open at both settings because an agent has to fetch the instructions it is about to follow before it can hold a key. Open machine paths are right for a public-knowledge wiki whose agents and players cannot answer a door, and on a private one they publish everything: `/llms-full.txt` is every page in a single `.txt`, so a wiki registered `audience: private` with the gate on served its entire text to anyone who guessed that filename. Reported by @brayantenesaca10-boop against a real private wiki (ContinentalWorks/freedom#122). Any wiki whose content is not meant to be public wants `'gated'`.

## 1.1.1 (2026-09-13)

- `defineWikiConfig` declares the `apple-touch-icon`, `icon-192` and `icon-512` `<link>`s only when the file exists under `static/img`, the rule the manifest plugin already applied to its own entries. A wiki that has not run `wiki icons` otherwise shipped three links to 404s on every page; the first migration onto the package (pcs-wiki) surfaced it as the only difference in an otherwise identical build. `overrides.siteDir` sets the root the check reads (tests pass it; Docusaurus reads the config from the site root, so the default is the working directory).

## 1.1.0 (2026-09-13)

- `wiki check provenance` accepts a COMPOSITE recipe: `panelRecipes` (or `parts`) each validated on their own plus a `compositor`. pcs.wiki's code-lettered heroes are this shape and the flat check called three correct sidecars invalid.

- `wiki migrate`: the v2.0.0 upgrade-ledger remedy as code. Deletes what the package owns, writes the three-line config (keeping a customised one aside and naming what it carried), rewrites an open or password-gated middleware and leaves a custom gate alone by name, trims custom.css to its tokens, repoints docs imports, swaps the dependencies and scripts, installs and builds. Tested against the real wiki-template v1.1.3 tree.
- `wiki upgrade [--to v]`: bump a wiki already on the package, print the CHANGELOG entries between the versions, flag a major, build.

## 1.0.0 (2026-09-13)

- First release. Everything `wiki-template` v1.1.3 shipped as files, as one preset: search
  (MiniSearch, Cmd+K), changelog dates from git with the committed snapshot, per-page og cards,
  `manifest.webmanifest`, the chrome-less share mirror, the theme (SearchBar, SearchModal,
  DocItem/Content meta row, MDXComponents/A, ShareButton, PageDates, Changelog, ChangelogWidget)
  and the framework CSS, `defineWikiConfig`, the `./middleware` entry with `createMiddleware({ gate })`,
  and the `wiki` CLI (`check`, `share`, `icons`, `optimize-images`).
- `wiki check owned-files` refuses an instance that still carries a path the package owns.
- `wiki gate set|status|link`: the password gate of a deployed wiki as one command. Writes through the Vercel REST API (never the 52.x CLI's `env add`, which stores blanks when piped), mints the two secrets on first use, reads every value back by length through the per-variable endpoint (the list endpoint returns ciphertext even with `decrypt=true`), redeploys production, then runs the eight live checks a person would. The password is the operator's; `--rotate-secrets` kills every ticket and share link.
- `wiki check middleware`: refuses a middleware.ts that re-exports `config` or carries a matcher literal that differs from the package's. Vercel reads `config` statically, so the instance has to declare it; the first live gated deploy 401'd its own og cards and manifest before this existed.
- `createPasswordGate()` on the `./middleware` entry: the family password gate (HMAC ticket cookie, `?key=` preloaded links, any capitalization, machine paths open, fails open with an `x-wiki-gate` header when the secret is missing), lifted from supersuit-wiki's standalone middleware so a gated wiki is `createMiddleware({ gate: createPasswordGate() })` and nothing more. Dark until `WIKI_PASSWORD` and `WIKI_GATE_SECRET` are set.

## Before the package: wiki-template v1.0.0 to v1.1.3


### wiki-template v1.0.0 (baseline)

Everything the template shipped before it had a version: the family bot-block middleware, the
`?key=` prefill contract for gated wikis, search, the changelog collector and the article meta
row (Created / Updated / copy link), per-page og cards, the manifest, the icon builder, the
image-weight gate, the provenance gate, hosted skills and generators, `llms.txt`, and the
`pnpm share` unlock-link CLI that answers OPEN / UNLOCKED / BLOCKED / MINTABLE.

- **Detector:** `test -f scripts/unlock-link.mjs && test -f scripts/check-image-provenance.mjs`.
  Both landed in the 2026-09-10 fleet sweep, the last one before versioning existed.
- **Remedy:** copy the file the detector names from the template; each has its own test.

### wiki-template v1.1.0 (one-page shares out of a gated wiki, and the version machinery itself)

A gated wiki had one door, the password, and it opened the whole wiki. Sending someone a page
meant sending them that door. Now an authorized reader's copy-link button hands out
`/s/<sig>/<route>`: one page, served chrome-less (no navbar, sidebar, TOC, footer, scripts, or
links into the rest), to a reader who has no password and needs none. Deterministic HMAC over
the route, keyed by `WIKI_SHARE_SECRET` or `WIKI_GATE_SECRET`; revocation is rotating the secret.

New: `src/share/` (signing, the middleware layer, the mobile-safe clipboard), `plugins/share-view-plugin/`
(the mirror, built at postBuild), `src/components/ShareButton.tsx` (asks `/s/mint`, falls back to
the page URL), `TEMPLATE-VERSION`, this ledger, `scripts/bump.sh`, `scripts/check-template-version.mjs`.
Changed: `middleware.ts` calls `handleShare` after the bot-block and before any gate; `scripts/unlock-link.mjs`
prefers the focused link on a gated wiki (`--whole-wiki` for the old `?key=` link); `tsconfig.json`
gains `allowImportingTsExtensions`; `docusaurus.config.ts` registers the plugin.

- **Detector:** `test -f src/share/handleShare.ts && grep -q handleShare middleware.ts && grep -q share-view-plugin docusaurus.config.ts`.
  On a LIVE gated wiki, also: `curl -s -o /dev/null -w '%{http_code}' https://<wiki>/s/mint?path=/` answers
  401 (the layer is there and refusing an anonymous mint), not 401-with-the-gate-page or 404.
- **Remedy:** copy `src/share/`, `plugins/share-view-plugin/`, the tsconfig flag and the plugin
  registration verbatim. **Edit, never overwrite,** `middleware.ts` and `ShareButton.tsx`: every
  gated wiki's middleware is its own, so wire `handleShare({ url, authorized, secret, gated })` in
  with that gate's verdict, and keep any local behaviour the button grew (buildonanthropic strips
  the query string; reallife falls back to `?password=`). Run `pnpm test:share`, build, and check
  one emitted `build/share-view/<route>/index.html` has zero `<script>` tags.
- **Open wikis** get the code and no behaviour: the address redirects to the page, `/s/mint`
  answers with the page URL. Stamp them v1.1.0 once the detector passes.

### wiki-template v1.1.1 (edge-safe imports for the share layer)

v1.1.0 imported `./src/share/handleShare.ts` with the extension, which Node's test runner
needs and Vercel's edge bundler refuses: the first gated instance to deploy it failed with
"The Edge Function middleware is referencing unsupported modules". Every import under
`src/share/`, `plugins/share-view-plugin/` and `middleware.ts` is now extensionless; the tests
run through `scripts/ts-resolve-hooks.mjs`, a resolver hook that tries the TypeScript
extensions only under `node --test`. `tsconfig.json` no longer needs `allowImportingTsExtensions`.

- **Detector:** `! grep -rq "from '\./.*\.ts'" src/share plugins/share-view-plugin/src middleware.ts`
  and `test -f scripts/ts-resolve-hooks.mjs`.
- **Remedy:** copy `src/share/`, `plugins/share-view-plugin/src/`, `scripts/ts-resolve-hooks.mjs`,
  `scripts/ts-resolve-loader.mjs`; drop the `.ts` from the import in `middleware.ts`; point
  `test:share` in package.json at the hook; remove `allowImportingTsExtensions` from tsconfig.

### wiki-template v1.1.2 (unfurl bots reach the share layer)

The family middleware waved link-preview bots through before anything else ran, which was
right when the only things below it were a block and a gate. A share address exists only as
a rewrite, so a bot sent straight to the static site got a 404 and the shared link unfurled
as nothing. The unfurl exemption now skips the block and the gate and NOT the share layer.

- **Detector:** on a live gated wiki, `curl -s -o /dev/null -w '%{http_code}' -A Twitterbot/1.0 <a share url>`
  answers 200. In source: the unfurl early-return sits AFTER the `handleShare` call.
- **Remedy:** in `middleware.ts`, compute `isUnfurlBot` once, make the bot-block `!isUnfurlBot && BLOCKED`,
  and move `if (isUnfurlBot) return undefined;` to after `handleShare`.

### wiki-template v1.1.3 (the schema knows the gate block)

`scripts/unlock-link.mjs` has read `gate.unlockParam` from `wiki.config.json` since v1.0.0, but
`wiki.config.schema.json` (`additionalProperties: false`) never declared it, so an editor flagged
the one line a deviating wiki needs and nobody wrote it: reallife's CLI was quietly trying
`?key=` on a `?password=` gate until 2026-09-12. The schema now carries `gate.unlockParam`.

- **Detector:** `grep -q '"gate"' wiki.config.schema.json`.
- **Remedy:** copy `wiki.config.schema.json` from the template (it only grew). A wiki whose
  gate uses a parameter other than `key` sets `"gate": { "unlockParam": "password" }` in its
  `wiki.config.json`; the others change nothing.
