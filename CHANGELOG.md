# Hunkflip release notes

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
