import { test } from 'node:test';
import assert from 'node:assert/strict';
import { picnicPose } from '../src/invitations/picnicTrack.mjs';

test('Picnic titles occupy the correct props when paused at each chapter', () => {
  for (const [i, at] of [4, 13.7, 19.35, 26.8, 36, 43.9, 50.3].entries()) {
    const box = picnicPose(i, at);
    if (i === 5) {
      assert.equal(box, null);
      continue;
    }
    const [x, y, w, h, angle] = box;
    assert.ok(x > 0 && x < 180 && y > 0 && y < 320 && w > 0 && h > 0 && Number.isFinite(angle));
  }
  assert.deepEqual(picnicPose(0, 4), [75, 59, 61, 65, -15]);
  assert.deepEqual(picnicPose(4, 36), [90, 136, 82, 62, 2]);
});
test('The card moves continuously at video frame rate and hides between shots', () => {
  for (let i = 0; i < 7; i++) {
    let prev = null;
    for (let n = 0; n < 1611; n++) {
      const box = picnicPose(i, n / 30);
      if (box && prev) assert.ok(box.every((v, k) => Number.isFinite(v) && Math.abs(v - prev[k]) < 12));
      prev = box;
    }
  }
  assert.equal(picnicPose(0, 6), null);
  assert.equal(picnicPose(4, 40.5), null);
});
