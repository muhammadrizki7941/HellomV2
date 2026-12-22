// Rectify the invitation shown *inside* the supplied device recordings.
// Source measurements are in the 160x260 and 168x270 viewfinder crops below.
import { spawnSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const [rose, court] = process.argv.slice(2);
for (const [file, digest] of [
  [rose, '148e4d59c632db90da7b92d788d31219'],
  [court, '6ff2be03abff50cf38104b7b001f73e3'],
]) {
  if (!file || createHash('md5').update(readFileSync(file)).digest('hex') !== digest)
    throw Error('Expected the original Surat Mawar (1080p) and Pendopo Senja references.');
}
const root = fileURLToPath(new URL('../frontend/public/invite-films/v1/', import.meta.url));
const seal = join(root, 'surat-mawar'),
  palace = join(root, 'pendopo-senja');
mkdirSync(seal, { recursive: true });
mkdirSync(palace, { recursive: true });
const ff = process.env.WCC_FFMPEG || 'ffmpeg',
  common = ['-y', '-v', 'error'];
function run(args, input) {
  const result = spawnSync(ff, [...common, ...args], { input, maxBuffer: 16 * 1024 * 1024 });
  if (result.status !== 0) throw result.error || Error(result.stderr.toString());
  return result.stdout;
}
const rgb = ['-pix_fmt', 'rgb24', '-f', 'rawvideo'];
const view = 'crop=640:1040:240:640';
const clamp = (t) => Math.max(0, Math.min(1, t));
function sample(rows, t) {
  let i = rows.findIndex((r) => r[0] >= t);
  if (i < 0) return rows.at(-1);
  if (!i) return rows[0];
  const a = rows[i - 1],
    b = rows[i];
  return a.map((v, j) => v + ((b[j] - v) * (t - a[0])) / (b[0] - a[0]));
}
// Four corners clockwise from top left, followed by the centre of the moving seal.
const keys = [
  [1, 28, 39, 124, 40, 139, 224, 28, 228, 82, 131],
  [2.5, 28, 39, 125, 39, 139, 224, 28, 228, 82, 131],
  [2.9, 28, 39, 125, 39, 139, 224, 28, 228, 82, 131],
  [3.15, 26, 38, 125, 39, 140, 226, 28, 230, 82, 131],
  [3.4, 24, 35, 126, 36, 141, 226, 26, 230, 81, 130],
  [3.65, 22, 33, 126, 34, 142, 228, 25, 232, 81, 130],
  [3.9, 19, 29, 127, 30, 143, 230, 24, 235, 81, 128],
  [4.15, 16, 24, 127, 25, 145, 231, 22, 237, 80, 125],
  [4.4, 15, 21, 127, 22, 146, 232, 21, 237, 79, 120],
  [4.65, 13, 17, 127, 19, 147, 233, 20, 239, 78, 111],
  [4.9, 12, 15, 127, 16, 148, 233, 19, 239, 79, 102],
  [5.15, 11, 14, 127, 15, 148, 233, 19, 239, 78, 94],
  [5.4, 11, 14, 127, 15, 148, 233, 19, 239, 78, 85],
  [5.65, 11, 14, 127, 15, 148, 233, 19, 239, 78, 77],
  [5.9, 11, 14, 127, 15, 148, 233, 19, 239, 78, 72],
  [7.8, 11, 14, 127, 15, 148, 233, 19, 239, 78, 72],
];
function rectify(raw, stride, scale, quad, w, h) {
  const out = Buffer.allocUnsafe(w * h * 3);
  const [a, b, c, d, e, f, g, k] = quad;
  for (let j = 0; j < h; j++) {
    const t = j / h,
      x = (a + (g - a) * t) * scale,
      y = (b + (k - b) * t) * scale;
    const dx = ((c + (e - c) * t) * scale - x) / w,
      dy = ((d + (f - d) * t) * scale - y) / w;
    for (let i = 0; i < w; i++) {
      const u = x + dx * i,
        v = y + dy * i,
        l = Math.floor(u),
        m = Math.floor(v);
      const p = (m * stride + l) * 3,
        X = u - l,
        Y = v - m;
      for (let q = 0; q < 3; q++) {
        const r = p + q,
          s = r + stride * 3;
        out[(j * w + i) * 3 + q] = Math.round(
          (1 - Y) * ((1 - X) * raw[r] + X * raw[r + 3]) + Y * ((1 - X) * raw[s] + X * raw[s + 3]),
        );
      }
    }
  }
  return out;
}
function still(file, t, quad, name, w, h) {
  const isRose = file === rose;
  const raw = run([
    '-ss',
    String(t),
    '-i',
    file,
    '-vf',
    isRose ? view : 'crop=504:810:96:330',
    '-frames:v',
    '1',
    ...rgb,
    '-',
  ]);
  const buf = rectify(raw, isRose ? 640 : 504, isRose ? 4 : 3, quad, w, h);
  if (name) save(buf, w, h, join(isRose ? seal : palace, name + '.webp'));
  return buf;
}
function save(buf, w, h, dest) {
  run([...rgb, '-s', w + 'x' + h, '-i', '-', '-frames:v', '1', '-quality', '90', dest], buf);
}
const w = 540,
  h = 960;
// Reconstruct unlettered areas of the parchment using nearby paper tones.
const card = still(rose, 8.61, [16, 18, 125, 20, 146, 228, 21, 237], null, w, h);
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const u = x / w,
      v = y / h,
      p = 3 * (w * y + x);
    const central =
      clamp((0.36 - Math.abs(u - 0.5)) * 19) * clamp((v - 0.146) * 28) * clamp((0.666 - v) * 18);
    const hint = clamp((0.22 - Math.abs(u - 0.5)) * 16) * clamp((v - 0.634) * 40) * clamp((0.782 - v) * 38);
    const grain = 1.8 * Math.sin((x * 151 + y * 19) * (y + 4));
    for (let c = 0; c < 3; c++) {
      const paper = [248, 211, 179][c] - 24 * Math.abs(u - 0.42) - 18 * Math.abs(v - 0.44) + grain;
      card[p + c] = Math.round(card[p + c] * (1 - central) + central * paper);
      const side = clamp((u - 0.28) / 0.44);
      const shore = card[3 * (w * y + 123) + c] * (1 - side) + card[3 * (w * y + 411) + c] * side;
      card[p + c] = Math.round(card[p + c] * (1 - hint) + hint * (shore * 0.83 + paper * 0.17 + grain));
      if (u > 0.78 && v > 0.78) {
        const blend = clamp((u - 0.78) * 22) * clamp((v - 0.78) * 22);
        card[p + c] = Math.round(card[p + c] * (1 - blend) + card[3 * (w * y + w - 1 - x) + c] * blend);
      }
    }
  }
