// All geometry is in SVG user units. A frame and a looping SVG use the same plan.
export const themes = {
  iris: ['#5141d5', '#ac9aff', '#f3b9ec', '#19182b', '#232238'],
  cove: ['#045572', '#23bfae', '#bbfbe0', '#0d222b', '#15313a'],
  ember: ['#b33853', '#fa8a64', '#ffe29d', '#251c21', '#382830'],
  ink: ['#1a2031', '#414761', '#858ea6', '#101623', '#1c2230'],
};

export const snippets = [
  {
    name: 'profile.ts',
    before: `async function profile(id: string) {
  const user = await getUser(id)
  const posts = await getPosts(id)

  return { user, posts }
}`,
    after: `async function profile(id: string) {
  const [user, posts] = await Promise.all([
    getUser(id),
    getPosts(id),
  ])

  return { user, posts }
}`,
  },
  {
    name: 'scores.py',
    before: `def winners(scores):
    result = []
    for name, score in scores.items():
        if score >= 90:
            result.append(name)
    return result`,
    after: `def winners(scores):
    return [
        name
        for name, score in scores.items()
        if score >= 90
    ]`,
  },
  {
    name: 'menu.css',
    before: `.menu {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}`,
    after: `.menu {
  display: grid;
  place-items: center;
  gap: 1rem;
}`,
  },
];

function filename(s) {
  // Git quotes non-ASCII bytes as octal escapes unless core.quotePath=false.
  let name = s.split('\t')[0];
  if (name.startsWith('"') && name.endsWith('"')) {
    name = name
      .slice(1, -1)
      .replace(/(?:\\[0-7]{3})+|\\./g, (m) =>
        m.length >= 4
          ? new TextDecoder().decode(Uint8Array.from(m.match(/[0-7]{3}/g), (v) => parseInt(v, 8)))
          : { '\\t': '\t', '\\n': '\n' }[m] || m[1],
      );
  }
  return name.replace(/^[ab]\//, '');
}

// Hunk counts keep lines like "+++ counter" inside the code, not the header.
export function parsePatch(text, { recordOps = false } = {}) {
  if (text.length > 4_000_000) throw Error('Patch too large. Select one file first.');
  const result = [];
  let old = '',
    name = '',
    part,
    left = 0,
    right = 0;
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    if (line.startsWith('\\ No newline')) continue;
    if (part) {
      const sigil = line[0];
      if (![' ', '+', '-'].includes(sigil)) throw Error('Incomplete hunk. Keep context spaces.');
      if (recordOps) part.ops.push(line);
      if (sigil !== '+') {
        part.before.push(line.slice(1));
        left--;
      }
      if (sigil !== '-') {
        part.after.push(line.slice(1));
        right--;
      }
      if (left < 0 || right < 0) throw Error('Hunk line counts are inconsistent.');
      if (!left && !right) {
        result.push({ ...part, before: part.before.join('\n'), after: part.after.join('\n') });
        part = null;
      }
      continue;
    }
    if (line.startsWith('diff --git ')) old = name = '';
    if (line.startsWith('--- ')) old = filename(line.slice(4));
    if (line.startsWith('+++ ')) name = filename(line.slice(4));
    const m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (m) {
      left = Number(m[2] ?? '1');
      right = Number(m[4] ?? '1');
      if (left || right)
        part = {
          name: (name === '/dev/null' ? old : name) || 'snippet',
          from: +m[1],
          to: +m[3],
          before: [],
          after: [],
          ...(recordOps ? { ops: [] } : {}),
        };
    }
  }
  if (part) throw Error('Incomplete hunk. Copy all the lines after @@.');
  if (!result.length) throw Error('No unified text hunks found. Try git diff -U3.');
  return result;
}

export function xml(value) {
  return String(value)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '\ufffd')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const keywords = new Set(
  (
    'function async const var let return await if else try throw catch for ' +
    'def in from import class as of switch case while new type interface public private static final ' +
    'export default match fn pub select where order by group limit and or yield lambda pass struct ' +
    'package func go defer break continue extends impl void int float string bool number'
  ).split(' '),
);
const tokenRE =
  /\/\/.*|#.*|-- .+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[\p{L}_$][\p{L}\p{M}\p{N}_$]*|\d+\.?\d*|\s+|=>|===|==|!=|&&|\|\||./gu;
const wide =
  /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Extended_Pictographic}\uff01-\uff60\u3000-\u303f]/u;
