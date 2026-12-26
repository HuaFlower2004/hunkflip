// Drafts are held in memory. Only explicit exports create files.
let model = compose([]),
  movie = null,
  playhead = 0,
  playing = false,
  selectedScene = -1;
let animations = [],
  lastFrame = 0,
  exportTask;
const boardInfo = (value) => {
  $('boardInfo').textContent = value;
};
function selectScene(index) {
  selectedScene = index;
  const scene = model.scenes[index];
  $('caption').value = scene.caption;
  $('sceneDuration').value = scene.seconds;
  for (const [i, row] of [...$('chapters').children].entries()) {
    row.firstChild.setAttribute('aria-pressed', i === index);
  }
}
function seekStory(at) {
  if (!movie) return;
  playhead = Math.max(0, Math.min(movie.total, at));
  const frame = sceneAt(movie, playhead);
  if (frame.scene.index !== selectedScene) selectScene(frame.scene.index);
  $('storyTime').value = playhead;
  $('elapsed').textContent = playhead.toFixed(1) + ' / ' + movie.total + ' s';
  $('storyPlay').textContent = playing ? 'Ⅱ' : '▶';
  for (const animation of animations)
    animation.currentTime = Math.min(playhead, movie.total - 0.0001) * 1000;
  if (!animations.length) $('boardScreen').innerHTML = renderStory(movie, { at: playhead });
}
function animateBoard(stamp) {
  if (!$('board').open) return;
  if (playing && movie && !document.hidden)
    seekStory((playhead + Math.min(80, stamp - lastFrame) / 1000) % movie.total);
  lastFrame = stamp;
  requestAnimationFrame(animateBoard);
}
function mutate(callback, focus = selectedScene) {
  if (exportTask) return;
  const next = structuredClone(model);
  callback(next);
  try {
    showBoard(next, focus);
  } catch (e) {
    boardInfo(e.message);
  }
}
function chapterButton(title, hint, action) {
  const button = document.createElement('button');
  button.textContent = title;
  button.title = hint;
  button.setAttribute('aria-label', hint);
  button.onclick = action;
  return button;
}
function showBoard(next, focus = 0) {
  const compiled = next.scenes.length ? compileStory(next) : null;
  const svg = compiled ? renderStory(compiled, { interactive: true }) : '';
  playing = false;
  model = next;
  movie = compiled;
  $('boardContent').hidden = !movie;
  $('totalScenes').textContent = movie ? model.scenes.length : '';
  $('storyTitle').value = model.title;
  $('storyTheme').value = model.theme;
  $('chapters').replaceChildren();
  $('boardScreen').replaceChildren();
  animations = [];
  selectedScene = -1;
  boardInfo(
    movie
      ? say('Edit captions, order and duration.', '点击片段，可编辑字幕、顺序与时长。')
      : say(
          'Add a snippet, import a manifest or try the sample.',
          '加入当前片段、导入分镜或打开示例。',
        ),
  );
  if (!movie) return;
  for (const [i, scene] of model.scenes.entries()) {
    const row = document.createElement('div');
    row.className = 'chapter';
    const label = i + 1 + '. ' + scene.name;
    const select = chapterButton(label, scene.caption, () => {
      playing = false;
      seekStory(movie.scenes[i].start + 0.001);
    });
    const move = (offset) =>
      mutate((m) => {
        const [value] = m.scenes.splice(i, 1);
        m.scenes.splice(i + offset, 0, value);
      }, i + offset);
    const up = chapterButton('↑', say('Move up', '上移'), () => move(-1));
    up.disabled = i === 0;
    const down = chapterButton('↓', say('Move down', '下移'), () => move(1));
    down.disabled = i === model.scenes.length - 1;
    const remove = chapterButton('×', say('Remove', '移除'), () =>
      mutate((m) => m.scenes.splice(i, 1), i),
    );
    row.append(select, up, down, remove);
    $('chapters').append(row);
  }
  $('boardScreen').style.setProperty('--content-height', movie.height - 90 + 'px');
  $('boardScreen').innerHTML = svg;
  animations = $('boardScreen').getAnimations({ subtree: true });
  animations.forEach((a) => a.pause());
  $('storyTime').max = movie.total;
  seekStory(movie.scenes[Math.max(0, Math.min(focus, movie.scenes.length - 1))].start + 0.001);
}
function addScenes(hunks) {
  try {
    const batch = compose(hunks, { title: model.title, theme, seconds: length() });
    mutate((m) => {
      if (!m.scenes.length) m.theme = theme;
      m.scenes.push(...batch.scenes);
    }, model.scenes.length);
  } catch (e) {
    boardInfo(e.message);
  }
}
$('openBoard').onclick = () => {
  $('board').showModal();
  $('addHunks').disabled = !patchMode || !hunks.length;
  $('addCurrent').disabled = patchMode ? !hunks.length : !($('before').value || $('after').value);
  showBoard(model, selectedScene);
  requestAnimationFrame(animateBoard);
};
$('board').onclose = () => {
  playing = false;
  exportTask?.abort();
  $('boardScreen').replaceChildren();
  animations = [];
};
$('addCurrent').onclick = () => {
  const data = patchMode
    ? hunks[+$('hunks').value]
    : { before: $('before').value, after: $('after').value };
  addScenes([{ ...data, name: $('name').value || 'snippet' }]);
};
$('addHunks').onclick = () => addScenes(hunks);
$('addExample').onclick = () => addScenes(snippets);
for (let n = 2; n <= 12; n++) $('sceneDuration').add(new Option(n + ' s', n));
for (const name of Object.keys(themes)) $('storyTheme').add(new Option(name, name));
$('storyTime').oninput = (e) => {
  playing = false;
  seekStory(+e.target.value);
};
$('storyPlay').onclick = () => {
  playing = !playing;
  seekStory(playhead);
};
$('storyTitle').onchange = (e) =>
  mutate((m) => (m.title = e.target.value.trim() || 'Code changes'));
