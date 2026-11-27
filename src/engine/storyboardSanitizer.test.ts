import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeMVProject } from './storyboardSanitizer';

test('sanitizeMVProject normalizes invalid enum values, colors, and scene bounds', () => {
  const result = sanitizeMVProject(
    {
      title: 'Test Song',
      bpm: 400,
      scenes: [
        {
          id: 's1',
          title: 'Act 1',
          chapterLabel: '01',
          startTime: 2,
          endTime: 10,
          emotion: 'Melancholy',
          narrativeBeat: 'Rain falls',
          archetype: 'unknown_arch' as never,
          characterAction: 'fly' as never,
          companionPresent: false,
          cameraDrift: 5,
          windStrength: -1,
          lyricStyle: 'unknown' as never,
          palette: {
            skyTop: 'bad-hex',
            skyBottom: '#112233',
            farLayer: '#223344',
            midLayer: '#334455',
            ground: '#101010',
            accent: '#ff9900',
            lightGlow: '#ffffff',
            characterMain: '#cccccc',
            characterScarf: '#ff0000',
          },
          particleConfig: {
            preset: 'lasers' as never,
            density: 2,
            speed: 0,
            glowIntensity: 1,
            bloomRadius: 0.5,
            audioReactivity: 0.5,
            scanlines: true,
            vignette: 0.3,
          },
          props: [],
        },
        {
          id: 's2',
          title: 'Act 2',
          chapterLabel: '02',
          startTime: 10,
          endTime: 20,
          emotion: 'Hope',
          narrativeBeat: 'Dawn rises',
          archetype: 'ocean_pier',
          characterAction: 'look_up',
          companionPresent: true,
          cameraDrift: 0.2,
          windStrength: 0.5,
          lyricStyle: 'float_echo',
          palette: {
            skyTop: '#001122',
            skyBottom: '#224466',
            farLayer: '#112233',
            midLayer: '#335577',
            ground: '#111111',
            accent: '#00ccff',
            lightGlow: '#ffffaa',
            characterMain: '#eeeeee',
            characterScarf: '#ff5500',
          },
          particleConfig: {
            preset: 'starlight',
            density: 0.5,
            speed: 1,
            glowIntensity: 0.8,
            bloomRadius: 0.6,
            audioReactivity: 0.7,
            scanlines: false,
            vignette: 0.2,
          },
          props: [],
        },
      ],
      lyrics: [
        {
          id: 'l1',
          startTime: 1,
          endTime: 8,
          text: '霓虹照亮未寄出的信',
          emotionWeight: 0.8,
        },
        {
          id: 'l2',
          startTime: 16,
          endTime: 25,
          text: '灯塔与海浪唤醒黎明',
          emotionWeight: 0.9,
        },
      ],
      keyframes: [
        {
          id: 'k1',
          time: 10,
          duration: 1,
          effect: 'invalid_fx' as never,
          intensity: 1,
          label: 'Switch',
          tintColor: 'nope',
        },
      ],
    },
    30
  );

  assert.equal(result.duration, 30);
  assert.equal(result.bpm, 200);
  assert.equal(result.scenes[0].startTime, 0);
  assert.equal(result.scenes[1].endTime, 30);
  assert.equal(result.scenes[0].archetype, 'rainy_street');
  assert.equal(result.scenes[0].palette.skyTop, '#0f172a');
  assert.equal(result.scenes[0].particleConfig.preset, 'fireflies');
  assert.equal(result.keyframes[0].effect, 'dither_dissolve');
  assert.equal(result.keyframes[0].tintColor, '#fbbf24');
  assert.deepEqual(
    result.scenes[0].props.map((p) => p.type),
    ['neon_sign', 'letter']
  );
  assert.deepEqual(
    result.scenes[1].props.map((p) => p.type),
    ['lighthouse', 'waves']
  );
});

