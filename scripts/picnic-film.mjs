import { picnicPose, interpolate } from '../frontend/src/invitations/picnicTrack.mjs';
// The other stationery is already on the blanket before the camera reaches it.
const notebook = [
  [0, 130, 156, 12],
  [5.5, 139, 165, 13],
  [7, 147, 181, 16],
  [8, 159, 197, 18],
  [9, 174, 222, 22],
  [10, 189, 251, 25],
  [11, 195, 278, 34],
  [11.5, 185, 293, 36],
  [11.75, 177, 295, 38],
  [12, 174, 288, 38],
  [12.5, 159, 263, 38],
  [13, 144, 241, 38],
  [13.5, 139, 233, 38],
  [14.5, 138, 223, 38],
  [14.75, 140, 228, 38],
  [15, 141, 240, 38],
  [15.25, 146, 258, 38],
  [15.5, 163, 291, 38],
  [15.75, 203, 317, 36],
  [21.2, 201, 320, 36],
  [21.5, 173, 296, 34],
  [21.75, 179, 267, 31],
  [22, 199, 233, 30],
  [39.35, 139, 207, 31],
  [39.5, 149, 208, 29],
  [40, 161, 217, 26],
  [40.5, 161, 275, 29],
  [40.75, 149, 328, 34],
  [46.3, 161, 337, 37],
  [46.5, 164, 292, 34],
  [46.75, 164, 259, 31],
  [47, 163, 233, 27],
  [47.5, 162, 198, 22],
  [48, 157, 178, 18],
  [48.5, 155, 173, 15],
  [49.5, 155, 178, 14],
  [50, 148, 176, 14],
  [51, 138, 163, 13],
  [52, 133, 154, 12],
  [53.8, 126, 150, 11],
].map(([t, x, y, w]) => [t, x, y, w, w * 0.69, -24]);
const petal = [
  [0, 71, 142, 12],
  [5, 61, 193, 17],
  [6, 52, 229, 18],
  [6.5, 48, 248, 19],
  [7, 44, 259, 21],
  [7.5, 38, 280, 23],
  [8, 30, 307, 25],
  [8.5, 20, 342, 28],
  [47.1, -18, 338, 32],
  [47.5, 10, 319, 27],
  [47.75, 27, 286, 24],
  [48, 38, 273, 22],
  [48.5, 48, 255, 21],
  [49, 52, 258, 21],
  [49.75, 55, 253, 20],
  [50, 54, 245, 20],
  [51, 60, 217, 17],
  [52, 65, 202, 16],
  [53.8, 68, 191, 15],
].map(([t, x, y, w]) => [t, x, y, w, w * 0.58, -42]);
const colors = [
  [224, 113, 137],
  [214, 98, 141],
  [227, 123, 132],
  [188, 125, 151],
  [207, 120, 139],
  null,
  [219, 113, 136],
];
export function render(frame, t) {
  for (const i of [0, 1, 2, 3, 4, 6]) {
    const smallBook =
      i === 4 && (t < 15.75 || (t >= 21.2 && t <= 22) || (t >= 39.35 && t <= 40.75) || t >= 46.3);
    const smallCard = i === 3 && ((t >= 6 && t <= 8.5) || t >= 47.1);
    const pos = smallBook ? interpolate(notebook, t) : smallCard ? interpolate(petal, t) : picnicPose(i, t);
    if (!pos) continue;
    const [cx, cy, w, h, angle] = pos;
    const a = Math.cos((angle * Math.PI) / 180),
      b = Math.sin((angle * Math.PI) / 180);
    const feather = i === 1 || i === 2 ? 12 : Math.min(5, w * 0.09);
    const xRadius = w * 0.5 + feather,
      yRadius = h * (i === 4 ? 0.55 : 0.5) + feather;
    const radius = Math.hypot(xRadius, yRadius);
    for (const [channel, base, k] of [
      [0, 0, 4],
      [1, 921600, 2],
      [2, 1152000, 2],
    ]) {
      const left = Math.max(0, Math.floor((cx - radius) * k)),
        right = Math.min(180 * k, (cx + radius) * k);
      const color = smallBook ? [205, 114, 137][channel] : colors[i][channel];
      for (
        let y = Math.max(0, Math.floor((cy - radius) * k));
        y < Math.min(320 * k, (cy + radius) * k);
        y++
      ) {
        const dy = y / k - cy;
        for (let x = left; x < right; x++) {
          const dx = x / k - cx;
          const edge = Math.min(xRadius - Math.abs(a * dx + b * dy), yRadius - Math.abs(a * dy - b * dx));
          if (edge <= 0) continue;
          const p = base + y * 180 * k + x,
            alpha = Math.min(1, edge / feather);
          frame[p] = Math.round(frame[p] + (color - frame[p]) * alpha * alpha * (3 - 2 * alpha));
        }
      }
    }
  }
}
