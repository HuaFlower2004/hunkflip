# Hunkflip

**把一次 Git 改动变成能放进 README 的动图。** 粘贴补丁，选中一段改动，就能导出循环播放的 SVG 或 GIF，也可以拖动时间轴保存 PNG。

**[中文演示](https://huaflower2004.github.io/hunkflip/?lang=zh)** · [下载](https://github.com/HuaFlower2004/hunkflip/releases/latest) · [English](README.md) · [示例补丁](examples/change.diff) · [SVG 动画](examples/change.svg) · [编辑器截图](docs/studio.png)

![把两次串行请求改成 Promise.all 并发请求](docs/demo.gif)

## 半分钟上手

**网页**　用 GitHub 文件页的 Download raw file 下载 [index.html](docs/index.html)，双击打开，右上角切换中文。选一个示例，粘贴两段代码，或者切换到 Git diff 打开补丁。所有功能都在这一个文件里。

**命令行**　在仓库根目录使用 Node.js 20 或更高版本，生成 SVG 无需安装依赖、浏览器或 FFmpeg。

```sh
node cli.js --demo -o demo.svg
node cli.js --patch examples/change.diff --list
node cli.js --patch examples/change.diff --hunk 2 --theme cove -o menu.svg
```

将文件和 README 放在一起，写入 `![重构过程](demo.svg)`。图片平台如果过滤 SVG 动画样式，可以在网页导出 GIF。上面的示例就是网页直接生成的。

## 用自己的提交制作动画

在本项目里运行 `npm install -g .`，然后切换到目标 Git 仓库。

```sh
hunkflip --commit HEAD --list
hunkflip --commit HEAD --context 2 --hunk 1 -o change.svg
hunkflip --staged --theme ember --seconds 7 -o staged.svg
git diff --no-color | hunkflip --patch - --name handler.ts -o change.svg
hunkflip old.py new.py -o rewrite.svg
```

| 参数 | 用途 |
| --- | --- |
| `--list` 和 `--hunk N` | 列出所有文件的改动片段，编号从 1 开始，默认取第一段。 |
| `--commit REV` 和 `--staged` | 读取非合并提交或暂存区。`--context 0..12` 控制上下文行数，默认 3。 |
| `--patch FILE` | 读取统一格式补丁，`-` 表示标准输入。 |
| `--name` | 自定义动画中的文件名。 |
| `--seconds` 和 `--theme` | 循环时长 2–12 秒。主题有 `iris`、`cove`、`ember`、`ink`。 |
| `-o FILE.svg` | 写入或覆盖 SVG，省略时输出到终端。 |

脚本可以直接调用 `src/core.js` 中的 `parsePatch`、`plan`、`render`。渲染器先找出前后两版代码中的公共词元，再按位置匹配移动的标识符。SVG 用 CSS 关键帧播放。GIF 在浏览器本地编码，只更新变化区域。

## 适用范围

- 每侧最多 26 行、110 个显示列、1,400 个词元。补丁上限为 400 万个 JavaScript 字符串单元。片段太长时先减少上下文。
- 制表符展开为四个空格。高亮和字宽是近似值，复杂表情、双向文字、纯空白改动、合并差异和二进制补丁不适合这里的展示方式。
- 网页不上传代码。**动画包含前后两个版本**，分享前请检查完整内容。即使 SVG 某帧不可见，源码依然可读。

## 开发

运行 `npm test` 测试，包括真实临时 Git 仓库的集成测试。修改 `src/` 后运行 `npm run build` 更新网页和示例 SVG。详见[贡献说明](CONTRIBUTING.md)。使用 [MIT 许可证](LICENSE)。
