import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMiddleware, createMiddlewareFromConfig, MATCHER } from './middleware';
import { mintSuperlink } from './share/superlink';
import { matcherFor } from './cli/matcher.mjs';

const req = (url: string, ua = 'Mozilla/5.0', extra: Record<string, string> = {}) =>
  new Request(url, { headers: { 'user-agent': ua, ...extra } });

test('a training crawler gets 403', async () => {
  const res = await createMiddleware()(req('https://t.wiki/concepts/x', 'GPTBot/1.0'));
  assert.equal(res?.status, 403);
});

test('an unfurl bot passes an open wiki', async () => {
  assert.equal(await createMiddleware()(req('https://t.wiki/concepts/x', 'Twitterbot/1.0')), undefined);
});

test('an ordinary reader passes an open wiki', async () => {
  assert.equal(await createMiddleware()(req('https://t.wiki/concepts/x')), undefined);
});

test('open wiki: /s/mint answers the page url with focused:false', async () => {
  const res = await createMiddleware()(req('https://t.wiki/s/mint?path=/concepts/x'));
  assert.equal(res?.status, 200);
  const body = await res!.json();
  assert.equal(body.url, 'https://t.wiki/concepts/x');
  assert.equal(body.focused, false);
});

const cookieGate = (r: Request) => ({
  authorized: r.headers.get('cookie') === 'k=1',
  response: new Response('login', { status: 401 }),
});

test('gated wiki: the gate refuses an anonymous reader, cookie holders pass', async () => {
  const mw = createMiddleware({ gate: cookieGate });
  assert.equal((await mw(req('https://t.wiki/concepts/x')))?.status, 401);
  assert.equal(await mw(req('https://t.wiki/concepts/x', 'Mozilla', { cookie: 'k=1' })), undefined);
});

// A User-Agent is whatever the client says it is, so a gated wiki can never hand the PAGE to
// a request because it claims to be Slackbot (docusaurus-preset-wiki#1): `curl -A Slackbot`
// read every gated page in full. The bot still gets what an unfurl needs, the head-only card
// the share-view plugin builds at /unfurl-card/<route>/, which carries title, description and
// og tags and no body.
test('gated wiki: a claimed unfurl bot gets the head-only card, never the page', async () => {
  const mw = createMiddleware({ gate: cookieGate });
  for (const ua of ['Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)', 'Twitterbot/1.0', 'facebookexternalhit/1.1']) {
    const res = await mw(req('https://t.wiki/concepts/x', ua));
    assert.ok(res, ua + ' must not pass through to the page');
    assert.equal(res!.headers.get('x-middleware-rewrite'), 'https://t.wiki/unfurl-card/concepts/x/', ua);
  }
  const root = await mw(req('https://t.wiki/', 'Slackbot 1.0'));
  assert.equal(root!.headers.get('x-middleware-rewrite'), 'https://t.wiki/unfurl-card/');
  // a cookie-holding bot (none do, but the verdict is the verdict) reads what the reader reads
  assert.equal(await mw(req('https://t.wiki/concepts/x', 'Slackbot 1.0', { cookie: 'k=1' })), undefined);
});

test('gated wiki: a claimed unfurl bot asking for a non-page path gets the door', async () => {
  const mw = createMiddleware({ gate: cookieGate });
  for (const p of ['/llms-full.txt', '/search-index.json', '/lives/a.lives', '/x.zip', '/unfurl-card/concepts/x/', '/s/not-a-real-signature/concepts/x']) {
    const res = await mw(req('https://t.wiki' + p, 'Slackbot 1.0'));
    assert.equal(res?.status, 401, p);
    assert.equal(res!.headers.get('x-middleware-rewrite'), null, p);
  }
});

test('open wiki: an unfurl bot still reads the page itself', async () => {
  assert.equal(await createMiddleware()(req('https://t.wiki/concepts/x', 'Slackbot 1.0')), undefined);
});

test('gated wiki: a training crawler is 403 before the gate ever runs', async () => {
  let ran = false;
  const mw = createMiddleware({ gate: () => { ran = true; return { authorized: false }; } });
  assert.equal((await mw(req('https://t.wiki/x', 'ClaudeBot')))?.status, 403);
  assert.equal(ran, false);
});

