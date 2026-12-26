#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { plan, render, parsePatch, snippets } from './src/core.js';
import { compose, compileStory, renderStory, storyHTML } from './src/story.js';

const usage = `Hunkflip · animate a change as a standalone SVG

  hunkflip --demo -o demo.svg
  hunkflip before.js after.js -o change.svg
  hunkflip --patch edits.diff --list
  git diff | hunkflip --patch - --hunk 2 -o patch.svg
  hunkflip --staged -o staged.svg
  hunkflip --commit HEAD --list
  hunkflip --commit HEAD --context 2 --hunk 1 -o commit.svg
  hunkflip --patch change.diff --all --title "Refactor" -o review.html
  hunkflip --commit HEAD --all --rows 18 -o chapters.json
  hunkflip --story chapters.json -o sequence.svg

  --theme iris|cove|ember|ink  --seconds 2..12  --name label
  --hunk 1  --list  --out/-o file.svg (default: stdout)
  Use docs/index.html for the offline GIF and PNG studio.`;

function main() {
  const options = Object.fromEntries(
    [
      'patch',
      'commit',
      'context',
      'name',
      'theme',
      'hunk',
      'seconds',
      'story',
      'title',
      'rows',
    ].map((k) => [k, { type: 'string' }]),
  );
  for (const key of ['demo', 'staged', 'list', 'help', 'all']) options[key] = { type: 'boolean' };
  options.out = { type: 'string', short: 'o' };
  const { values: v, positionals: files } = parseArgs({ options, allowPositionals: true });
  if (v.help || !process.argv.slice(2).length) return console.log(usage);
  if (
    [
      v.demo,
      v.staged,
      v.patch !== undefined,
      v.commit !== undefined,
      v.story !== undefined,
      files.length > 0,
    ].filter(Boolean).length !== 1
  )
    throw Error('Choose one input mode. See --help.');
  const read = (path) => readFileSync(path === '-' ? 0 : path, 'utf8');
  let hunks, manifest;
  if (v.story !== undefined) {
    manifest = JSON.parse(read(v.story).replace(/^\uFEFF/, ''));
    compileStory(manifest);
    hunks = manifest.scenes;
  } else if (v.demo) hunks = snippets;
  else if (v.staged || v.commit !== undefined || v.patch !== undefined) {
    const context = Number(v.context ?? 3);
    if (!Number.isInteger(context) || context < 0 || context > 12)
      throw Error('--context must be 0..12.');
    const git = (...args) =>
      execFileSync('git', ['--no-pager', '-c', 'core.quotePath=false', ...args], {
        encoding: 'utf8',
        maxBuffer: 8_000_000,
        windowsHide: true,
        env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' },
      });
    const flags = [
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      '--no-relative',
      '--unified=' + context,
    ];
    let text;
    if (v.staged) text = git('diff', '--cached', ...flags, '--');
    else if (v.commit !== undefined) {
      const hash = git('rev-parse', '--verify', '--end-of-options', v.commit + '^{commit}').trim();
      text = git('diff-tree', '--root', '--no-commit-id', '-r', '-p', ...flags, hash, '--');
    } else text = read(v.patch);
    hunks = parsePatch(text, { recordOps: v.all });
  } else {
    if (files.length !== 2) throw Error('Supply two paths: before and after.');
    hunks = [
      { name: files[1].split(/[\\/]/).at(-1), before: read(files[0]), after: read(files[1]) },
    ];
  }
  if (v.list)
    return hunks.forEach((h, i) =>
      console.log(i + 1, JSON.stringify(h.name), h.to == null ? '' : '+' + h.to),
    );
  if (v.all || manifest) {
    if (v.hunk || v.name)
      throw Error('Use --title for storyboards. --hunk selects just one scene.');
    if (!manifest)
      manifest = compose(hunks, {
        title: v.title,
        theme: v.theme,
        seconds: Number(v.seconds ?? 4),
        rows: Number(v.rows ?? 18),
      });
    else {
      if (v.title) manifest.title = v.title;
      if (v.theme) manifest.theme = v.theme;
      if (v.seconds !== undefined)
        for (const scene of manifest.scenes) scene.seconds = Number(v.seconds);
    }
    const story = compileStory(manifest);
    if (!v.out || v.out === '-') return console.log(renderStory(story));
    const result = /\.svg$/i.test(v.out)
      ? renderStory(story)
      : /\.html?$/i.test(v.out)
        ? storyHTML(story)
        : /\.json$/i.test(v.out)
          ? JSON.stringify(manifest, null, 2)
          : null;
    if (!result) throw Error('Use .svg, .html or .json for storyboard output.');
    writeFileSync(v.out, result + '\n');
    return;
  }
  const index = Number(v.hunk ?? 1);
  if (!Number.isInteger(index) || !hunks[index - 1]) throw Error('No such hunk. Use --list.');
  if (hunks.length > 1 && !v.hunk && !v.demo)
    console.error('Rendering the first of ' + hunks.length + ' hunks. See --list.');
  const part = hunks[index - 1];
  const svg = render(plan({ ...part, name: v.name ?? part.name }), {
    theme: v.theme,
    seconds: v.seconds === undefined ? 5 : Number(v.seconds),
  });
  if (!v.out || v.out === '-') return console.log(svg);
  if (!/\.svg$/i.test(v.out)) throw Error('Expected an .svg output path.');
  writeFileSync(v.out, svg + '\n');
}
try {
  main();
} catch (err) {
  console.error('hunkflip:', err.message);
  process.exitCode = 1;
}