save(card, w, h, join(seal, 'scene-1.webp'));
// Sample only the artwork, excluding browser bars, controls, names and venue addresses.
still(rose, 16.05, [25, 86, 141, 87, 145, 144, 25, 143], 'villa', 480, 218);
still(rose, 18.88, [42, 69, 123, 69, 126, 132, 43, 132], 'attire', 330, 254);
still(rose, 20.27, [66, 85, 107, 85, 109, 128, 67, 128], 'rsvp', 164, 172);
still(rose, 10.9, [17, 39, 132, 40, 134, 107, 18, 108], 'lake', 470, 268);
still(court, 1, [7, 51, 155, 51, 155, 193, 7, 193], 'portrait', 445, 427);
still(court, 21.5, [12, 77, 153, 76, 153, 207, 12, 207], 'together', 428, 390);
still(court, 27, [61, 55, 112, 55, 112, 119, 61, 119], 'bride', 154, 183);
still(court, 29, [61, 78, 112, 78, 112, 143, 61, 143], 'groom', 154, 195);
still(court, 35, [50, 27, 115, 28, 115, 63, 50, 62], 'house', 192, 122);
still(court, 54.8, [9, 29, 151, 30, 151, 194, 9, 194], 'closing', 426, 492);
still(court, 19.85, [12, 13, 153, 13, 153, 76, 12, 76], 'kayon', 424, 189);
still(court, 27, [17, 15, 42, 15, 42, 254, 17, 254], 'wayang', 95, 697);
const dec = spawn(
  ff,
  [...common, '-ss', '1.2', '-i', rose, '-vf', view + ',fps=30', '-frames:v', '195', ...rgb, '-'],
  { stdio: ['ignore', 'pipe', 'inherit'] },
);
const enc = spawn(
  ff,
  [
    ...common,
    ...rgb,
    '-s',
    '540x960',
    '-r',
    '30',
    '-i',
    '-',
    '-an',
    '-c:v',
    'libx264',
    '-threads',
    '3',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '18',
    '-movflags',
    '+faststart',
    join(seal, 'journey.mp4'),
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
);
const done = Promise.all([once(dec, 'exit'), once(enc, 'exit')]);
const frame = Buffer.alloc(640 * 1040 * 3),
  track = [];
let off = 0,
  n = 0;
for await (const part of dec.stdout) {
  for (let j = 0; j < part.length;) {
    const count = part.copy(frame, off, j);
    j += count;
    off += count;
    if (off !== frame.length) continue;
    off = 0;
    const t = 1.2 + n / 30;
    const [, a, b, c, d, e, f, g, k, cx, cy] = sample(keys, t);
    const buf = rectify(frame, 640, 4, [a, b, c, d, e, f, g, k], w, h);
    const v = (cy - (b + d) * 0.5) / ((f + k - b - d) * 0.5);
    const u = (cx - a - (g - a) * v) / (c - a + (e - c - g + a) * v);
    // Remove the example monogram. The viewer draws the couple's initials on this track.
    for (let y = Math.floor(v * h) - 87; y < v * h + 87; y++)
      for (let x = Math.floor(u * w) - 87; x < u * w + 87; x++) {
        const p = 3 * (w * y + x),
          r = Math.hypot(x - u * w, y - v * h);
        const alpha = clamp((76 - r) / 11);
        for (let q = 0; q < 3; q++) {
          const gold = [242, 201, 164][q] - r * 0.27 + 10 * clamp(t - 4.5) + 2 * Math.sin((x + y * 37) * y);
          buf[p + q] = Math.round(alpha * gold + (1 - alpha) * buf[p + q]);
        }
      }
    track.push([n, +(u * 100).toFixed(2), +(v * 100).toFixed(2)]);
    if (!n) save(buf, w, h, join(seal, 'scene-0.webp'));
    if (!enc.stdin.write(buf)) await once(enc.stdin, 'drain');
    n++;
  }
}
enc.stdin.end();
if ((await done).some(([code]) => code !== 0) || n !== 195) throw Error('Incomplete opening');
writeFileSync(
  new URL('../frontend/src/invitations/seal-track.json', import.meta.url),
  JSON.stringify(track.filter((_, i) => i % 3 === 0 || i === n - 1)) + '\n',
);
console.log('Surat Mawar', n, 'frames');
