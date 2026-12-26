import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, parsePatch, render, snippets, phase } from '../src/core.js';
import { encodeGif } from '../src/gif.js';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

test('unified hunk boundaries respect line counts and CRLF', () => {
  const text = readFileSync('examples/change.diff', 'utf8');
  const h = parsePatch(text.replaceAll('\n', '\r\n'));
  assert.equal(h.length, 2);
  assert.deepEqual({ ...h[0] }, { ...snippets[0], from: 1, to: 1 });
  assert.equal(h[1].name, 'menu.css');
});
test('creation, deletion, quoted paths, hunk-like code, no final newline', () => {
  const diff =
    '--- /dev/null\n+++ "b/\\346\\265\\213.txt"\n@@ -0,0 +1 @@\n+++ 5\n\\ No newline at end of file\n' +
    '--- a/old\n+++ /dev/null\n@@ -1 +0,0 @@\n--- old\n';
  const [a, b] = parsePatch(diff);
  assert.equal(a.name, '测.txt');
  assert.equal(a.after, '++ 5');
  assert.equal(b.name, 'old');
  assert.equal(b.before, '-- old');
  assert.equal(b.after, '');
});
test('reject malformed or oversized input', () => {
  assert.throws(() => parsePatch('@@ -1 +1 @@\n-one'), /Incomplete/);
  assert.throws(() => parsePatch('junk'), /No unified/);
  assert.throws(() => plan({ before: '你'.repeat(56), after: '' }), /smaller/);
  assert.throws(() => render(plan(snippets[0]), { theme: 'constructor' }), /theme/);
  assert.throws(() => render(plan(snippets[0]), { seconds: NaN }), /Duration/);
});
test('movement is one-to-one and counts unchanged lines once', () => {
  const p = plan(snippets[0]);
  assert.equal(p.added, 4);
  assert.equal(p.removed, 2);
  const call = p.tracks.find((t) => t.start?.word === 'getPosts');
  assert.equal(call.end.row, 3);
  const targets = p.tracks.map((t) => t.end).filter(Boolean);
  assert.equal(targets.length, new Set(targets).size);
  assert.deepEqual([0, 0.2, 0.5, 0.75, 1].map(phase), [0, 0, 1, 1, 0]);
});
test('safe XML and deterministic static and animated output', () => {
  const p = plan({
    name: '</title><script>',
    before: 'a < b && b',
    after: '// <script>"你好"</script>',
  });
  const svg = render(p);
  assert.doesNotMatch(svg, /<script>/);
  assert.match(svg, /&lt;script&gt;/);
  assert.match(svg, /@keyframes/);
  assert.doesNotMatch(render(p, { time: 0.5 }), /@keyframes/);
  assert.equal(render(p), svg);
});
test('CLI pipe, hunk index and demo', () => {
  const run = (args, input) =>
    execFileSync(process.execPath, ['cli.js', ...args], { encoding: 'utf8', input });
  assert.match(
    run(['--patch', '-', '--hunk', '2'], readFileSync('examples/change.diff')),
    /menu.css/,
  );
  assert.equal(run(['--demo']).trim(), readFileSync('examples/change.svg', 'utf8').trim());
});
test('GIF loop extension and disposal including unchanged pixels', () => {
  const rgba = new Uint8Array(40);
  rgba.fill(255);
  const data = encodeGif(5, 2, [
    { rgba, delay: 5 },
    { rgba, delay: 20 },
  ]);
  assert.equal(Buffer.from(data.slice(0, 6)).toString(), 'GIF89a');
  assert.equal(data.at(-1), 59);
  assert.match(Buffer.from(data).toString('latin1'), /NETSCAPE2.0/);
});
