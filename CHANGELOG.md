# Hunkflip release notes

## 0.3.1

Run `node scripts/walkthrough.mjs` in a checkout to replay five local MCP calls and three unsupported-operation checks on synthetic data. [Watch and inspect the examples](https://huaflower2004.github.io/hunkflip/walkthrough/). This release adds clearer installation fallback guidance, support and software terms links, and local data retention details. The server exposes the same tools as 0.3.0.

新增可离线复现的 MCP 示例、操作边界检查和带字幕的视频，补齐支持入口、使用许可、数据保留说明与独立技能安装指引。

## 0.3.0

Install the plugin from this repository in Codex or Claude Code. The package includes a dedicated skill, 2 read-only local MCP tools and a CLI fallback. [Installation guide](PLUGIN.md)

Use synchronized line numbers and jump straight to Before, Transition or After on the preview timeline. Switch color schemes, search commands with Ctrl+K or ⌘K, and copy the installation steps from the interface.

### 中文更新

新增双客户端独立插件市场、只读 MCP 工具、安装面板、深浅主题和快捷操作。代码编辑器增加同步行号，时间轴可直接跳到修改前、过渡或修改后。

## 0.2.0

Build a multi-file story from a single patch. Reorder up to 24 chapters, adjust captions and timing, and export an editable manifest, standalone SVG, GIF or a keyboard-controlled HTML player.

Animation tracks share a timeline and use scene-scoped SVG definitions. Long edits are paginated without reordering the source on either side. A narrow single line can still exceed the display budget if it contains wide glyphs.

### Turn a patch into an editable storyboard

```sh
node cli.js --patch examples/change.diff --all -o review.html
```

Review both versions of every scene before sharing a GIF, SVG, HTML or JSON file. Hidden frames can contain readable source.

The Node.js 20+ CLI and browser app have no runtime packages. Type declarations and an [executable TypeScript example](scripts/api-example.mts) cover the public surface. CI runs unit and integration tests on Windows and Linux and checks the generated page in headless Chrome.

### 中文更新

一次导入多文件补丁，编辑章节、字幕和节奏，导出 JSON 分镜、SVG、GIF 或带源码对照的独立 HTML 播放器。

[中文文档](README.zh-CN.md) · [English](README.md)
