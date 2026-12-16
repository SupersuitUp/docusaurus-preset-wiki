// A hero whose point is a CONTRAST (before and after, without and with) is one image in two
// halves, never a strip of beats. Gary, 2026-12-15, on a three-panel aphantasia.wiki hero:
// "they don't have to be 3 panels if the whole point is to compare between one versus another
// ... just make it so that the message is so freaking obvious."
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { compileHero, wikiGate } from './compile.mjs';
import { normalizeHeroConfig } from './config.mjs';

const pack = { styleLine: 'Watercolor.', refs: [], gate: [] };
const config = (extra = {}) => ({ layout: 'compare', beats: 2, size: '2560x1440', props: {}, gate: [], ...extra });
const beats = ['A man stands alone, puzzled, scratching his head.', 'The same man smiles on the phone, an open notebook and a laptop beside him.'];
const labels = ['I promised to call her back, then forgot.', 'I wrote it down, and my AI read it too.'];

test('compare: one image in two halves, a contrast, never a sequence of beats', () => {
  const { prompt, strings, gate } = compileHero({ pack, config: config(), title: 'YOUR MEMORY CAN LIVE OUTSIDE YOUR HEAD', labels, beats });
  assert.match(prompt, /TWO halves/);
  assert.match(prompt, /CONTRAST/);
  assert.doesNotMatch(prompt, /BEAT/, 'a comparison is not told as beats');
  assert.deepEqual(strings.map((s) => s.placement), ['title-bar', 'half-1-label', 'half-2-label']);
  assert.ok(gate.some((g) => /two halves/.test(g)));
});

test('compare takes exactly two sides', () => {
  assert.throws(() => compileHero({ pack, config: config(), title: 'T', labels: [...labels, 'A third sentence that does not fit here.'], beats: [...beats, 'A third.'] }), /exactly two/);
});

test('compare is a layout the config accepts', () => {
  assert.doesNotThrow(() => normalizeHeroConfig({ layout: 'compare' }));
  assert.equal(wikiGate({ layout: 'compare', beats: 2 }).length, 5);
});
