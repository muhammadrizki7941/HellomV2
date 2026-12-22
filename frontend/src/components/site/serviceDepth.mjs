// Each camera stop sets x and y (percent of the stage), relative size and opacity.
// The order matches spaceServices, even when objects pass one another.
const stops = [
  [
    [72, 51, 1, 1],
    [27, 37, 0.77, 0.96],
    [38, 71, 0.62, 0.89],
    [58, 48, 0.14, 0],
    [50, 50, 0.1, 0],
  ],
  [
    [125, 70, 1.85, 0],
    [22, 39, 0.91, 0.97],
    [70, 48, 0.91, 1],
    [41, 71, 0.72, 0.96],
    [52, 32, 0.4, 0.72],
  ],
  [
    [133, 74, 2, 0],
    [-33, 17, 1.82, 0],
    [119, 12, 1.72, 0],
    [30, 58, 1, 1],
    [72, 41, 0.88, 1],
  ],
];
export const clamp = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
export const depth = 1.15;
export const perspective = 780;

export function servicePose(i, progress, width, height) {
  const t = clamp(progress / 3) * 3;
  const enter = smooth((t - 0.45) / 0.55);
  const stop = Math.min(1, Math.max(0, Math.floor(t) - 1));
  const f = clamp(t - 1 - stop);
  const blend = 0.72 * f + 0.28 * smooth(f);
  const from = stops[stop][i],
    to = stops[stop + 1][i];
  let [x, y, s, alpha] = from.map((a, k) => a + (to[k] - a) * blend);
  if (width < 470 && i === 1) x += 3;
  s *= 1 - (1 - enter) * (0.57 + Math.max(0, (1 - s) * 0.6) * 0.37);
  s = Math.max(0.12, s * (1 + Math.max(-0.2, Math.min(0.2, s - 1)) * (depth - 1)));
  x = 50 + (x - 50) * (0.46 + 0.54 * enter);
  y = 50 + (y - 50) * (0.46 + 0.54 * enter);
  const margin = Math.min(x, 100 - x);
  if (i === 4) alpha *= smooth((s - 0.26) / 0.17);
  alpha *= 1 - smooth((s - 1.08) / 0.55);
  const label = smooth((margin - 15) / 6) * smooth((s - 0.38) / 0.14) * smooth((enter - 0.45) / 0.45);
  // Project from the camera plane so lateral positions stay predictable on narrow screens.
  return {
    x: ((x - 50) * width) / (100 * s),
    y: ((y - 50) * height) / (100 * s),
    z: perspective * (1 - 1 / s),
    yaw: (50 - x) * 0.36 * depth,
    opacity: clamp(alpha),
    size: s,
    label,
    fontScale: Math.min(1.49, s ** -0.78),
    action: smooth((s - 0.64) / 0.09),
    selectable: alpha > 0.48 && label > 0.45 && enter > 0.65,
  };
}
