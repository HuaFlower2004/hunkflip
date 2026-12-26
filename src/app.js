const $ = (id) => document.getElementById(id);
let theme = 'iris',
  patchMode = false,
  hunks = [],
  current,
  busy = false;
let zh = false,
  time = 0,
  last = 0,
  anims = [],
  snippetName = snippets[0].name;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let running = !reduced;
const say = (en, cn) => (zh ? cn : en);
const length = () => +$('duration').value;
const info = (text) => {
  $('notice').textContent = text;
};
const trio = ['png', 'gif', 'svg'];

function translate() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-zh]').forEach((el) => {
    el.dataset.en ??= el.textContent;
    el.textContent = say(el.dataset.en, el.dataset.zh);
  });
  $('lang').textContent = say('中文', 'EN');
  info('');
}
$('lang').onclick = () => {
  zh = !zh;
  translate();
  if (!current) {
    if (patchMode) patchInput();
    else preview();
  }
};
$('cli').onclick = () => $('usage').showModal();
function controls() {
  trio.forEach((id) => ($(id).disabled = busy || !current));
  $('seek').disabled = $('play').disabled = !current;
  $('playIcon').setAttribute('d', running ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2v16l13-8z');
}
function showFrame() {
  const focus = phase(time);
  for (const b of document.querySelectorAll('.jumpCuts button')) {
    const active =
      +b.dataset.phase === 0.1
        ? focus === 0
        : +b.dataset.phase === 0.6
          ? focus === 1
          : focus !== 0 && focus !== 1;
    if (b.getAttribute('aria-pressed') !== String(active))
      b.setAttribute('aria-pressed', String(active));
  }
  $('seek').value = time * 1000;
  $('seek').style.setProperty('--p', time * 100 + '%');
  $('position').textContent = (time * length()).toFixed(1) + 's';
  if (anims.length)
    anims.forEach((a) => {
      a.currentTime = time * length() * 1000;
    });
  else if (current) $('screen').innerHTML = render(current, { theme, time });
}
function tick(stamp) {
  if (running && current && !document.hidden) {
    time = (time + Math.min(80, stamp - last) / (1000 * length())) % 1;
    showFrame();
  }
  last = stamp;
  requestAnimationFrame(tick);
}
function preview() {
  for (const key of ['before', 'after']) {
    const input = $(key),
      gutter = $(key + 'Lines');
    const count = Math.min(500, input.value.split('\n', 501).length);
    if (gutter.dataset.count !== String(count)) {
      gutter.textContent = Array.from({ length: count }, (_, i) => String(i + 1)).join('\n');
      gutter.dataset.count = count;
    }
    input.onscroll = () => {
      gutter.scrollTop = input.scrollTop;
    };
    gutter.scrollTop = input.scrollTop;
  }
  anims = [];
  if (!busy) info('');
  try {
    const item = patchMode
      ? hunks[+$('hunks').value]
      : { before: $('before').value, after: $('after').value };
    if (!item)
      throw Error(say('Paste a unified diff with @@ headers.', '请粘贴包含 @@ 行的统一差异补丁。'));
    current = plan({ ...item, name: $('name').value || 'snippet' });
    $('dims').textContent = current.width + ' × ' + current.height;
    $('screen').hidden = false;
    $('screen').innerHTML = render(current, { theme, seconds: length() });
    anims = $('screen').getAnimations({ subtree: true });
    for (const a of anims) a.pause();
    $('error').hidden = true;
    showFrame();
  } catch (e) {
    fail(e);
  }
  controls();
}
const translations = {
  'Patch too large. Select one file first.': '补丁太大，请先选取一个文件。',
  'Incomplete hunk. Keep context spaces.': '片段不完整，请保留上下文行首的空格。',
  'Hunk line counts are inconsistent.': '片段行数与标记不一致。',
  'Incomplete hunk. Copy all the lines after @@.': '片段不完整，请复制 @@ 后的所有行。',
  'No unified text hunks found. Try git diff -U3.': '没有识别出补丁，请尝试 git diff -U3。',
  'Use a shorter snippet (10,000 characters or fewer).': '请使用不超过一万个字符的代码片段。',
  'Choose a smaller hunk (max 110 columns, 26 rows, 1,400 tokens).':
    '片段太长，最多支持 110 列、26 行和 1,400 个词元。',
  'Add some code to preview.': '在编辑器里输入代码即可预览。',
};
function fail(e) {
  current = null;
  $('screen').hidden = true;
  $('screen').replaceChildren();
  $('dims').textContent = '';
  $('error').textContent = zh ? translations[e.message] || e.message : e.message;
  $('error').hidden = false;
  controls();
}
function useHunk() {
  $('name').value = hunks[+$('hunks').value]?.name || '';
  preview();
}
function patchInput() {
  $('hunks').replaceChildren();
  hunks = [];
  try {
    hunks = parsePatch($('unified').value, { recordOps: true });
    hunks.forEach((h, i) => $('hunks').add(new Option(i + 1 + '  ·  ' + h.name + '  +' + h.to, i)));
    useHunk();
  } catch (e) {
    fail(e);
  }
  $('split').disabled = !hunks.length;
}
function mode(diff) {
  if (!patchMode && diff) snippetName = $('name').value;
  if (patchMode && !diff) $('name').value = snippetName;
  patchMode = diff;
  $('snippets').hidden = diff;
  $('patch').hidden = !diff;
  $('snips').setAttribute('aria-pressed', !diff);
  $('diff').setAttribute('aria-pressed', diff);
  if (diff) patchInput();
  else preview();
}
function fill(item) {
  snippetName = item.name;
  const index = snippets.indexOf(item);
  $('sample').value = index === -1 ? 'custom' : String(index);
  for (const k of ['before', 'after', 'name']) $(k).value = item[k];
  mode(false);
}
$('snips').onclick = () => mode(false);
$('diff').onclick = () => mode(true);
$('unified').oninput = patchInput;
$('load').onclick = () => $('file').click();
$('file').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  if (file.size > 4_000_000)
    return info(say('Pick a file below 4 MB.', '请选择小于 4 MB 的补丁。'));
  $('unified').value = await file.text();
  patchInput();
};
$('split').onclick = () => fill(hunks[+$('hunks').value]);
$('hunks').onchange = useHunk;
$('sample').onchange = (e) => {
  fill(snippets[+e.target.value]);
};
$('swap').onclick = () => {
  const a = $('before'),
    b = $('after');
  [a.value, b.value] = [b.value, a.value];
  $('sample').value = 'custom';
  preview();
};
$('clear').onclick = () => {
  fill({ before: '', after: '', name: '' });
  $('before').focus();
};
for (const k of ['name', 'before', 'after', 'duration'])
  $(k).oninput = () => {
    if (!patchMode && k !== 'duration') $('sample').value = 'custom';
    preview();
  };
