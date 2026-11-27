import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bayerThreshold,
  formatTimestamp,
  getActiveLyricAtTime,
  getActiveSceneAtTime,
  getActiveTransitionAtTime,
  lerpColor,
  normalizeSceneBounds,
  parseLyricsToTimeline,
  rebalanceStretchedScenes,
} from './timelineMath';
import { DEMO_PROJECT, DEMO_RAW_LYRICS } from './demoProject';

test('formatTimestamp formats minutes, seconds, and tenths consistently', () => {
  assert.equal(formatTimestamp(0), '00:00.0');
  assert.equal(formatTimestamp(65.4), '01:05.4');
  assert.equal(formatTimestamp(-3), '00:00.0');
});

test('lerpColor interpolates endpoints and midpoint accurately', () => {
  assert.equal(lerpColor('#000000', '#ffffff', 0), '#000000');
  assert.equal(lerpColor('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(lerpColor('#000000', '#fe0000', 0.5), '#7f0000');
});

test('bayerThreshold stays strictly inside [0, 1)', () => {
  for (let y = -2; y < 8; y++) {
    for (let x = -2; x < 8; x++) {
      const val = bayerThreshold(x, y);
      assert.ok(val >= 0 && val < 1, `Expected [0, 1), got ${val}`);
    }
  }
});

test('parseLyricsToTimeline parses LRC timestamps accurately', () => {
  const parsed = parseLyricsToTimeline(DEMO_RAW_LYRICS, 44);
  assert.equal(parsed.length, 6);
  assert.equal(parsed[0].startTime, 1);
  assert.ok(parsed[0].endTime > parsed[0].startTime);
  assert.ok(parsed[5].endTime <= 44);
});

test('parseLyricsToTimeline distributes plain text lines across duration', () => {
  const plain = '第一句歌词\n第二句歌词\n第三句歌词';
  const parsed = parseLyricsToTimeline(plain, 30);
  assert.equal(parsed.length, 3);
  assert.ok(parsed[0].startTime < parsed[1].startTime);
  assert.ok(parsed[1].startTime < parsed[2].startTime);
  assert.ok(parsed[2].endTime <= 30);
});

test('getActiveSceneAtTime resolves correct scene and local progress', () => {
  const hit1 = getActiveSceneAtTime(DEMO_PROJECT.scenes, 1.75);
  assert.ok(hit1);
  assert.equal(hit1.scene.id, 'scene-1');
  assert.equal(hit1.progress, 0.5);

  const hit7 = getActiveSceneAtTime(DEMO_PROJECT.scenes, 23.45);
  assert.ok(hit7);
  assert.equal(hit7.scene.id, 'scene-7');
  assert.equal(hit7.progress, 0.5);
});

test('getActiveTransitionAtTime detects keyframe window and scene pair', () => {
  const inactive = getActiveTransitionAtTime(DEMO_PROJECT, 5.2);
  assert.equal(inactive, null);

  const active = getActiveTransitionAtTime(DEMO_PROJECT, 7.2);
  assert.ok(active);
  assert.equal(active.keyframe.id, 'kf-2');
  assert.equal(active.keyframe.effect, 'pixel_wipe');
  assert.equal(active.fromScene.id, 'scene-2');
  assert.equal(active.toScene.id, 'scene-3');
  assert.ok(Math.abs(active.progress - 0.5) < 0.05);
});

test('getActiveLyricAtTime resolves active and upcoming lyrics', () => {
  const hit = getActiveLyricAtTime(DEMO_PROJECT.lyrics, 2.5);
  assert.ok(hit.current);
  assert.equal(hit.current.id, 'lyric-1');
  assert.equal(hit.next?.id, 'lyric-2');

  const gap = getActiveLyricAtTime(DEMO_PROJECT.lyrics, 0.2);
  assert.equal(gap.current, null);
  assert.equal(gap.next?.id, 'lyric-1');
});

test('normalizeSceneBounds produces contiguous scenes covering [0, duration]', () => {
  const normalized = normalizeSceneBounds(DEMO_PROJECT.scenes, 60);
  assert.equal(normalized[0].startTime, 0);
  assert.equal(normalized[normalized.length - 1].endTime, 60);
  for (let i = 1; i < normalized.length; i++) {
    assert.equal(normalized[i].startTime, normalized[i - 1].endTime);
  }
});

test('rebalanceStretchedScenes subdivides a 108s frozen trailing scene along lyrics', () => {
  const baseScene = DEMO_PROJECT.scenes[0];
  const collapsed = [
    { ...baseScene, id: 's1', startTime: 0, endTime: 4 },
    { ...baseScene, id: 's2', startTime: 4, endTime: 21 },
    { ...baseScene, id: 's3', startTime: 21, endTime: 129 },
  ];
  const lyrics = Array.from({ length: 16 }, (_, i) => ({
    id: `l-${i + 1}`,
    startTime: 22 + i * 6.5,
    endTime: 27.5 + i * 6.5,
    text: `第${i + 1}句歌词剧情推进`,
    emotionWeight: 0.7,
  }));

  const balanced = rebalanceStretchedScenes(collapsed, lyrics, 129);
  assert.ok(balanced.length >= 10, `Expected >=10 scenes, got ${balanced.length}`);
  assert.equal(balanced[0].startTime, 0);
  assert.equal(balanced[balanced.length - 1].endTime, 129);
  for (const s of balanced) {
    assert.ok(s.endTime - s.startTime <= 21, `Scene ${s.id} still too long: ${s.endTime - s.startTime}`);
  }
});
