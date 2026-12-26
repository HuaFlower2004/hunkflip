# Hunkflip

**Turn a Git diff into a looping code animation.** Paste a patch, pick a hunk, and export an animated SVG or GIF for your README, PR, or release notes.

**[Live demo](https://huaflower2004.github.io/hunkflip/)** · [Download](https://github.com/HuaFlower2004/hunkflip/releases/latest) · [简体中文](README.zh-CN.md) · [Example patch](examples/change.diff) · [Animated SVG](examples/change.svg) · [Studio screenshot](docs/studio.png)

**[Install for Codex](https://huaflower2004.github.io/hunkflip/?lang=en&install=codex)** · **[Install for Claude Code](https://huaflower2004.github.io/hunkflip/?lang=en&install=claude)** · [Plugin ZIP](https://github.com/HuaFlower2004/hunkflip/releases/download/v0.3.1/hunkflip-plugin-0.3.1.zip) · [Privacy](PRIVACY.md) · [Walkthrough and reproducible cases](https://huaflower2004.github.io/hunkflip/walkthrough/)

![Storyboard playback and chapter editing](docs/tour.gif)

### Use with a coding assistant

This repository is an independent marketplace for one plugin. Use a plugin-enabled client with Git and Node.js 20+ on PATH. Review the source, then run only the two commands for your client. The host may start the bundled read-only MCP process. No extra npm install is needed.

#### Codex CLI

```sh
codex plugin marketplace add https://github.com/HuaFlower2004/hunkflip.git
codex plugin add hunkflip@odk-hunkflip
```

#### Claude Code

```sh
claude plugin marketplace add https://github.com/HuaFlower2004/hunkflip.git
claude plugin install hunkflip@odk-hunkflip
```

Start a new chat and try the matching command.

```text
Codex   $hunkflip:animate-diff Turn this patch into a short animated SVG and a reviewable storyboard.
Claude  /hunkflip:animate-diff Turn this patch into a short animated SVG and a reviewable storyboard.
```

Plan animations and inspect a unified patch. Generating an SVG string includes source code. Use the bundled CLI when writing an animation to a file. Available tools include `inspect_patch` · `plan_animation`.

[Setup, offline install and removal](PLUGIN.md) · [Release notes](CHANGELOG.md)

Press `Ctrl+K` or `⌘K` for quick actions. Use synchronized line numbers and jump straight to Before, Transition or After on the preview timeline. Light and dark themes are available. The host may send tool arguments and replies to its service. Remove sensitive data first.

## Make a multi-file storyboard

Open **Storyboard** in the studio. Add the current snippets or every hunk of a patch. Reorder scenes, write captions, adjust duration, then save a manifest to reopen later. Choose **HTML player** for a keyboard-operable player with a printable before/after transcript. SVG loops without JavaScript. GIF export can be cancelled.

```sh
node cli.js --patch examples/change.diff --all --title "Two edits" -o story.html
node cli.js --commit HEAD --all --rows 18 -o chapters.json
node cli.js --story examples/story.json --theme cove -o sequence.svg
```

[Three-scene example](examples/story.svg) · [Editable manifest](examples/story.json)

The storyboard paginates long hunks at aligned edit runs while keeping line order on each side. A single very wide line still needs manual editing. Each board allows 1–24 scenes and up to 16,000 animation tracks. `--rows` accepts 3–26. Durations are integer seconds between 2 and 12. Colors use one theme across the sequence. The GIF writer keeps a previous indexed frame, palette samples and compressed output instead of retaining a full stack of raw frames.

Treat JSON, HTML, SVG and GIF as source disclosures. JSON and HTML can contain the complete selected snippets. The animation has no secret scanner. Review every chapter before sharing. No draft is uploaded or saved automatically.

**For integrators** — [Typed API example](scripts/api-example.mts) · [Release notes](CHANGELOG.md). Core tests use `npm test`. In a source checkout, run `npm ci --ignore-scripts` to install pinned development tools. Run `npm run test:types` and `npm run test:browser` to check the public types and offline UI. Browser tests require Chrome.

## Try it in 30 seconds

**Browser** — Download [index.html](docs/index.html) using GitHub's **Download raw file** button, then open the saved file in a modern browser. Everything lives in that one file. Choose a sample, paste two snippets, or open a unified diff. Drag the timeline to capture a PNG.

**CLI** — From a checkout with Node.js 20+, run the following. No install step, browser, FFmpeg, or API key is needed for SVG.

```sh
node cli.js --demo -o demo.svg
node cli.js --patch examples/change.diff --list
node cli.js --patch examples/change.diff --hunk 2 --theme cove -o menu.svg
```

Put the output next to a README and embed it with `![Refactor](demo.svg)`. Use the GIF export when an image host strips SVG styles. The example above is a real export from the studio.

## From your own repo

To install from this local checkout, run `npm install -g .`. In the source repository you want to show, try any of these commands.

```sh
hunkflip --commit HEAD --list
hunkflip --commit HEAD --context 2 --hunk 1 -o change.svg
hunkflip --staged --theme ember --seconds 7 -o staged.svg
git diff --no-color | hunkflip --patch - --name handler.ts -o change.svg
hunkflip old.py new.py -o rewrite.svg
```

| Control | Behavior |
| --- | --- |
| `--list` / `--hunk N` | Enumerate hunks across files, then choose a one-based index. Defaults to the first. |
| `--commit REV` / `--staged` | Read a single non-merge commit or the Git index. `--context 0..12` defaults to 3. |
| `--patch FILE` | Read a unified patch. Use `-` for stdin. |
| `--name` | Override the filename on the card. |
| `--seconds` / `--theme` | A 2–12 second loop. Palettes are `iris`, `cove`, `ember` and `ink`. |
| `-o FILE.svg` | Write or replace a file. Omit for stdout. |

## Use it in a script

```js
import { parsePatch, plan, render } from './src/core.js';
import { readFileSync, writeFileSync } from 'node:fs';

const [first] = parsePatch(readFileSync('examples/change.diff', 'utf8'));
const scene = plan(first);
writeFileSync('loop.svg', render(scene, { theme: 'ink', seconds: 4 }));
writeFileSync('after.svg', render(scene, { time: 0.6 }));
```

The planner aligns tokens with a longest common subsequence, then pairs moved identifiers by proximity. It renders vector text and CSS keyframes. GIF export renders the same plan to a local canvas, builds one palette and encodes changed rectangles. The SVG honors reduced motion by keeping the first frame visible.

## Limits and privacy

- Designed for a focused change of up to 26 rows, 110 display columns and 1,400 tokens per side. Reduce Git context for a long hunk. The patch parser accepts ordinary unified text diffs up to 4 million JS string units.
- Tabs expand to four spaces. Highlighting and glyph widths are approximate. Complex emoji, bidirectional text, whitespace-only changes, merge diffs and binary patches are poor fits.
- The studio does not upload snippets. **Both versions of your code are in the animation.** Review the whole loop before sharing it. An SVG contains readable text even on hidden frames.

## Development

```sh
npm test
npm run build
```

Edit `src/`. The build refreshes `docs/index.html` and `examples/change.svg`. The tests include a real temporary Git repository. See [contributing](CONTRIBUTING.md). [MIT](LICENSE).
