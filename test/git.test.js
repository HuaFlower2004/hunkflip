import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

test('root commit, regular commit, staged hunk and file pair agree', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'hunkflip-test-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const run = (bin, ...args) =>
    execFileSync(bin, args, { cwd, encoding: 'utf8', windowsHide: true });
  const git = (...args) => run('git', ...args);
  const cli = (...args) => run(process.execPath, resolve('cli.js'), ...args);
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Example');
  git('config', 'user.email', 'example@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('config', 'core.autocrlf', 'false');
  git('config', 'core.hooksPath', join(cwd, 'hooks-disabled'));
  const name = '测试 example.js';
  writeFileSync(join(cwd, name), 'const a = 1\n');
  git('add', name);
  git('commit', '-qm', 'created');
  assert.match(cli('--commit', 'HEAD', '--list'), /测试 example\.js/);
  writeFileSync(join(cwd, 'before.js'), 'const a = 1\n');
  writeFileSync(join(cwd, name), 'const a = 2\n');
  git('add', name);
  const staged = cli('--staged');
  assert.equal(staged, cli('before.js', name));
  git('commit', '-qm', 'changed');
  assert.equal(staged, cli('--commit', 'HEAD', '--context', '0'));
});
