import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGranularShotCount, detectBeatTimestamps } from './beatDetector';

test('detectBeatTimestamps extracts spaced energy peaks within song bounds', () => {
  const peaks = new Array(80).fill(0.3);
  peaks[10] = 0.92;
  peaks[28] = 0.88;
  peaks[52] = 0.95;
  peaks[68] = 0.86;

  const beats = detectBeatTimestamps(peaks, 40, 100);
  assert.ok(beats.length >= 3);
  for (const t of beats) {
    assert.ok(t >= 1.2 && t <= 38.8);
  }
  for (let i = 1; i < beats.length; i++) {
    assert.ok(beats[i] > beats[i - 1]);
  }
});

test('detectBeatTimestamps falls back cleanly to BPM grid on smooth audio', () => {
  const flat = new Array(120).fill(0.5);
  const beats = detectBeatTimestamps(flat, 44, 96);
  assert.ok(beats.length >= 10);
});

test('computeGranularShotCount scales cleanly to fine-grained shot density', () => {
  const demo = computeGranularShotCount(44, 6, 8);
  assert.ok(demo.target >= 11);
  assert.ok(demo.max >= demo.target);

  const full = computeGranularShotCount(180, 24, 14);
  assert.ok(full.target >= 24);
  assert.ok(full.target <= 36);
});