function color(word, rest) {
  if (/^(\/\/|#|-- )/.test(word)) return '#9698b8';
  if (/^["'`]/.test(word)) return '#bef39c';
  if (keywords.has(word.toLowerCase())) return '#c6a2ff';
  if (/^(true|false|null|None|\d)/.test(word)) return '#ffc186';
  if (/^[\p{L}$_]/u.test(word)) return /^\s*\(/.test(rest) ? '#79dfef' : '#f4f4ff';
  return '#afb3d4';
}

function scan(text) {
  if (text.length > 10000) throw Error('Use a shorter snippet (10,000 characters or fewer).');
  const lines = text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').replace(/\n$/, '').split('\n');
  let width = 0;
  const tokens = [];
  lines.forEach((line, row) => {
    let col = 0;
    for (const match of line.matchAll(tokenRE)) {
      const word = match[0];
      const size = [...word].reduce(
        (n, ch) => n + (wide.test(ch) ? 2 : /\p{M}/u.test(ch) ? 0 : 1),
        0,
      );
      if (!/^\s/.test(word))
        tokens.push({
          word,
          row,
          col,
          size,
          fill: color(word, line.slice(match.index + word.length)),
        });
      col += size;
    }
    width = Math.max(width, col);
  });
  if (width > 110 || lines.length > 26 || tokens.length > 1400) {
    throw Error('Choose a smaller hunk (max 110 columns, 26 rows, 1,400 tokens).');
  }
  return { width, tokens, lines: text === '' ? [] : lines };
}

// Align in order first. Pair remaining meaningful identifiers by nearest location
// so a moved call can travel across other lines without moving random punctuation.
function align(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

export function plan({ before, after, name = 'snippet' }) {
  if (!before.trim() && !after.trim()) throw Error('Add some code to preview.');
  const a = scan(before),
    b = scan(after);
  const pairs = align(
    a.tokens.map((t) => t.word),
    b.tokens.map((t) => t.word),
  );
  const matches = new Map(pairs),
    used = new Set(matches.values());
  const tracks = [];
  a.tokens.forEach((t, i) => {
    let j = matches.get(i);
    if (j == null && /[\p{L}\d_]/u.test(t.word)) {
      let min = Infinity;
      b.tokens.forEach((u, k) => {
        const d = Math.abs(u.row - t.row) * 10 + Math.abs(u.col - t.col);
        if (!used.has(k) && t.word === u.word && d < min) {
          min = d;
          j = k;
        }
      });
    }
    if (j != null) used.add(j);
    tracks.push({ start: t, end: b.tokens[j] });
  });
  b.tokens.forEach((t, j) => {
    if (!used.has(j)) tracks.push({ end: t });
  });
  const same = align(a.lines, b.lines).length;
  const cols = Math.max(a.width, b.width, 41);
  const rows = Math.max(a.lines.length, b.lines.length, 9);
  const step = Math.min(23, 940 / cols);
  const height = Math.ceil(258 + (rows + 0.2) * step * 1.84);
  return {
    tracks,
    name,
    step,
    width: 1200,
    height,
    removed: a.lines.length - same,
    added: b.lines.length - same,
    oldRows: a.lines.length,
    newRows: b.lines.length,
  };
}

export function phase(time) {
  const x = Math.max(0, Math.min(1, Math.min((time - 0.21) / 0.21, (0.99 - time) / 0.21)));
  return x * x * (3 - 2 * x);
}
const round = (x) => Number(x.toFixed(2));
export function render(p, { theme = 'iris', seconds = 5, time, timing } = {}) {
  if (!Object.hasOwn(themes, theme)) throw Error('Unknown theme.');
  if (!(seconds >= 2 && seconds <= 12)) throw Error('Duration must be 2–12 seconds.');
  const [a, b, c, bg, bar] = themes[theme];
  const { height: h, width: w, step, name } = p;
  const playing = time == null;
  const k = playing ? 0 : phase(time);
  const lower = h - 68;
  const y = (r) => round(178 + (r + 1) * step * 1.84);
  const x = (col) => round(151 + step * col);
  const frames = [];
  if (
    timing &&
    (!Number.isInteger(timing.index) ||
      !Number.isFinite(timing.start) ||
      !Number.isFinite(timing.total) ||
      timing.start < 0 ||
      timing.total < timing.start + seconds)
  )
    throw Error('Invalid scene timing.');
  function tween(id, prop, v, u) {
    if (timing) {
      const { index, start, total } = timing;
      const key = 'hf' + index + id;
      const at = (x) => Number((((start + x * seconds) * 100) / total).toFixed(6)) + '%';
      frames.push(
        `@keyframes ${key}{0%,${at(0.2)}{${prop}:${v}}${at(0.56)},100%{${prop}:${u}}}#hf${index} .${id}{animation:${key} ${total}s cubic-bezier(.33,0,.67,1) infinite}`,
      );
      return;
    }
    frames.push(
      `@keyframes ${id}{0%,21%,99%,100%{${prop}:${v}}42%,78%{${prop}:${u}}}.${id}{animation:${id} ${Number(seconds)}s cubic-bezier(.33,0,.67,1) infinite}`,
    );
  }
  tween('exit', 'opacity', 1, 0);
  tween('enter', 'opacity', 0, 1);
  function fade(enter) {
    return `class="${enter ? 'enter' : 'exit'}" opacity="${round(enter ? k : 1 - k)}"`;
  }
  const tokens = p.tracks
    .map(({ start, end }, i) => {
      const t = start || end;
      const dx = end && start ? x(end.col) - x(start.col) : 0;
      const dy = end && start ? y(end.row) - y(start.row) : 0;
      let attr = '';
      if (!start || !end) attr = fade(!start);
      else if (dx || dy) {
        if (playing) {
          tween(
            't' + i,
            'transform',
            'translate(0px,0px)',
            `translate(${round(dx)}px,${round(dy)}px)`,
          );
          attr = `class="t${i}"`;
        } else attr = `transform="translate(${round(dx * k)} ${round(dy * k)})"`;
      }
      const len = round(t.size * step);
      const chip =
        start && end
          ? ''
          : `<rect x="${x(t.col) - 1}" y="${round(y(t.row) - step * 1.19)}" width="${len + 2}" height="${round(step * 1.5)}" rx="4" fill="${end ? '#55e498' : '#ff718e'}" opacity=".14"/>`;
      const text = (fill) =>
        `<text x="${x(t.col)}" y="${y(t.row)}" fill="${fill}" textLength="${len}" lengthAdjust="spacingAndGlyphs">${xml(t.word)}</text>`;
      const content =
        start && end && start.fill !== end.fill
          ? `<g ${fade(false)}>${text(start.fill)}</g><g ${fade(true)}>${text(end.fill)}</g>`
          : text(t.fill);
      return `<g ${attr}>${chip}${content}</g>`;
    })
    .join('');
  let numbers = '';
  for (let i = 0; i < Math.max(p.oldRows, p.newRows); i++) {
    numbers += `<text x="125" y="${y(i)}" ${i < Math.min(p.oldRows, p.newRows) ? '' : fade(i >= p.oldRows)}>${i + 1}</text>`;
  }
  const short = Array.from(name);
  const label = short.length > 27 ? '…' + short.slice(-26).join('') : name;
  const badge = (after, color) =>
    `<g ${fade(after)} fill="${color}"><circle cx="988" cy="113" r="6"/><text x="1007" y="120" font-size="21" font-weight="bold" letter-spacing="2">${after ? 'AFTER' : 'BEFORE'}</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">
<title>${xml(name)} · +${p.added} −${p.removed}</title>
<defs>
 <linearGradient id="sky" x2="1" y2="1"><stop stop-color="${a}"/><stop offset=".56" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>
 <linearGradient id="glow" x1="1" x2=".1" y2=".8"><stop stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
 <clipPath id="panel"><rect x="64" y="68" width="1072" height="${h - 136}" rx="26"/></clipPath>
</defs>
${playing ? `<style>@media ${timing?.interactive ? 'all' : '(prefers-reduced-motion:no-preference)'}{${frames.join('')}}</style>` : ''}
<rect width="1200" height="${h}" fill="url(#sky)"/>
<g fill="url(#glow)"><path d="M80 0H700L0 460V80Z"/><path d="M765 0H1010L0 580V445Z"/><path d="M1200 75V375L590 ${h}H190Z"/></g>
<path d="M550 ${h}L1200 188V320L840 ${h}Z" fill="#fff" opacity=".14"/>
${[10, 20, 34].map((n) => `<rect x="${64 - n / 2}" y="${68 + n * 0.16}" width="${1072 + n}" height="${h - 136 + n * 0.6}" rx="${26 + n * 0.5}" fill="#160833" opacity=".065"/>`).join('')}
<g clip-path="url(#panel)" font-family="Consolas,Menlo,monospace">
<rect x="64" y="68" width="1072" height="${h - 136}" fill="${bg}"/>
<path d="M64 68H1136V157H64Z" fill="${bar}"/>
<path d="M64 156H1136" stroke="#fff" stroke-opacity=".1"/>
<g fill="none" stroke="${b}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M118 102L106 113L118 124M136 102L148 113L136 124M131 98L123 128"/></g>
<text x="174" y="122" font-size="28" fill="#f2f3ff" ${
    Array.from(label).some((t) => wide.test(t))
      ? 'textLength="' +
        Math.min(
          540,
          Array.from(label).reduce((n, ch) => n + (wide.test(ch) ? 28 : 16), 0),
        ) +
        '" lengthAdjust="spacingAndGlyphs"'
      : ''
  }>${xml(label)}</text>
<g font-size="24" text-anchor="end"><text x="840" y="121" fill="#8befb7">+${p.added}</text><text x="924" y="121" fill="#ff99ac">−${p.removed}</text></g>
<path d="M955 96V129" stroke="#ffffff" opacity=".25"/>
${badge(false, '#ff99ac')}${badge(true, '#8befb7')}
<g font-size="${round(step * 1.8)}" xml:space="preserve"><g fill="#8586a2" text-anchor="end" font-size="${round(step * 1.25)}">${numbers}</g>${tokens}</g>
<rect x="64" y="${lower - 4}" width="1072" height="4" fill="${b}" opacity=".38"/>
</g></svg>`;
}
