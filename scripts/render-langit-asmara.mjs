// Render the local Langit Asmara motion background from the supplied 30 fps clip.
// All coordinates are in quarter-resolution space. Use clean frames of the SAME shot
// to replace the example captions before composing real invitation data in React.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, readFileSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ff = process.env.WCC_FFMPEG || 'ffmpeg';
const source = process.argv[2];
if (
  !source ||
  createHash('md5').update(readFileSync(source)).digest('hex') !== 'c655dcb27774df6fd5083ff22a45f0c0'
) {
  throw Error('Pilih video acuan Langit Asmara asli, 720×1280, 30 fps.');
}
const out = fileURLToPath(new URL('../backend/storage/app/private/invites/langit-asmara/', import.meta.url));
mkdirSync(out, { recursive: true });
const size = (720 * 1280 * 3) / 2;
const base = ['-v', 'error', '-y'];
const raw = ['-pix_fmt', 'yuv420p', '-f', 'rawvideo'];
function run(args) {
  const r = spawnSync(ff, [...base, ...args], { maxBuffer: size * 2 });
  if (r.error || r.status !== 0) throw r.error || Error(r.stderr.toString());
  return r.stdout;
}
function anchor(t) {
  const frame = run(['-ss', String(t), '-i', source, '-frames:v', '1', ...raw, 'pipe:1']);
  if (frame.length !== size) throw Error('Reference frame unavailable');
  return frame;
}
const gate = anchor(1.92),
  valley = anchor(13.21),
  sky = anchor(19.7),
  cottage = anchor(32.36);
