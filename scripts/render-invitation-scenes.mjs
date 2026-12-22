// Local, deterministic video adaptation. Source MP4s and the derivatives stay on the private Laravel disk.
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';

const sources = {
  '6ff2be03abff50cf38104b7b001f73e3': ['pendopo-senja', 2.12, 16.06, [0.1, 3, 8.2, 12, 15.92]],
  '95c8140029489eda61e167263ffe8261': ['puspa-jawi', 0, 70, [6.5, 22, 39.8, 47, 59, 64, 69]],
  '86fc8eef25603be129533007f6016968': ['piknik-berdua', 0, 53.8, [4, 13.7, 19.35, 26.8, 36, 43.9, 50.3]],
};
const source = process.argv[2],
  hash = createHash('md5').update(readFileSync(source)).digest('hex');
if (!sources[hash]) throw Error('File tidak sesuai dengan acuan animasi.');
const [slug, offset, duration, cues] = sources[hash];
const dest = fileURLToPath(new URL('../backend/storage/app/private/invites/' + slug + '/', import.meta.url));
mkdirSync(dest, { recursive: true });
const ff = process.env.WCC_FFMPEG || 'ffmpeg',
  common = ['-v', 'error', '-y'];
const raw = ['-pix_fmt', 'yuv420p', '-f', 'rawvideo'];
const frameSize = 720 * 1280 * 1.5;
const clamp = (x) => Math.max(0, Math.min(1, x));
const fps = slug === 'puspa-jawi' ? 25 : 30;
function exec(args) {
  const r = spawnSync(ff, [...common, ...args], { maxBuffer: frameSize * 2 });
  if (r.error || r.status !== 0) throw r.error || Error(r.stderr.toString());
  return r.stdout;
}
const filters = 'scale=720:1280:flags=lanczos,setsar=1';
function anchor(t) {
  const frame = exec(['-ss', String(t), '-i', source, '-vf', filters, '-frames:v', '1', ...raw, 'pipe:1']);
  if (frame.length !== frameSize) throw Error('Missing frame ' + t);
  return frame;
}
// Coordinates in a 180 by 320 view. Blend only the type area into an unlettered
// neighbouring frame, keeping the original animated leaves, puppets and birds.
function patch(buf, clean, rect, edge = 4, shade = 1) {
  const [l, t, r, b] = rect;
  for (const [base, k] of [
    [0, 4],
    [921600, 2],
    [1152000, 2],
  ]) {
    const width = 180 * k;
    const x0 = Math.max(0, Math.floor((l - edge) * k)),
      x1 = Math.min(width, Math.ceil((r + edge) * k));
    for (let y = Math.max(0, (t - edge) * k); y < Math.min(320 * k, (b + edge) * k); y++) {
      const v = clamp(1 + Math.min(y / k - t, b - y / k) / edge);
      for (let x = x0; x < x1; x++) {
        const index = base + y * width + x,
          a = v * clamp(1 + Math.min(x / k - l, r - x / k) / edge);
        const color = base === 0 ? clean[index] * shade : clean[index];
        buf[index] = Math.round(buf[index] + (color - buf[index]) * a * a * (3 - 2 * a));
      }
    }
  }
}
function heritage() {
  const initial = anchor(3.5),
    middle = anchor(41.81),
    last = anchor(61.48),
    end = anchor(67.45);
  return (buf, t) => {
    if (t >= 3.58 && t <= 8.06) {
      patch(buf, initial, [41, 48, 149, 67]);
      // Both names enter from the sides.
      patch(buf, initial, [t < 5.5 ? 0 : 49, 69, t < 5.5 ? 180 : 138, 148], 3);
    }
    if (t >= 33.53 && t < 49.94) {
      patch(buf, middle, [35, 54, 149, 85], 3);
      patch(buf, middle, [26, 86, 156, 118], 3);
      patch(buf, middle, [32, 117, 151, 216], 4);
    }
    if (t > 55.68 && t < 61.46) patch(buf, last, [30, 76, 151, 239], 8);
    if (t >= 67.56) patch(buf, end, [28, 105, 153, 193], 12);
  };
}
// Stabilise the tablet recording using the four visible screen edges. Track
// lateral motion independently at top and bottom to correct keystone distortion.
const tracking = [
  [2.12, 46, 145, 196, 44, 356, 197],
  [3.35, 48, 144, 199, 48, 356, 201],
  [5, 47, 140, 199, 48, 352, 202],
  [5.73, 46, 140, 199, 47, 353, 201],
  [6.4, 44, 141, 197, 44, 354, 200],
  [7.1, 43, 144, 195, 42, 355, 197],
  [7.5, 43, 144, 195, 42, 356, 197],
  [8.5, 42, 143, 195, 43, 356, 198],
  [10, 43, 143, 195, 42, 355, 197],
  [11, 43, 144, 196, 42, 356, 198],
  [12.6, 43, 144, 195, 43, 357, 198],
  [13.7, 42, 150, 194, 43, 362, 198],
  [14.63, 43, 146, 195, 44, 359, 199],
  [15.8, 43, 143, 196, 45, 355, 201],
  [17, 44, 143, 196, 46, 355, 201],
  [18.2, 44, 143, 196, 46, 355, 201],
];
function deskew(input, t) {
  const j = tracking.findIndex((row) => row[0] >= t);
  const next = tracking[j < 0 ? tracking.length - 1 : j],
    prev = tracking[Math.max(0, j - 1)];
  const q = clamp((t - prev[0]) / (next[0] - prev[0] || 1));
  const [, tl, ty, tr, bl, by, br] = prev.map((v, i) => v + (next[i] - v) * q);
  const frame = Buffer.allocUnsafe(frameSize);
  for (const [base, k] of [
    [0, 4],
    [921600, 2],
    [1152000, 2],
  ]) {
    const w = k * 180,
      h = k * 320,
      ratio = k * 0.75;
    for (let y = 0; y < h; y++) {
      const a = y / h,
        v = (ty + (by - ty) * a) * ratio,
        src = base + Math.floor(v) * w;
      const left = (tl + (bl - tl) * a + 2) * ratio,
        step = (((tr - tl) * (1 - a) + (br - bl) * a - 4) * ratio) / w,
        dy = v % 1;
      for (let x = 0; x < w; x++) {
        const u = left + x * step,
          dx = u % 1,
          p = src + Math.floor(u);
        frame[base + y * w + x] = Math.round(
          (1 - dy) * (input[p] * (1 - dx) + input[p + 1] * dx) +
            dy * (input[p + w] * (1 - dx) + input[p + w + 1] * dx),
        );
      }
    }
  }
  return frame;
}
function pendopo() {
  const backdrop = deskew(anchor(15.42), 15.42);
  return (buf, t) => {
    const view = deskew(buf, t);
    if (t >= 15.75) patch(view, backdrop, [53, 112, 132, 234], 12, 1 - 0.43 * clamp((t - 15.75) * 2));
    view.copy(buf);
  };
}
const render =
  slug === 'pendopo-senja'
    ? pendopo()
    : slug === 'puspa-jawi'
      ? heritage()
      : (await import('./picnic-film.mjs')).render;
