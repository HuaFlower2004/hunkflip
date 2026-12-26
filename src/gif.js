// An intentionally small GIF89a writer. No network, workers or platform codecs.
// A shared palette makes unchanged pixels cheap to encode between frames.
function makePalette(samples) {
  const hist = new Map();
  const key = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  for (const rgba of samples) {
    for (let i = 0; i < rgba.length; i += 4) {
      const id = key(rgba[i], rgba[i + 1], rgba[i + 2]);
      const point = hist.get(id) || [0, 0, 0, 0];
      for (let j = 0; j < 3; j++) point[j] += rgba[i + j];
      point[3]++;
      hist.set(id, point);
    }
  }
  for (const point of hist.values()) {
    for (let j = 0; j < 3; j++) point[j] /= point[3];
  }
  function box(points) {
    const spans = [0, 1, 2].map((j) => {
      const values = points.map((v) => v[j]);
      return Math.max(...values) - Math.min(...values);
    });
    const span = Math.max(...spans),
      channel = spans.indexOf(span);
    const weight = points.reduce((a, p) => a + Math.sqrt(p[3]), 0);
    return { channel, points, weight, score: span * Math.sqrt(weight) };
  }
  const boxes = [box([...hist.values()])];
  while (boxes.length < 255) {
    boxes.sort((a, b) => b.score - a.score);
    if (!boxes[0].score) break;
    const { channel: c, points, weight } = boxes.shift();
    points.sort((a, b) => a[c] - b[c]);
    let cut = 0,
      sum = 0;
    while (sum < weight / 2 && cut < points.length - 1) sum += Math.sqrt(points[cut++][3]);
    boxes.push(box(points.slice(0, cut)), box(points.slice(cut)));
  }
  const rgb = boxes.map(({ points }) => {
    const n = points.reduce((s, p) => s + p[3], 0);
    return [0, 1, 2].map((j) => Math.round(points.reduce((s, p) => s + p[j] * p[3], 0) / n));
  });
  const table = new Uint8Array(768);
  table.set(rgb.flat());
  const lut = new Int16Array(32768).fill(-1);
  function index(rgba) {
    const out = new Uint8Array(rgba.length / 4);
    for (let i = 0; i < out.length; i++) {
      const id = key(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
      if (lut[id] < 0) {
        const [r, g, b] = hist.get(id) || [
          (id >> 10) * 8 + 4,
          ((id >> 5) & 31) * 8 + 4,
          (id & 31) * 8 + 4,
        ];
        let best = Infinity;
        for (let j = 0; j < rgb.length; j++) {
          const col = rgb[j];
          const d = (r - col[0]) ** 2 + (g - col[1]) ** 2 + (b - col[2]) ** 2;
          if (d < best) {
            best = d;
            lut[id] = j;
          }
        }
      }
      out[i] = lut[id];
    }
    return out;
  }
  return { table, index };
}

function compress(pixels) {
  const bytes = [];
  let acc = 0,
    bits = 0,
    width = 9,
    next = 258;
  const dict = new Map();
  function send(code) {
    acc |= code << bits;
    bits += width;
    while (bits >= 8) {
      bytes.push(acc & 255);
      bits -= 8;
      acc >>>= 8;
    }
    // The decoder learns the previous phrase after receiving this code.
    if (next === 1 << width && width < 12) width++;
  }
  send(256);
  let cur = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const key = (cur << 8) | pixels[i];
    if (dict.has(key)) {
      cur = dict.get(key);
      continue;
    }
    send(cur);
    if (next < 4096) dict.set(key, next++);
    else {
      send(256);
      dict.clear();
      width = 9;
      next = 258;
    }
    cur = pixels[i];
  }
  send(cur);
  send(257);
  if (bits) bytes.push(acc & 255);
  return bytes;
}

