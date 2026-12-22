import test from 'node:test';
import assert from 'node:assert/strict';
import { perspective, servicePose } from '../src/components/site/serviceDepth.mjs';

const stops = [[], [0, 1, 2], [1, 2, 3], [3, 4]];
for (const [w, h] of [
  [320, 560],
  [390, 844],
  [736, 610],
  [1360, 800],
]) {
  test('Service camera preserves depth, selection and reverse travel at ' + w + 'px', () => {
    const at = (t) => Array.from({ length: 5 }, (_, i) => servicePose(i, t, w, h));
    const project = (item) => [w / 2 + item.x * item.size, h / 2 + item.y * item.size];
    const frames = Array.from({ length: 301 }, (_, i) => at(i / 100));
    for (let i = 300; i >= 0; i--) {
      const objects = at(i / 100);
      assert.deepEqual(objects, frames[i]);
      for (const item of objects) {
        assert.ok(item.z < perspective);
        assert.ok(Object.values(item).every((v) => typeof v === 'boolean' || Number.isFinite(v)));
        if (!item.selectable) continue;
        const [x, y] = project(item);
        assert.ok(x > 0 && x < w && y > 0 && y < h && item.opacity > 0.45);
      }
    }
    const [tech, film, letter] = at(1);
    assert.ok(tech.z > film.z && film.z > letter.z);
    assert.ok(tech.x > 0 && film.x < 0 && letter.y > film.y);
    stops.forEach((indices, i) => {
      assert.deepEqual(
        at(i).flatMap((item, n) => (item.selectable ? [n] : [])),
        indices,
      );
    });
  });
}