const dec = spawn(
  ff,
  [
    ...common,
    '-ss',
    String(offset),
    '-i',
    source,
    '-t',
    String(duration),
    '-vf',
    'fps=' + fps + ',' + filters,
    '-an',
    ...raw,
    'pipe:1',
  ],
  { stdio: ['ignore', 'pipe', 'inherit'] },
);
const temp = join(dest, 'render.mp4');
const enc = spawn(
  ff,
  [
    ...common,
    ...raw,
    '-s',
    '720x1280',
    '-r',
    String(fps),
    '-i',
    'pipe:0',
    '-ss',
    String(offset),
    '-i',
    source,
    '-t',
    String(duration),
    '-map',
    '0:v',
    '-map',
    '1:a:0?',
    '-c:v',
    'libx264',
    '-threads',
    '3',
    '-preset',
    'veryfast',
    '-crf',
    '20',
    '-maxrate',
    '2600k',
    '-bufsize',
    '3600k',
    '-g',
    String(fps * 2),
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-c:a',
    'aac',
    '-b:a',
    '96k',
    '-map_metadata',
    '-1',
    '-movflags',
    '+faststart',
    temp,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
);
const status = Promise.all([once(dec, 'exit'), once(enc, 'exit')]);
let frame = Buffer.allocUnsafe(frameSize),
  ptr = 0,
  n = 0;
for await (const chunk of dec.stdout) {
  let start = 0;
  while (start < chunk.length) {
    const len = chunk.copy(frame, ptr, start, Math.min(start + frameSize - ptr, chunk.length));
    start += len;
    ptr += len;
    if (ptr === frameSize) {
      render(frame, offset + n++ / fps);
      if (!enc.stdin.write(frame)) await once(enc.stdin, 'drain');
      ptr = 0;
      frame = Buffer.allocUnsafe(frameSize);
    }
  }
}
enc.stdin.end();
if ((await status).some(([r]) => r !== 0) || ptr || n < duration * fps - 3)
  throw Error('Incomplete video ' + n);
for (const [i, t] of cues.entries()) {
  exec([
    '-ss',
    String(t),
    '-i',
    temp,
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-quality',
    '85',
    join(dest, 'scene-' + i + '.webp'),
  ]);
}
renameSync(temp, join(dest, 'journey.mp4'));
console.log(slug, n + ' frames', fps + ' fps');