$('play').onclick = () => {
  running = !running;
  controls();
};
$('seek').oninput = (e) => {
  running = false;
  time = e.target.value / 1000;
  controls();
  showFrame();
};
for (const [id, colors] of Object.entries(themes)) {
  const button = document.createElement('button');
  button.style.background = 'linear-gradient(135deg,' + colors.slice(0, 3).join(',') + ')';
  button.title = id;
  button.setAttribute('aria-label', id);
  button.setAttribute('aria-pressed', id === theme);
  button.onclick = () => {
    theme = id;
    for (const b of $('palette').children) b.setAttribute('aria-pressed', b === button);
    preview();
  };
  $('palette').append(button);
}

function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function raster(svg, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    await image.decode();
    ctx.drawImage(image, 0, 0, width, height);
  } finally {
    URL.revokeObjectURL(image.src);
  }
  return ctx;
}

async function save(kind) {
  const p = current,
    settings = { theme, seconds: length() };
  const frame = (time) => render(p, { ...settings, time });
  busy = true;
  controls();
  try {
    const name =
      (p.name
        .split(/[\\/]/)
        .at(-1)
        .replace(/[^\p{L}\d._-]/gu, '_') || 'change') +
      '.' +
      kind;
    let blob;
    if (kind === 'svg') blob = new Blob([render(p, settings)], { type: 'image/svg+xml' });
    else if (kind === 'png') {
      const ctx = await raster(frame(time), p.width, p.height);
      blob = await new Promise((resolve) => ctx.canvas.toBlob(resolve));
    } else {
      const data = await animateGif(
        settings.seconds,
        (t) => raster(frame(t), 900, Math.round(p.height * 0.75)),
        (pct) => info(say('Encoding locally… ', '本地编码中… ') + pct + '%'),
      );
      blob = new Blob([data], { type: 'image/gif' });
    }
    download(blob, name);
    info(name + '  ·  ' + (blob.size / 1024).toFixed(1) + ' KB');
  } catch (e) {
    info(say('Export failed. ', '导出失败。') + e.message);
  } finally {
    busy = false;
    controls();
  }
}
for (const kind of trio) $(kind).onclick = () => save(kind);
for (const b of document.querySelectorAll('.jumpCuts button'))
  b.onclick = () => {
    if (!current) return;
    running = false;
    time = +b.dataset.phase;
    controls();
    showFrame();
  };
$('unified').value =
  '--- a/hello.py\n+++ b/hello.py\n@@ -1,2 +1,2 @@\n def hello(name):\n-    print(name)\n+    print(f"Hello, {name}!")';
fill(snippets[0]);
if (new URLSearchParams(location.search).get('lang') === 'zh') $('lang').click();
requestAnimationFrame(tick);