test('gated wiki: anonymous mint is 401, authorized mint is a signed share path', async () => {
  const mw = createMiddleware({ gate: cookieGate, secret: 'test-secret' });
  assert.equal((await mw(req('https://t.wiki/s/mint?path=/concepts/x')))?.status, 401);
  const res = await mw(req('https://t.wiki/s/mint?path=/concepts/x', 'Mozilla', { cookie: 'k=1' }));
  const body = await res!.json();
  assert.match(body.url, /^https:\/\/t\.wiki\/s\/[A-Za-z0-9_-]+\/concepts\/x$/);
  assert.equal(body.focused, true);
});

test('gated wiki: a genuine share address is rewritten to the mirror for an anonymous reader', async () => {
  const mw = createMiddleware({ gate: cookieGate, secret: 'test-secret' });
  const minted = await (await mw(req('https://t.wiki/s/mint?path=/concepts/x', 'Mozilla', { cookie: 'k=1' })))!.json();
  const res = await mw(req(minted.url));
  assert.equal(res?.status, 200);
  assert.match(res!.headers.get('x-middleware-rewrite') ?? '', /\/share-view\/concepts\/x/);
  // and an unfurl bot gets the same mirror, never a 404
  const bot = await mw(req(minted.url, 'Twitterbot/1.0'));
  assert.match(bot!.headers.get('x-middleware-rewrite') ?? '', /\/share-view\/concepts\/x/);
});

test('gated wiki: a forged share address falls through to the gate', async () => {
  const mw = createMiddleware({ gate: cookieGate, secret: 'test-secret' });
  assert.equal((await mw(req('https://t.wiki/s/forgedsig/concepts/x')))?.status, 401);
});

test('matcher exempts skills, generators and webmanifest', () => {
  const re = new RegExp('^' + MATCHER[0] + '$');
  assert.equal(re.test('/skills/x/SKILL.md'), false);
  assert.equal(re.test('/generators/x/GENERATE.md'), false);
  assert.equal(re.test('/manifest.webmanifest'), false);
  assert.equal(re.test('/img/og/x.png'), false);
  assert.equal(re.test('/concepts/x'), true);
  assert.equal(re.test('/s/mint'), true);
});

test('the family matcher sends search-index.json to the gate and still skips every other .json (preset#7)', () => {
  const re = new RegExp('^' + MATCHER[0] + '$');
  for (const p of ['/search-index.json', '/llms.txt', '/llms-full.txt', '/concepts/x'])
    assert.equal(re.test(p), true, `${p} reaches the gate`);
  for (const p of ['/manifest.json', '/old-routes.json', '/img/a.webp.recipe.json', '/x/search-index.json', '/search-index.json.map', '/skills/x/SKILL.md', '/assets/js/a.js'])
    assert.equal(re.test(p), false, `${p} is skipped`);
});

test('the skills-are-pages matcher sends the bulk exports to the gate and still skips agent files (supersuit-wiki#15)', () => {
  const re = new RegExp('^' + matcherFor('skills-are-pages')[0] + '$');
  for (const p of ['/llms.txt', '/llms-full.txt', '/search-index.json', '/skills/x', '/concepts/x'])
    assert.equal(re.test(p), true, `${p} reaches the gate`);
  for (const p of ['/skills/x/SKILL.md', '/img/a.webp.recipe.json', '/manifest.json', '/old-routes.json', '/assets/js/a.js'])
    assert.equal(re.test(p), false, `${p} is skipped`);
});

test('superlinks.parents in wiki.config.json reaches the edge: a forward of a forward of a shut link is 410 (#9)', async () => {
  process.env.WIKI_SHARE_SECRET = 'mw-chain-secret';
  try {
    const a = (await mintSuperlink('mw-chain-secret', '/concepts/x', { forward: 'open' }))!;
    const b = (await mintSuperlink('mw-chain-secret', '/concepts/x', { forward: 'open', parent: a.rid }))!;
    const c = (await mintSuperlink('mw-chain-secret', '/concepts/x', { forward: 'open', parent: b.rid }))!;
    const mw = createMiddlewareFromConfig({ analytics: false, superlinks: { shut: [a.rid], parents: { [b.rid]: a.rid, [c.rid]: b.rid } } });
    assert.equal((await mw(req('https://t.wiki' + c.path)))?.status, 410);
  } finally {
    delete process.env.WIKI_SHARE_SECRET;
  }
});
