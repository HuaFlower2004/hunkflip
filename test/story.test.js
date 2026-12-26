import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parsePatch, snippets } from '../src/core.js';
import {
  paginate,
  compose,
  compileStory,
  sceneAt,
  schedule,
  renderStory,
  storyHTML,
  storyGif,
} from '../src/story.js';
import { gifWriter } from '../src/gif.js';

const manifest = JSON.parse(readFileSync('examples/story.json'));
const story = compileStory(manifest);
test('scene boundaries hold the new code and timeline has centisecond precision', () => {
  assert.equal(sceneAt(story, -1).scene.index, 0);
  assert.equal(sceneAt(story, 4).scene.index, 1);
  assert.equal(sceneAt(story, story.total).scene.index, 2);
  assert.match(renderStory(story, { at: 4 }), /scores.py/);
  assert.doesNotMatch(renderStory(story, { at: 4 }), /profile\.ts/);
  assert.equal(
    schedule(story).reduce((s, f) => s + f.delay, 0),
    story.total * 100,
  );
  assert.ok(schedule(story).every((f) => f.delay > 0 && f.at < story.total));
});
test('mixed durations map to correct chapters and IDs are unique', () => {
  const copy = structuredClone(manifest);
  copy.scenes[0].seconds = 3;
  copy.scenes[1].seconds = 7;
  const custom = compileStory(copy),
    svg = renderStory(custom);
  assert.equal(sceneAt(custom, 9.999).scene.index, 1);
  assert.equal(sceneAt(custom, 10).scene.index, 2);
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(svg, /@keyframes hf1enter/);
  assert.match(svg, /url\(#hf1sky\)/);
  assert.equal(
    schedule(custom).reduce((s, f) => s + f.delay, 0),
    1400,
  );
});
test('pagination preserves both source orders, including large insertions and blank lines', () => {
  const ops = [
    ' head',
    '-A',
    '-B',
    ...Array.from({ length: 42 }, (_, i) => '+' + (i ? i : '')),
    ' tail',
    ' ',
    '-gone',
    '+new',
  ];
  const before = ops.filter((s) => s[0] !== '+').map((s) => s.slice(1)),
    after = ops.filter((s) => s[0] !== '-').map((s) => s.slice(1));
  const [item] = parsePatch(
    '@@ -12,' + before.length + ' +23,' + after.length + ' @@\n' + ops.join('\n'),
    { recordOps: true },
  );
  for (let n = 3; n <= 26; n++) {
    const parts = paginate(item, n);
    assert.deepEqual(
      parts.flatMap((s) => (s.oldCount ? s.before.split('\n') : [])),
      before,
    );
    assert.deepEqual(
      parts.flatMap((s) => (s.newCount ? s.after.split('\n') : [])),
      after,
    );
    assert.ok(parts.every((s) => s.newCount <= n && s.oldCount <= n));
    assert.equal(parts.at(-1).to + parts.at(-1).newCount, 23 + after.length);
  }
});
test('captions, HTML transcripts and CSS labels are escaped', () => {
  const x = '</script><img onerror="foo">';
  const model = compose([{ name: x, before: x, after: 'url(#sky)' }], { title: x });
  const result = storyHTML(compileStory(model));
  assert.doesNotMatch(result, /<img onerror=/);
  assert.match(result, /&lt;\/script&gt;/);
  assert.equal((result.match(/<script>/g) || []).length, 1);
  assert.throws(() => compileStory({ ...model, theme: 'constructor' }));
  assert.throws(() => compileStory({ ...model, title: 'line\nbreak' }));
  assert.throws(() => compose(Array(25).fill(snippets[0])));
});
test('streaming GIF writer has stable lifecycle', () => {
  const frame = new Uint8ClampedArray(8 * 8 * 4).fill(255);
  const writer = gifWriter(8, 8, [frame]);
  writer.push(frame, 8);
  writer.push(frame, 15);
  const raw = writer.finish();
  assert.equal(raw.at(-1), 59);
  assert.throws(() => writer.push(frame, 1));
  assert.throws(() => writer.finish());
});
test('story GIF cancellation stops raster work immediately', async () => {
  const control = new AbortController();
  control.abort();
  await assert.rejects(
    storyGif(story, () => assert.fail('rasterized after abort'), { signal: control.signal }),
    /abort/i,
  );
});
test('CLI patch to JSON, SVG and offline HTML', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'hunkflip-board-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (...a) => execFileSync(process.execPath, ['cli.js', ...a], { encoding: 'utf8' });
  const json = join(dir, 'multi.json'),
    html = join(dir, 'multi.html');
  run('--patch', 'examples/change.diff', '--all', '--title', 'Example', '-o', json);
  assert.equal(JSON.parse(readFileSync(json)).scenes.length, 2);
  assert.match(run('--story', json), /menu\.css/);
  run('--story', json, '-o', html);
  assert.match(readFileSync(html, 'utf8'), /id="transcript"/);
  assert.equal(readFileSync('examples/story.svg', 'utf8').trim(), renderStory(story));
});
