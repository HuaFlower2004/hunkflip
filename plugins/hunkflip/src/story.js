import { plan, render, themes, xml } from './core.js';
import { gifWriter } from './gif.js';

export const storyboardLimits = { scenes: 24, tracks: 16000, bytes: 1000000 };
function validateTitle(value, max) {
  if (
    typeof value !== 'string' ||
    ![...value].length ||
    [...value].length > max ||
    /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(value)
  )
    throw Error('Use a plain, single-line title or caption (max ' + max + ' characters).');
  return value;
}
// Pair runs of deletions/insertions until the next context line. This prevents
// a tall insertion from pushing unchanged context into unrelated chapters.
export function paginate(hunk, limit = 18) {
  if (!Number.isInteger(limit) || limit < 3 || limit > 26)
    throw Error('Rows per scene must be 3–26.');
  const groups = [];
  let a = [],
    b = [];
  function flush() {
    if (a.length || b.length) groups.push({ a, b });
    a = [];
    b = [];
  }
  if (hunk.ops) {
    for (const line of hunk.ops) {
      if (line[0] === ' ') {
        flush();
        a.push(line.slice(1));
        b.push(line.slice(1));
        flush();
      } else if (line[0] === '-') a.push(line.slice(1));
      else b.push(line.slice(1));
    }
  } else {
    a = hunk.before === '' ? [] : hunk.before.replace(/\r\n/g, '\n').split('\n');
    b = hunk.after === '' ? [] : hunk.after.replace(/\r\n/g, '\n').split('\n');
  }
  flush();
  const pages = [];
  let from = hunk.from ?? 1,
    to = hunk.to ?? 1;
  const emit = () => {
    if (a.length || b.length) {
      const before = a.join('\n'),
        after = b.join('\n');
      pages.push({
        name: hunk.name,
        from,
        to,
        before,
        after,
        oldCount: a.length,
        newCount: b.length,
      });
      from += a.length;
      to += b.length;
      a = [];
      b = [];
      if (pages.length > storyboardLimits.scenes)
        throw Error('Select fewer hunks (24 scenes maximum).');
    }
  };
  for (const group of groups) {
    const size = Math.max(group.a.length, group.b.length);
    if (size <= limit && (a.length + group.a.length > limit || b.length + group.b.length > limit))
      emit();
    for (let i = 0; i < size; i++) {
      if ((i < group.a.length && a.length >= limit) || (i < group.b.length && b.length >= limit))
        emit();
      if (i < group.a.length) a.push(group.a[i]);
      if (i < group.b.length) b.push(group.b[i]);
    }
  }
  emit();
  return pages;
}