const clamp = (v) => Math.min(1, Math.max(0, v));
function paint(frame, ref, rect, feather, options = {}) {
  const [left, top, right, bottom] = rect;
  const { light = 0, dx = 0, dy = 0, zoom = 1, mask = 1 } = options;
  for (let plane = 0; plane < 3; plane++) {
    const unit = plane ? 2 : 4,
      w = unit * 180;
    const start = [0, 921600, 1152000][plane];
    const fill = [216, 108, 125][plane];
    const x1 = Math.max(0, Math.floor((left - feather) * unit));
    const x2 = Math.min(w, Math.ceil((right + feather) * unit));
    const y1 = Math.max(0, Math.floor((top - feather) * unit));
    const y2 = Math.min(unit * 320, Math.ceil((bottom + feather) * unit));
    for (let y = y1; y < y2; y++) {
      const v = clamp(1 + Math.min(y / unit - top, bottom - y / unit) / feather);
      const row = start + y * w;
      const ry = Math.min(
        unit * 320 - 1,
        Math.max(0, Math.round((y - unit * 160) * zoom + unit * (160 + dy))),
      );
      const src = start + ry * w;
      for (let x = x1; x < x2; x++) {
        const u = clamp(1 + Math.min(x / unit - left, right - x / unit) / feather);
        let a = u * v;
        a = a * a * (3 - 2 * a) * mask;
        const rx = Math.min(w - 1, Math.max(0, Math.round((x - unit * 90) * zoom + unit * (90 + dx))));
        const c = ref[src + rx] * (1 - light) + fill * light;
        frame[row + x] = Math.round(frame[row + x] * (1 - a) + c * a);
      }
    }
  }
}
// During the pullback the light changes across the whole sky. Interpolate the
// unobstructed sky on the current frame, avoiding static rectangles and seams.
function skylight(frame, regions) {
  const w = 91,
    h = 65,
    n = w * h;
  const weights = new Float32Array(n),
    colors = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    const x = (j % w) * 2,
      y = Math.floor(j / w) * 2;
    for (const [l, t, r, b] of regions) {
      const d = Math.min(x - l, r - x, y - t, b - y);
      weights[j] = Math.max(weights[j], clamp(1 + d / 5));
    }
  }
  for (let plane = 0; plane < 3; plane++) {
    const k = plane ? 4 : 8,
      width = k * 90,
      start = [0, 921600, 1152000][plane];
    for (let j = 0; j < n; j++)
      colors[j] = frame[start + Math.floor(j / w) * width * k + Math.min(width - 1, (j % w) * k)];
    for (let step = 0; step < 66; step++) {
      for (let j = w; j < n - w; j++) {
        if (!weights[j]) continue;
        const a = j % w === 0 ? j + 1 : j - 1,
          b = j % w === w - 1 ? j - 1 : j + 1;
        colors[j] += 1.79 * ((colors[a] + colors[b] + colors[j - w] + colors[j + w]) * 0.25 - colors[j]);
      }
    }
    for (let y = 0; y < (h - 1) * k; y++) {
      const v = (y % k) / k,
        row = start + y * width,
        grid = Math.floor(y / k) * w;
      for (let x = 0; x < width; x++) {
        const j = grid + Math.floor(x / k),
          u = (x % k) / k;
        const a =
          (1 - v) * ((1 - u) * weights[j] + u * weights[j + 1]) +
          v * ((1 - u) * weights[j + w] + u * weights[j + w + 1]);
        if (!a) continue;
        const c =
          (1 - v) * ((1 - u) * colors[j] + u * colors[j + 1]) +
          v * ((1 - u) * colors[j + w] + u * colors[j + w + 1]);
        frame[row + x] = Math.round(frame[row + x] * (1 - a) + c * a);
      }
    }
  }
}
function clean(buf, i) {
  const t = i / 30;
  if (t >= 1.96 && t < 6.63) paint(buf, gate, [34, 15, 144, 99], 5);
  if (t >= 8.24 && t < 13.2) {
    const fade = clamp(Math.min((t - 8.32) / 0.62, (13.18 - t) / 0.6));
    const light = 0.71 * fade;
    const zoom = 1 + Math.max(0, 9.4 - t) * 0.087;
    paint(buf, valley, [42, 126, 148, 145], 5, { light, zoom });
    paint(buf, valley, [22, 149, 164, 208], 10, { light, zoom });
    paint(buf, valley, [32, 207, 150, 255], 13, { light, zoom });
  }
  if (t >= 19.75 && t < 26.68) paint(buf, sky, [34, 14, 148, 86], 5);
  if (t >= 32.4 && t < 37.83) paint(buf, cottage, [32, 10, 151, 68], 9, { dy: -clamp((t - 32.4) / 1.5) * 3 });
  if (t >= 42.92 && t < 49.58) skylight(buf, [[42, 13, 157, 69]]);
  if (t >= 51.5) {
    const d = clamp((t - 51.8) / 2.1);
    skylight(buf, [
      [-5 + 30 * d, 32, 185 - 30 * d, 72],
      [52, 71, 127, 117],
    ]);
  }
}
const dec = spawn(ff, [...base, '-i', source, '-an', ...raw, 'pipe:1'], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
const temp = join(out, 'journey-render.mp4');
const enc = spawn(
  ff,
  [
    ...base,
    ...raw,
    '-s',
    '720x1280',
    '-r',
    '30',
    '-i',
    'pipe:0',
    '-i',
    source,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-threads',
    '4',
    '-crf',
    '21',
    '-g',
    '45',
    '-maxrate',
    '2300k',
    '-bufsize',
    '3200k',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-c:a',
    'copy',
    '-map_metadata',
    '-1',
    '-movflags',
    '+faststart',
    temp,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
);
const status = Promise.all([once(dec, 'exit'), once(enc, 'exit')]);
let frame = Buffer.allocUnsafe(size),
  offset = 0,
  n = 0;
for await (const chunk of dec.stdout) {
  let p = 0;
  while (p < chunk.length) {
    const count = chunk.copy(frame, offset, p, Math.min(chunk.length, p + size - offset));
    offset += count;
    p += count;
    if (offset === size) {
      clean(frame, n++);
      if (!enc.stdin.write(frame)) await once(enc.stdin, 'drain');
      frame = Buffer.allocUnsafe(size);
      offset = 0;
    }
  }
}
enc.stdin.end();
if ((await status).some(([code]) => code !== 0) || offset || n < 1790) throw Error('Incomplete motion track');
for (const [i, t] of [4, 10.5, 23, 35, 46, 58].entries()) {
  run([
    '-ss',
    String(t),
    '-i',
    temp,
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-quality',
    '86',
    join(out, 'scene-' + i + '.webp'),
  ]);
}
renameSync(temp, join(out, 'journey.mp4'));
console.log(n + ' frames · 720×1280 · 30 fps');
