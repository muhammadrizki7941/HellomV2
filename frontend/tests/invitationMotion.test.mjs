import { readFileSync, statSync } from 'node:fs';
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

test('Production film assets include every still and a video-only fast-start MP4', () => {
  for (const [slug, count] of Object.entries({
    'langit-asmara': 6,
    'pendopo-senja': 5,
    'surat-mawar': 2,
    'piknik-berdua': 7,
    'puspa-jawi': 7,
  })) {
    const base = new URL('../public/invite-films/v1/' + slug + '/', import.meta.url);
    for (let n = 0; n < count; n++) assert.ok(statSync(new URL('scene-' + n + '.webp', base)).size > 0);
    const movie = readFileSync(new URL('journey.mp4', base));
    const tracks = movie.subarray(movie.indexOf('moov'), movie.indexOf('mdat'));
    assert.ok(tracks.includes('vide'), slug);
    assert.ok(!tracks.includes('soun'), slug);
  }
});

test('The wax seal track spans the entire opening without jumps', () => {
  const track = JSON.parse(
    readFileSync(new URL('../src/invitations/seal-track.json', import.meta.url), 'utf8'),
  );
  assert.equal(track[0][0], 0);
  assert.equal(track.at(-1)[0], 194);
  for (const [i, [frame, x, y]] of track.entries()) {
    assert.ok(x > 0 && x < 100 && y > 0 && y < 100);
    if (!i) continue;
    const [prev, a, b] = track[i - 1];
    assert.equal(frame - prev, frame === 194 ? 2 : 3);
    assert.ok(Math.hypot(x - a, y - b) < 12);
  }
});

test('Reference chapter artwork is available for both letter themes', () => {
  for (const [slug, artworks] of Object.entries({
    'pendopo-senja': ['portrait', 'together', 'kayon', 'wayang', 'house', 'bride', 'groom', 'closing'],
    'surat-mawar': ['lake', 'villa', 'attire', 'rsvp'],
  })) {
    for (const name of artworks) {
      const file = new URL('../public/invite-films/v1/' + slug + '/' + name + '.webp', import.meta.url);
      assert.equal(readFileSync(file).toString('ascii', 8, 12), 'WEBP', name);
    }
  }
});
