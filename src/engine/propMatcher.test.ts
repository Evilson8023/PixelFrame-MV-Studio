import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRecommendedSceneCount,
  extractPropsFromLyrics,
  getOverlappingLyricsText,
  inferStoryStagingFromText,
  mergeSceneProps,
} from './propMatcher';

test('computeRecommendedSceneCount scales densely for short and full songs', () => {
  const shortSong = computeRecommendedSceneCount(44, 6);
  assert.ok(shortSong.target >= 8);
  assert.ok(shortSong.max >= shortSong.target);

  const fullSong = computeRecommendedSceneCount(195, 22);
  assert.ok(fullSong.target >= 12);
  assert.ok(fullSong.target <= 16);
});

test('extractPropsFromLyrics detects concrete objects in chronological order', () => {
  const props = extractPropsFromLyrics(
    '霓虹落进积水里，倒映着未寄出的信，风吹起旧围巾'
  );
  assert.deepEqual(
    props.map((p) => p.type),
    ['neon_sign', 'letter', 'scarf']
  );

  const endingProps = extractPropsFromLyrics('推开旧窗，晨光正好落在琴弦上');
  assert.deepEqual(
    endingProps.map((p) => p.type),
    ['window', 'guitar']
  );

  const vehicleProps = extractPropsFromLyrics('骑着摩托经过路口，一辆宝马急刹停在眼前');
  assert.deepEqual(
    vehicleProps.map((p) => p.type),
    ['motorcycle', 'car']
  );
});

test('extractPropsFromLyrics supports English object keywords and caps count', () => {
  const props = extractPropsFromLyrics(
    'Take my camera and coffee cup by the train under the moon with a rose',
    3
  );
  assert.equal(props.length, 3);
  assert.equal(props[0].type, 'camera');
  assert.equal(props[1].type, 'coffee_cup');
  assert.equal(props[2].type, 'train');
});

test('mergeSceneProps preserves existing props and supplements missing lyric objects', () => {
  const merged = mergeSceneProps(
    [
      {
        type: 'letter',
        label: '手写信笺',
        placement: 'foreground',
        emphasis: 1.1,
      },
    ],
    '站台钟声敲碎了黄昏，未寄出的信还在口袋里',
    4
  );

  assert.equal(merged.length, 2);
  assert.equal(merged[0].label, '手写信笺');
  assert.equal(merged[1].type, 'clock');
});

test('getOverlappingLyricsText collects lyrics within scene bounds', () => {
  const text = getOverlappingLyricsText(
    [
      { id: '1', startTime: 0.5, endTime: 4.5, text: '第一句流星', emotionWeight: 0.5 },
      { id: '2', startTime: 5.0, endTime: 9.0, text: '第二句列车', emotionWeight: 0.8 },
    ],
    4.8,
    10
  );
  assert.equal(text, '第二句列车');
});

test('inferStoryStagingFromText maps vivid lyrics to choreography, emotions, bubbles, and landmarks', () => {
  const bmwCrash = inferStoryStagingFromText('一辆宝马急刹停在眼前', 0, true);
  assert.equal(bmwCrash.choreography, 'vehicle_conflict');
  assert.equal(bmwCrash.characterAction, 'fall_down');
  assert.equal(bmwCrash.characterEmotion, 'dizzy');
  assert.equal(bmwCrash.emoteBubble, 'question');
  assert.equal(bmwCrash.sceneLandmark, 'city_road_cross');

  const melon = inferStoryStagingFromText('偷偷去偷大爹的西瓜结果被发现', 1, true);
  assert.equal(melon.choreography, 'sneak_and_caught');
  assert.equal(melon.characterAction, 'crouch_sneak');
  assert.equal(melon.emoteBubble, 'sweat');
  assert.equal(melon.sceneLandmark, 'watchtower_guard');

  const snackGift = inferStoryStagingFromText('去小卖部给你买两包红河', 2, true);
  assert.equal(snackGift.choreography, 'meet_exchange');
  assert.equal(snackGift.emoteBubble, 'heart');
  assert.equal(snackGift.sceneLandmark, 'snack_stall');

  const moto = inferStoryStagingFromText('骑着摩托带你走遍寨子', 3, true);
  assert.equal(moto.choreography, 'ride_together');
  assert.equal(moto.characterAction, 'ride_moto');
});