test('sanitizeMVProject preserves assetPack, custom sprites, weatherEffect, and interactions', () => {
  const result = sanitizeMVProject(
    {
      title: 'Custom World Song',
      assetPack: {
        scriptTitle: 'Custom Script',
        styleNotes: '16-bit',
        protagonist: {
          name: 'Lina',
          role: 'Lead',
          bodyColor: '#38bdf8',
          hairColor: '#0f172a',
          hairStyle: 'long',
          scarfColor: '#f43f5e',
          accentColor: '#fde047',
          accessory: 'lantern',
          description: 'Carries a warm lantern',
        },
        environments: [
          {
            id: 'env-1',
            name: 'Forest Ruins',
            description: 'Mist ruins',
            archetypeFallback: 'starry_hill',
            skyTop: '#050814',
            skyBottom: '#1e293b',
            celestial: 'aurora',
            horizonStyle: 'forest_ruins',
            farColor: '#0f172a',
            midColor: '#1e293b',
            groundColor: '#020617',
            accentColor: '#34d399',
            glowColor: '#fde68a',
            reflectiveGround: false,
          },
        ],
        sprites: [
          {
            id: 'sp-compass',
            name: '星光罗盘',
            description: 'Guides the hero',
            width: 16,
            height: 16,
            palette: { G: '#fbbf24' },
            grid: ['....GGGG....'],
            defaultPlacement: 'character',
            glowColor: '#fbbf24',
          },
        ],
        weatherSummary: 'Aurora',
        vfxSummary: 'Compass glow',
      },
      scenes: [
        {
          id: 's1',
          title: 'Ruins Intro',
          chapterLabel: '01',
          environmentId: 'env-1',
          startTime: 0,
          endTime: 10,
          emotion: 'Wonder',
          narrativeBeat: 'Lantern lights ruins',
          interactionSummary: '罗盘释放极光粒子飘向主角',
          weatherEffect: 'aurora_glow',
          archetype: 'starry_hill',
          characterAction: 'walk',
          companionPresent: false,
          cameraDrift: 0.2,
          windStrength: 0.4,
          lyricStyle: 'cinematic_fade',
          palette: {
            skyTop: '#050814',
            skyBottom: '#1e293b',
            farLayer: '#0f172a',
            midLayer: '#1e293b',
            ground: '#020617',
            accent: '#34d399',
            lightGlow: '#fde68a',
            characterMain: '#38bdf8',
            characterScarf: '#f43f5e',
          },
          particleConfig: {
            preset: 'fireflies',
            density: 0.6,
            speed: 1,
            glowIntensity: 0.8,
            bloomRadius: 0.7,
            audioReactivity: 0.8,
            scanlines: true,
            vignette: 0.3,
          },
          props: [
            {
              type: 'custom_sprite',
              spriteId: 'sp-compass',
              label: '星光罗盘',
              placement: 'character',
              emphasis: 1.1,
              interaction: 'orbit_or_float',
            },
          ],
        },
      ],
      lyrics: [],
      keyframes: [],
    },
    20
  );

  assert.ok(result.assetPack);
  assert.equal(result.assetPack.protagonist.hairStyle, 'long');
  assert.equal(result.assetPack.environments[0].horizonStyle, 'forest_ruins');
  assert.equal(result.assetPack.sprites[0].grid.length, 16);
  assert.equal(result.scenes[0].weatherEffect, 'aurora_glow');
  assert.equal(result.scenes[0].interactionSummary, '罗盘释放极光粒子飘向主角');
  assert.equal(result.scenes[0].props[0].type, 'custom_sprite');
  assert.equal(result.scenes[0].props[0].spriteId, 'sp-compass');
  assert.equal(result.scenes[0].props[0].interaction, 'orbit_or_float');
});

test('sanitizeMVProject subdivides stretched trailing scenes and infers dynamic choreography/staging', () => {
  const result = sanitizeMVProject(
    {
      title: '翠花故事测试',
      scenes: [
        {
          id: 's1',
          title: '急刹瞬间',
          chapterLabel: '01',
          startTime: 0,
          endTime: 20,
          emotion: '震惊',
          narrativeBeat: '一辆宝马急刹',
          archetype: 'rainy_street',
          characterAction: 'walk',
          companionPresent: true,
          cameraDrift: 0.3,
          windStrength: 0.4,
          lyricStyle: 'bounce_beat',
          palette: {
            skyTop: '#0f172a',
            skyBottom: '#1e293b',
            farLayer: '#111827',
            midLayer: '#334155',
            ground: '#090d16',
            accent: '#f59e0b',
            lightGlow: '#fde68a',
            characterMain: '#cbd5e1',
            characterScarf: '#ef4444',
          },
          particleConfig: {
            preset: 'fireflies',
            density: 0.5,
            speed: 1,
            glowIntensity: 0.7,
            bloomRadius: 0.6,
            audioReactivity: 0.8,
            scanlines: true,
            vignette: 0.3,
          },
          props: [],
        },
        {
          id: 's2',
          title: '冻结尾段',
          chapterLabel: '02',
          startTime: 20,
          endTime: 129,
          emotion: '伤感',
          narrativeBeat: '回忆不断展开',
          archetype: 'starry_hill',
          characterAction: 'walk',
          companionPresent: true,
          cameraDrift: 0.2,
          windStrength: 0.3,
          lyricStyle: 'cinematic_fade',
          palette: {
            skyTop: '#0f172a',
            skyBottom: '#1e293b',
            farLayer: '#111827',
            midLayer: '#334155',
            ground: '#090d16',
            accent: '#38bdf8',
            lightGlow: '#fde68a',
            characterMain: '#cbd5e1',
            characterScarf: '#f97316',
          },
          particleConfig: {
            preset: 'rain',
            density: 0.5,
            speed: 1,
            glowIntensity: 0.7,
            bloomRadius: 0.6,
            audioReactivity: 0.8,
            scanlines: true,
            vignette: 0.3,
          },
          props: [],
        },
      ],
      lyrics: [
        { id: 'l1', startTime: 2, endTime: 10, text: '一辆宝马急刹停在眼前', emotionWeight: 0.8 },
        { id: 'l2', startTime: 22, endTime: 36, text: '骑着摩托去小卖部给你买红河', emotionWeight: 0.8 },
        { id: 'l3', startTime: 40, endTime: 56, text: '偷大爹的西瓜差点被发现', emotionWeight: 0.9 },
        { id: 'l4', startTime: 60, endTime: 78, text: '我跪下问你为啥离开', emotionWeight: 0.9 },
        { id: 'l5', startTime: 84, endTime: 105, text: '寨子姑娘多一起跳舞', emotionWeight: 0.7 },
        { id: 'l6', startTime: 110, endTime: 128, text: '一个人在镜子前流泪', emotionWeight: 0.9 },
      ],
      keyframes: [],
    },
    129
  );

  assert.ok(result.scenes.length >= 6, `Expected >=6 scenes, got ${result.scenes.length}`);
  assert.equal(result.scenes[0].choreography, 'vehicle_conflict');
  assert.equal(result.scenes[0].emoteBubble, 'question');
  assert.ok(result.scenes.some((s) => s.choreography === 'sneak_and_caught'));
  assert.ok(result.scenes.some((s) => s.choreography === 'kneel_and_depart'));
  assert.ok(result.scenes.some((s) => s.choreography === 'reminisce_ghost' && s.emoteBubble === 'raincloud'));
});

