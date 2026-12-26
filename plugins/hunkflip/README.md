# Hunkflip for Codex and Claude Code

Turn a Git hunk or two snippets into an animated SVG. Offline GIF and PNG studio included.

The plugin provides a skill, local MCP tools and a bundled CLI. Node.js 20 or newer must be available on PATH. There is no package installation step, no background hook and no account sign-in at startup.

Try asking “Turn this patch into a short animated SVG and a reviewable storyboard.” in an enabled session. For Claude Code, use `/hunkflip:animate-diff`. In Codex, select the plugin skill from the skills menu.

Run `node cli.js --demo` inside this folder to see a synthetic result.

[Source and full documentation](https://github.com/HuaFlower2004/hunkflip) · [Offline studio](docs/index.html) · [Privacy](PRIVACY.md)

```text
/plugin install hunkflip --marketplace HuaFlower2004/hunkflip
```