export function encodeGif(width, height, frames) {
  if (!frames.length || frames.some((f) => f.rgba.length !== width * height * 4))
    throw Error('Invalid GIF frames.');
  const gif = gifWriter(width, height, [
    frames[0].rgba,
    frames[Math.floor(frames.length / 2)].rgba,
  ]);
  for (const frame of frames) gif.push(frame.rgba, frame.delay);
  return gif.finish();
}

export function gifWriter(width, height, samples) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 65535 ||
    height > 65535 ||
    width * height > 8_000_000 ||
    !samples?.length ||
    samples.some((s) => !s.length || s.length % 4 !== 0)
  )
    throw Error('Invalid GIF dimensions or palette samples.');
  const palette = makePalette(samples);
  const bytes = [];
  const word = (n) => bytes.push(n & 255, n >> 8);
  const ascii = (str) => bytes.push(...new TextEncoder().encode(str));
  ascii('GIF89a');
  word(width);
  word(height);
  bytes.push(247, 0, 0, ...palette.table, 33, 255, 11);
  ascii('NETSCAPE2.0');
  bytes.push(3, 1, 0, 0, 0);
  let prev,
    closed = false;
  const chunks = [];
  let size = 0;
  function push(rgba, delay) {
    if (
      closed ||
      rgba.length !== width * height * 4 ||
      !Number.isInteger(delay) ||
      delay < 1 ||
      delay > 65535
    )
      throw Error('Invalid GIF frame.');
    const data = palette.index(rgba);
    let l = width,
      r = -1,
      t = height,
      b = -1;
    if (prev) {
      for (let i = 0; i < data.length; i++) {
        if (data[i] === prev[i]) continue;
        const x = i % width,
          y = Math.floor(i / width);
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
      if (r < 0) l = r = t = b = 0;
    } else {
      l = t = 0;
      r = width - 1;
      b = height - 1;
    }
    const pixels = new Uint8Array((r - l + 1) * (b - t + 1));
    let n = 0;
    for (let y = t; y <= b; y++)
      for (let x = l; x <= r; x++) {
        const pos = y * width + x;
        pixels[n++] = prev && data[pos] === prev[pos] ? 255 : data[pos];
      }
    prev = data;
    bytes.push(33, 249, 4, 5);
    word(delay);
    bytes.push(255, 0, 44);
    word(l);
    word(t);
    word(r - l + 1);
    word(b - t + 1);
    bytes.push(0, 8);
    const codes = compress(pixels);
    for (let i = 0; i < codes.length; i += 255) {
      const part = codes.slice(i, i + 255);
      bytes.push(part.length, ...part);
    }
    bytes.push(0);
    size += bytes.length;
    if (size > 64_000_000) throw Error('GIF exceeds 64 MB. Select fewer scenes.');
    chunks.push(Uint8Array.from(bytes));
    bytes.length = 0;
  }
  return {
    push,
    finish() {
      if (!prev || closed) throw Error('Empty or finalized GIF.');
      closed = true;
      const output = new Uint8Array(size + 1);
      let at = 0;
      for (const part of chunks) {
        output.set(part, at);
        at += part.length;
      }
      chunks.length = 0;
      output[size] = 59;
      return output;
    },
  };
}

export async function animateGif(seconds, capture, progress) {
  const frames = [];
  const steps = Math.round(Math.min(18, seconds * 3));
  let w, h;
  for (let i = 0; i <= steps; i++) {
    const ctx = await capture(0.21 + (0.21 * i) / steps);
    w = ctx.canvas.width;
    h = ctx.canvas.height;
    frames.push({
      rgba: ctx.getImageData(0, 0, w, h).data,
      delay: Math.round((21 * seconds) / steps),
    });
    progress(Math.round((90 * (i + 1)) / (steps + 1)));
  }
  frames.at(-1).delay = Math.round(36 * seconds);
  frames[0].delay =
    Math.round(seconds * 100) - frames.at(-1).delay - (steps - 1) * 2 * frames[1].delay;
  return encodeGif(w, h, frames.concat(frames.slice(1, -1).reverse()));
}