export function compose(
  hunks,
  { title = 'Code changes', theme = 'iris', seconds = 4, rows = 18 } = {},
) {
  const scenes = [];
  for (const hunk of hunks) {
    const pages = paginate(hunk, rows);
    for (const [i, page] of pages.entries()) {
      const short = [...page.name].slice(-50).join('');
      const caption =
        short + ' · +' + page.to + (pages.length > 1 ? ' · ' + (i + 1) + '/' + pages.length : '');
      scenes.push({ ...page, seconds, caption });
      if (scenes.length > storyboardLimits.scenes)
        throw Error('Select fewer hunks (24 scenes maximum).');
    }
  }
  return { format: 'hunkflip/story-v1', title, theme, scenes };
}
export function compileStory(input) {
  if (
    input?.format !== 'hunkflip/story-v1' ||
    !Array.isArray(input.scenes) ||
    !input.scenes.length ||
    input.scenes.length > storyboardLimits.scenes
  )
    throw Error('Expected a storyboard with 1–24 scenes.');
  if (!Object.hasOwn(themes, input.theme)) throw Error('Unknown theme.');
  const title = validateTitle(input.title, 100);
  let tracks = 0,
    total = 0,
    height = 0;
  const scenes = input.scenes.map((source, index) => {
    if (
      typeof source?.before !== 'string' ||
      typeof source?.after !== 'string' ||
      !Number.isInteger(source.seconds) ||
      source.seconds < 2 ||
      source.seconds > 12
    )
      throw Error(
        'Scene ' + (index + 1) + ' requires text on both sides and a duration of 2–12 seconds.',
      );
    const name = validateTitle(source.name, 240);
    const caption = validateTitle(source.caption || name, 90);
    let scene;
    try {
      scene = plan({ name, before: source.before, after: source.after });
    } catch (e) {
      throw Error('Scene ' + (index + 1) + ': ' + e.message);
    }
    const seconds = source.seconds,
      start = total;
    total += seconds;
    tracks += scene.tracks.length;
    if (tracks > storyboardLimits.tracks)
      throw Error('Storyboard exceeds 16,000 tokens. Select fewer scenes.');
    height = Math.max(height, scene.height);
    return {
      index,
      name,
      caption,
      seconds,
      start,
      before: source.before,
      after: source.after,
      plan: scene,
    };
  });
  return { theme: input.theme, title, width: 1200, height: height + 90, total, scenes };
}
export function sceneAt(story, at) {
  if (!Number.isFinite(at)) throw Error('Invalid playhead.');
  const t = Math.max(0, Math.min(at, story.total));
  const scene = story.scenes.find((s) => t < s.start + s.seconds) ?? story.scenes.at(-1);
  return { scene, progress: (t - scene.start) / scene.seconds };
}
function percent(value) {
  return Number((100 * value).toFixed(6)) + '%';
}
function timelineStyle(story, scene, interactive) {
  const { start, seconds, index } = scene;
  const from = percent(start / story.total),
    to = percent((start + seconds) / story.total);
  const values = (index === 0 ? '' : '0%{opacity:0}') + from + '{opacity:1}' + to + '{opacity:0}';
  return `<style>@media ${interactive ? 'all' : '(prefers-reduced-motion:no-preference)'}{@keyframes hfshow${index}{${values}}#hf${index}{animation:hfshow${index} ${story.total}s steps(1,end) infinite}}</style>`;
}
function sceneMarkup(story, scene, interactive, progress) {
  const { index, seconds, start, caption } = scene;
  const id = 'hf' + index;
  const still = progress !== undefined;
  // Local animation runs once, then holds on the edit until the cut.
  const t = still ? 0.21 + 0.21 * Math.max(0, Math.min(1, (progress - 0.2) / 0.36)) : undefined;
  let svg = render(
    { ...scene.plan, height: story.height - 90 },
    {
      theme: story.theme,
      seconds,
      time: t,
      timing: { index, start, total: story.total, interactive },
    },
  );
  svg = svg
    .replace(/id="(sky|glow|panel)"/g, (_, key) => 'id="' + id + key + '"')
    .replace(
      /(fill|clip-path)="url\(#(sky|glow|panel)\)"/g,
      (_, attr, key) => attr + '="url(#' + id + key + ')"',
    );
  const display = [...caption].reduce((n, c) => n + (/[^\u0020-\u007e]/.test(c) ? 28 : 15), 0);
  const fit = display > 900 ? ' textLength="900" lengthAdjust="spacingAndGlyphs"' : '';
  return `${still ? '' : timelineStyle(story, scene, interactive)}<g id="${id}" opacity="${still || index === 0 ? 1 : 0}">
${svg}
<g font-family="Consolas,Menlo,monospace" font-size="27">
<text x="62" y="${story.height - 36}" fill="#bcf98a">${String(index + 1).padStart(2, '0')} / ${String(story.scenes.length).padStart(2, '0')}</text>
<text x="225" y="${story.height - 36}" fill="#f5f6fa"${fit}>${xml(caption)}</text></g></g>`;
}
export function renderStory(story, { at, interactive = false } = {}) {
  const body =
    at === undefined
      ? story.scenes.map((s) => sceneMarkup(story, s, interactive)).join('\n')
      : (() => {
          const { scene, progress } = sceneAt(story, at);
          return sceneMarkup(story, scene, interactive, progress);
        })();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${story.height}" viewBox="0 0 1200 ${story.height}" role="img">
<title>${xml(story.title)}</title><desc>${story.scenes.map((s) => xml(s.caption)).join(' · ')}</desc>
<rect width="1200" height="${story.height}" fill="#111322"/>${body}</svg>`;
}
export function schedule(story) {
  const frames = [];
  for (const scene of story.scenes) {
    const steps = Math.min(20, 4 * scene.seconds);
    const duration = 100 * scene.seconds;
    const change = Math.round(duration * 0.36);
    const initial = Math.round(duration * 0.2);
    frames.push({ at: scene.start, delay: initial });
    for (let i = 1; i <= steps; i++) {
      const at = scene.start + scene.seconds * (0.2 + (0.36 * i) / steps);
      frames.push({
        at,
        delay: Math.round((change * i) / steps) - Math.round((change * (i - 1)) / steps),
      });
    }
    frames.at(-1).delay += duration - initial - change;
  }
  return frames;
}
export async function storyGif(story, raster, { width = 800, notify = () => {}, signal } = {}) {
  if (!Number.isInteger(width) || width < 320 || width > 1200)
    throw Error('Export width must be 320–1200.');
  const height = Math.round((story.height * width) / 1200);
  const frames = schedule(story);
  const sampleIndices = [0, Math.floor(frames.length / 2), frames.length - 1];
  const capture = async (index, w, h) => {
    signal?.throwIfAborted();
    const image = renderStory(story, { at: frames[index].at });
    const ctx = await raster(image, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  };
  const samples = [];
  for (const i of sampleIndices)
    samples.push(await capture(i, 420, Math.round(story.height * 0.35)));
  const gif = gifWriter(width, height, samples);
  for (const [i, frame] of frames.entries()) {
    gif.push(await capture(i, width, height), frame.delay);
    notify(i + 1, frames.length);
    if (i % 4 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return gif.finish();
}

// Standalone player: captions and source are XML-escaped; no user data enters script.
export function storyHTML(story) {
  const chapters = story.scenes
    .map(
      (s, i) =>
        `<button data-at="${s.start}" aria-pressed="${i === 0}"><span>${i + 1}. ${xml(s.caption)}</span> <small>${s.seconds}s</small></button>`,
    )
    .join('');
  const transcript = story.scenes
    .map(
      (s) => `<article><h3>${xml(s.caption)}</h3><div class="pair">
 <div><strong>Before</strong><pre>${xml(s.before)}</pre></div>
 <div><strong>After</strong><pre>${xml(s.after)}</pre></div></div></article>`,
    )
    .join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';base-uri 'none'">
<title>${xml(story.title)}</title>
<style>*{box-sizing:border-box}body{margin:auto;padding:2.5vw;width:min(100%,1300px);background:#101118;color:#f6f6fa;font:16px/1.5 system-ui,sans-serif}
h1{font-size:clamp(20px,2.5vw,34px)}h1,h3,button{overflow-wrap:anywhere}main{display:grid;grid-template-columns:minmax(0,3fr) minmax(180px,1fr);gap:20px}
section,aside{min-width:0}#film{background:#111322;border-radius:14px;overflow:hidden}
#film>svg{width:100%;height:auto;display:block;max-height:68vh}
aside{display:grid;align-content:start;gap:8px;max-height:72vh;overflow:auto;padding:4px}
button{border:1px solid #363947;color:inherit;background:#1e212e;cursor:pointer;font:inherit;border-radius:10px;padding:10px}
aside button{display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left}
[aria-pressed=true],#play{background:#c4fc82;color:#11131a}
.controls{display:flex;align-items:center;gap:12px;margin:14px 0}input{flex:1;min-width:0;accent-color:#c4fc82}
button:focus-visible,summary:focus-visible{outline:2px solid #b2a2ff}
summary{cursor:pointer}details{border-top:1px solid #41465b;padding:18px 0}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
pre{overflow:auto;padding:14px;background:#1c1e27;font-size:14px;border-radius:10px}
@media(max-width:800px){main,.pair{grid-template-columns:minmax(0,1fr)}aside{max-height:200px}.controls{flex-wrap:wrap}}
@media print{body{color:#111;background:white}main{display:none}details>article{display:block}pre{background:#eee;white-space:pre-wrap}}</style></head>
<body><h1>${xml(story.title)}</h1><main><section><div id="film">${renderStory(story, { interactive: true })}</div>
<div class="controls"><button id="play">Play</button><input id="timeline" aria-label="Seek" type="range" step="0.01" min="0" max="${story.total}" value="0"><output id="clock"></output></div></section>
<aside aria-label="Chapters">${chapters}</aside></main>
<details id="transcript"><summary>Read the code · ${story.scenes.length} scenes</summary>${transcript}</details>
<script>
const $=id=>document.getElementById(id);
const chapters=[...document.querySelectorAll('button[data-at]')];
const animations=$('film').getAnimations({subtree:true});
for(const a of animations)a.pause();
let running=!matchMedia('(prefers-reduced-motion: reduce)').matches,t=0,last=0,prior=-1;
const total=Number($('timeline').max);
function sync(){
 const active=chapters.findLastIndex(button=>+button.dataset.at<=t);
 if(prior!==active){
  for(const [index,button] of chapters.entries())button.setAttribute('aria-pressed',active===index);
  prior=active;
 }
 $('play').textContent=running?'Pause':'Play';
 $('clock').textContent=t.toFixed(1)+' / '+total+' s';
 $('timeline').value=t;
 for(const animation of animations)animation.currentTime=Math.min(t,total-.0001)*1000;
}
function tick(time){
 if(running&&!document.hidden){t=(t+Math.min(100,time-last)/1000)%total;sync()}
 last=time;requestAnimationFrame(tick)
}
for(const button of chapters)button.onclick=()=>{t=+button.dataset.at+.001;sync()};
$('play').onclick=()=>{running=!running;sync()};
$('timeline').oninput=()=>{running=false;t=Number($('timeline').value);sync()};
document.addEventListener('keydown',e=>{
 if(e.key===' '&&e.target===document.body){e.preventDefault();$('play').click()}
});
window.addEventListener('beforeprint',()=>{$('transcript').open=true});
sync();requestAnimationFrame(tick);
</script></body></html>`;
}