$('storyTheme').onchange = (e) => mutate((m) => (m.theme = e.target.value));
$('sceneDuration').onchange = (e) =>
  mutate((m) => (m.scenes[selectedScene].seconds = +e.target.value));
$('caption').onfocus = () => {
  playing = false;
  seekStory(playhead);
};
$('caption').onchange = (e) =>
  mutate(
    (m) =>
      (m.scenes[selectedScene].caption = e.target.value.trim() || m.scenes[selectedScene].name),
  );
$('importStory').onclick = () => $('storyInput').click();
$('storyInput').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > storyboardLimits.bytes) throw Error('Manifest exceeds 1 MB.');
    const value = JSON.parse(await file.text());
    const story = compileStory(value);
    // Strip unknown fields on import so an export cannot accidentally carry hidden metadata.
    const scenes = story.scenes.map(({ name, before, after, caption, seconds }) => ({
      name,
      before,
      after,
      caption,
      seconds,
    }));
    showBoard({ title: story.title, theme: story.theme, format: 'hunkflip/story-v1', scenes });
  } catch (e) {
    boardInfo(e instanceof SyntaxError ? 'Invalid JSON.' : e.message);
  }
};
const sendStory = (body, ext, mime) =>
  download(new Blob([body], { type: mime }), 'hunkflip-story.' + ext);
$('storyJSON').onclick = () =>
  sendStory(JSON.stringify(model, null, 2), 'json', 'application/json');
$('storySVG').onclick = () => sendStory(renderStory(movie), 'svg', 'image/svg+xml');
$('storyHTML').onclick = () => sendStory(storyHTML(movie), 'html', 'text/html');
$('cancelGIF').onclick = () => exportTask?.abort();
$('storyGIF').onclick = async () => {
  if (exportTask || !movie) return;
  playing = false;
  seekStory(playhead);
  const controller = new AbortController();
  exportTask = controller;
  $('cancelGIF').hidden = false;
  const disabled = [...$('board').querySelectorAll('input,select,button')].filter(
    (b) => b.id !== 'cancelGIF' && !b.closest('form') && !b.disabled,
  );
  for (const b of disabled) b.disabled = true;
  try {
    const data = await storyGif(movie, raster, {
      signal: controller.signal,
      notify: (frame, count) => boardInfo(say('Encoding · ', '编码中 · ') + frame + ' / ' + count),
    });
    controller.signal.throwIfAborted();
    sendStory(data, 'gif', 'image/gif');
    boardInfo('GIF · ' + Math.ceil(data.length / 1024) + ' KB');
  } catch (e) {
    boardInfo(controller.signal.aborted ? say('Cancelled.', '已取消。') : e.message);
  } finally {
    exportTask = null;
    $('cancelGIF').hidden = true;
    for (const b of disabled) b.disabled = false;
  }
};
