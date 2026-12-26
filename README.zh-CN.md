# Hunkflip

**把一次 Git 改动变成能放进 README 的动图。** 粘贴补丁，选中一段改动，就能导出循环播放的 SVG 或 GIF，也可以拖动时间轴保存 PNG。

**[中文演示](https://huaflower2004.github.io/hunkflip/?lang=zh)** · [下载](https://github.com/HuaFlower2004/hunkflip/releases/latest) · [English](README.md) · [示例补丁](examples/change.diff) · [SVG 动画](examples/change.svg) · [编辑器截图](docs/studio.png)

**[安装 Codex](https://huaflower2004.github.io/hunkflip/?lang=zh&install=codex)** · **[安装 Claude Code](https://huaflower2004.github.io/hunkflip/?lang=zh&install=claude)** · [Plugin ZIP](https://github.com/HuaFlower2004/hunkflip/releases/download/v0.3.1/hunkflip-plugin-0.3.1.zip) · [隐私](PRIVACY.md) · [视频与可复现实例](https://huaflower2004.github.io/hunkflip/walkthrough/)

![三个片段的分镜演示](docs/tour.gif)

### 添加到编程助手

每个仓库单独提供一个自建市场。需要支持插件命令的客户端、Git 和 Node.js 20+。安装前请核对来源。**仅运行所用客户端对应的两条命令。** 安装会让客户端按需启动本机只读 MCP 服务，无需额外运行 npm install。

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

打开新会话试试以下请求。

```text
Codex   $hunkflip:animate-diff 把这段 Git 改动做成可放进 README 的动画和分镜。
Claude  /hunkflip:animate-diff 把这段 Git 改动做成可放进 README 的动画和分镜。
```

检查 Git 补丁和动画尺寸。SVG 文本会包含代码，写入文件可用插件内置的命令行。 可用工具为 `inspect_patch` · `plan_animation`。

[安装、离线使用与卸载说明](PLUGIN.md) · [界面与插件更新](CHANGELOG.md)

按 `Ctrl+K` 或 `⌘K` 搜索操作。代码编辑器增加同步行号，时间轴可直接跳到修改前、过渡或修改后。 可切换深浅主题。已安装的助手可能将工具参数与结果传给自身服务，请先移除敏感数据。

## 把多文件改动做成分镜

打开“分镜”，加入当前代码或补丁中的全部片段，调整顺序、字幕、每段时长和主题。保存 JSON 可继续编辑，选择 HTML 播放器可以用键盘跳转章节、打印前后源码对照。SVG 无脚本循环播放，GIF 导出途中可取消。

```sh
node cli.js --patch examples/change.diff --all --title "两处改动" -o story.html
node cli.js --commit HEAD --all --rows 18 -o chapters.json
node cli.js --story examples/story.json --theme cove -o sequence.svg
```

[三章节动画](examples/story.svg) · [可编辑分镜](examples/story.json)

长片段会按编辑区块分页，保留两版代码各自的行序。单行过宽时仍需先手动调整。每份分镜支持 1–24 个章节，总计最多 16,000 条动画轨迹。`--rows` 可设 3–26；单段时长可设 2–12 整秒。GIF 编码只保留上一帧索引、取色样本和压缩输出，无需同时保存全部原始画面。

JSON、HTML、SVG 和 GIF 都会暴露代码，JSON 和 HTML 可能包含完整片段。程序不会自动扫描密钥，分享前请逐章检查。草稿不会自动上传或保存。

**开发者入口**　[TypeScript 用例](scripts/api-example.mts) · [版本说明](CHANGELOG.md)。在源码目录运行 `npm test` 验证核心功能。运行 `npm ci --ignore-scripts` 安装锁定的开发工具，再用 `npm run test:types` 和 `npm run test:browser` 检查类型与离线交互。后者需要 Chrome。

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
