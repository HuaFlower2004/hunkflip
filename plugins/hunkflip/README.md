# Hunkflip for Codex and Claude Code

Turn a unified diff into a storyboard, count edits and preview an animated SVG from two snippets. The tools inspect text without applying patches or executing code. SVG output is optional and contains both versions of the code. The bundled CLI can write a requested artifact locally. Keep each preview within the line and width limits.

Paste a unified diff to list its hunks or two short snippets for a transition plan. Ask for SVG explicitly when both versions can be shared. The MCP tools do not save files.

The plugin provides a skill, local MCP tools and a bundled CLI. Node.js 20 or newer must be available on PATH. There is no package installation step, no background hook and no account sign-in at startup.

Try asking “Turn this patch into a short animated SVG and a reviewable storyboard.” in an enabled session. For Claude Code, use `/hunkflip:animate-diff`. In Codex, select the plugin skill from the skills menu.

Inspect a [recorded walkthrough](https://huaflower2004.github.io/hunkflip/walkthrough/) or open the static demo to try a synthetic example.

The tools work locally. Your host may send arguments and results to its service. Remove sensitive data before sharing inputs. [Support](https://huaflower2004.github.io/hunkflip/support/) · [Software terms](https://huaflower2004.github.io/hunkflip/terms/)

[Source and full documentation](https://github.com/HuaFlower2004/hunkflip) · [Offline studio](docs/index.html) · [Privacy](PRIVACY.md)

```text
/plugin install hunkflip --marketplace HuaFlower2004/hunkflip
```
