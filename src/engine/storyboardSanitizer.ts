import type {
  CameraFraming,
  CelestialType,
  CharacterAction,
  CharacterEmotion,
  ChoreographyType,
  CustomCharacterDesign,
  CustomEnvironmentBlueprint,
  EmoteBubbleType,
  HorizonStyle,
  InteractionType,
  LyricAnimationStyle,
  MVProject,
  ParticlePreset,
  PixelAssetPack,
  SceneArchetype,
  SceneLandmarkType,
  ShotInteraction,
  StoryboardScene,
  TransitionEffect,
  TransitionKeyframe,
  WeatherEffectType,
} from '../types/mv';
import { normalizeCustomPixelSprite } from './pixelSpriteRenderer';
import { clamp, rebalanceStretchedScenes } from './timelineMath';
import {
  getOverlappingLyricsText,
  inferStoryStagingFromText,
  mergeSceneProps,
} from './propMatcher';

const ARCHETYPES: SceneArchetype[] = [
  'rainy_street',
  'train_platform',
  'rooftop_dusk',
  'starry_hill',
  'ocean_pier',
  'memory_room',
];

const ACTIONS: CharacterAction[] = [
  'idle',
  'walk',
  'run',
  'sit',
  'look_up',
  'reach_out',
  'ride_moto',
  'drive_car',
  'crouch_sneak',
  'kneel_plead',
  'fall_down',
  'dance',
  'turn_away',
];

const EMOTIONS: CharacterEmotion[] = [
  'neutral',
  'happy',
  'love',
  'sad_cry',
  'shocked',
  'angry',
  'dizzy',
  'singing',
];

const BUBBLES: EmoteBubbleType[] = [
  'none',
  'heart',
  'broken_heart',
  'question',
  'exclamation',
  'sweat',
  'music',
  'sparkle',
  'raincloud',
  'speech',
];

const CHOREOGRAPHIES: ChoreographyType[] = [
  'solo_journey',
  'ride_together',
  'meet_exchange',
  'sneak_and_caught',
  'vehicle_conflict',
  'chase_pursuit',
  'kneel_and_depart',
  'group_dance',
  'reminisce_ghost',
  'linger_together',
];

const LANDMARKS: SceneLandmarkType[] = [
  'none',
  'village_huts',
  'snack_stall',
  'watchtower_guard',
  'melon_patch',
  'city_road_cross',
  'cliff_overlook',
  'mirror_frame',
  'stage_lights',
];

const FRAMINGS: CameraFraming[] = ['wide', 'medium', 'closeup'];

const PARTICLES: ParticlePreset[] = [
  'rain',
  'fireflies',
  'embers',
  'sakura',
  'snow',
  'starlight',
  'none',
];

const WEATHER_EFFECTS: WeatherEffectType[] = [
  'clear',
  'rain',
  'storm_lightning',
  'snow',
  'petals',
  'embers',
  'fog_mist',
  'starfall',
  'aurora_glow',
  'sunbeams',
];

const INTERACTION_TYPES: InteractionType[] = [
  'carry_or_hold',
  'wind_blown',
  'weather_react',
  'beat_pulse_emit',
  'orbit_or_float',
  'character_approach',
  'environment_cast',
];

const CELESTIAL_TYPES: CelestialType[] = [
  'none',
  'sun',
  'crescent_moon',
  'full_moon',
  'aurora',
  'stars',
  'storm_cloud',
];

const HORIZON_STYLES: HorizonStyle[] = [
  'city_neon',
  'pine_mountains',
  'ocean_horizon',
  'rooftop_wires',
  'station_canopy',
  'warm_window',
  'forest_ruins',
];

const LYRIC_STYLES: LyricAnimationStyle[] = [
  'typewriter',
  'cinematic_fade',
  'bounce_beat',
  'float_echo',
];

const TRANSITIONS: TransitionEffect[] = [
  'dither_dissolve',
  'pixel_wipe',
  'iris_circle',
  'glitch_tear',
  'flash_bloom',
  'crt_collapse',
];

const HAIR_STYLES: CustomCharacterDesign['hairStyle'][] = [
  'short',
  'long',
  'bob',
  'spiky',
  'hood',
];

const CHAR_ACCESSORIES: CustomCharacterDesign['accessory'][] = [
  'none',
  'umbrella',
  'guitar',
  'camera',
  'satchel',
  'lantern',
  'headphones',
];

function validHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function pickEnum<T extends string>(val: unknown, allowed: T[], fallback: T): T {
  if (typeof val === 'string' && allowed.includes(val as T)) {
    return val as T;
  }
  return fallback;
}

export function sanitizeCharacterDesign(
  raw: Partial<CustomCharacterDesign> | undefined,
  fallbackName = '旅人主角'
): CustomCharacterDesign {
  return {
    name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim() : fallbackName,
    role: typeof raw?.role === 'string' && raw.role.trim() ? raw.role.trim() : '叙事主角',
    bodyColor: validHex(raw?.bodyColor, '#cbd5e1'),
    hairColor: validHex(raw?.hairColor, '#1e293b'),
    hairStyle: pickEnum(raw?.hairStyle, HAIR_STYLES, 'short'),
    scarfColor: validHex(raw?.scarfColor, '#f97316'),
    accentColor: validHex(raw?.accentColor, '#38bdf8'),
    accessory: pickEnum(raw?.accessory, CHAR_ACCESSORIES, 'none'),
    description:
      typeof raw?.description === 'string' && raw.description.trim()
        ? raw.description.trim()
        : '身穿风衣与飘动围巾的像素旅人',
  };
}

export function sanitizeEnvironmentBlueprint(
  raw: Partial<CustomEnvironmentBlueprint>,
  idx: number
): CustomEnvironmentBlueprint {
  const fallbackArch = ARCHETYPES[idx % ARCHETYPES.length];
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `env-${idx + 1}`,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : `定制场景 ${idx + 1}`,
    description:
      typeof raw.description === 'string' && raw.description.trim()
        ? raw.description.trim()
        : '根据歌曲故事世界观生成的像素风舞台',
    archetypeFallback: pickEnum(raw.archetypeFallback, ARCHETYPES, fallbackArch),
    skyTop: validHex(raw.skyTop, '#0f172a'),
    skyBottom: validHex(raw.skyBottom, '#312e81'),
    celestial: pickEnum(raw.celestial, CELESTIAL_TYPES, 'stars'),
    horizonStyle: pickEnum(raw.horizonStyle, HORIZON_STYLES, 'city_neon'),
    farColor: validHex(raw.farColor, '#1e1b4b'),
    midColor: validHex(raw.midColor, '#334155'),
    groundColor: validHex(raw.groundColor, '#111827'),
    accentColor: validHex(raw.accentColor, '#f59e0b'),
    glowColor: validHex(raw.glowColor, '#fde68a'),
    reflectiveGround: Boolean(raw.reflectiveGround ?? true),
  };
}

export function sanitizePixelAssetPack(raw: Partial<PixelAssetPack> | undefined): PixelAssetPack {
  const rawEnvs = Array.isArray(raw?.environments) ? raw!.environments : [];
  const environments = rawEnvs.map((e, idx) => sanitizeEnvironmentBlueprint(e, idx));

  const rawSprites = Array.isArray(raw?.sprites) ? raw!.sprites : [];
  const sprites = rawSprites.map((sp, idx) =>
    normalizeCustomPixelSprite(sp, `sprite-${idx + 1}`)
  );

  return {
    scriptTitle:
      typeof raw?.scriptTitle === 'string' && raw.scriptTitle.trim()
        ? raw.scriptTitle.trim()
        : '专属像素资产库',
    styleNotes:
      typeof raw?.styleNotes === 'string' && raw.styleNotes.trim()
        ? raw.styleNotes.trim()
        : '320×180 低分辨率复古像素渲染与拜耳抖动光影',
    protagonist: sanitizeCharacterDesign(raw?.protagonist, '主角旅人'),
    companion: raw?.companion
      ? sanitizeCharacterDesign(raw.companion, '同行伴侣')
      : undefined,
    environments,
    sprites,
    weatherSummary:
      typeof raw?.weatherSummary === 'string' && raw.weatherSummary.trim()
        ? raw.weatherSummary.trim()
        : '随曲目情绪变化的动态天气与光线反射系统',
    vfxSummary:
      typeof raw?.vfxSummary === 'string' && raw.vfxSummary.trim()
        ? raw.vfxSummary.trim()
        : '音频节拍脉冲与道具互动粒子耦合效果',
  };
}

export function sanitizeMVProject(
  raw: Partial<MVProject>,
  targetDuration: number
): MVProject {
  const duration = Math.max(10, Number(targetDuration) || raw.duration || 44);

  const assetPack = raw.assetPack ? sanitizePixelAssetPack(raw.assetPack) : undefined;

  const rawLyrics = Array.isArray(raw.lyrics) ? raw.lyrics : [];
  const lyrics = rawLyrics
    .filter((l) => typeof l.text === 'string' && l.text.trim().length > 0)
    .map((l, idx) => {
      const start = clamp(Number(l.startTime) || 0, 0, Math.max(0, duration - 0.6));
      const end = clamp(Number(l.endTime) || start + 3, start + 0.5, duration);
      return {
        id: typeof l.id === 'string' && l.id ? l.id : `lyric-${idx + 1}`,
        startTime: Number(start.toFixed(2)),
        endTime: Number(end.toFixed(2)),
        text: l.text.trim(),
        subtext: typeof l.subtext === 'string' ? l.subtext.trim() : undefined,
        emotionWeight: clamp(Number(l.emotionWeight) || 0.7, 0, 1),
      };
    })
    .sort((a, b) => a.startTime - b.startTime);

  const rawScenes = Array.isArray(raw.scenes) && raw.scenes.length > 0 ? raw.scenes : [];
  const mappedScenes: StoryboardScene[] = rawScenes.map((s, idx) => {
    const fallbackArch = ARCHETYPES[idx % ARCHETYPES.length];
    const sanitizedInteractions: ShotInteraction[] | undefined = Array.isArray(s.interactions)
      ? s.interactions
          .filter((item) => item && typeof item.effectDescription === 'string')
          .map((item) => ({
            type: pickEnum(item.type, INTERACTION_TYPES, 'beat_pulse_emit'),
            subject: typeof item.subject === 'string' && item.subject ? item.subject : '主角',
            target: typeof item.target === 'string' && item.target ? item.target : '画面道具',
            effectDescription: item.effectDescription.trim(),
          }))
      : undefined;

    return {
      id: typeof s.id === 'string' && s.id ? s.id : `scene-${idx + 1}`,
      title: typeof s.title === 'string' && s.title ? s.title : `第 ${idx + 1} 幕`,
      chapterLabel:
        typeof s.chapterLabel === 'string' && s.chapterLabel
          ? s.chapterLabel
          : `${String(idx + 1).padStart(2, '0')}`,
      sectionTag:
        typeof s.sectionTag === 'string' && s.sectionTag.trim()
          ? s.sectionTag.trim()
          : undefined,
      environmentId:
        typeof s.environmentId === 'string' && s.environmentId.trim()
          ? s.environmentId.trim()
          : undefined,
      startTime: Number.isFinite(Number(s.startTime))
        ? Number(s.startTime)
        : (idx * duration) / Math.max(1, rawScenes.length),
      endTime: Number.isFinite(Number(s.endTime))
        ? Number(s.endTime)
        : ((idx + 1) * duration) / Math.max(1, rawScenes.length),
      emotion: typeof s.emotion === 'string' && s.emotion ? s.emotion : '抒情',
      narrativeBeat:
        typeof s.narrativeBeat === 'string' && s.narrativeBeat
          ? s.narrativeBeat
          : '主角在像素夜色中前行。',
      interactionSummary:
        typeof s.interactionSummary === 'string' && s.interactionSummary.trim()
          ? s.interactionSummary.trim()
          : sanitizedInteractions?.[0]?.effectDescription,
      interactions: sanitizedInteractions,
      weatherEffect: s.weatherEffect
        ? pickEnum(s.weatherEffect, WEATHER_EFFECTS, 'clear')
        : undefined,
      archetype: pickEnum(s.archetype, ARCHETYPES, fallbackArch),
      characterAction: pickEnum(s.characterAction, ACTIONS, 'walk'),
      companionPresent: Boolean(s.companionPresent),
      choreography: s.choreography
        ? pickEnum(s.choreography, CHOREOGRAPHIES, 'solo_journey')
        : undefined,
      characterEmotion: s.characterEmotion
        ? pickEnum(s.characterEmotion, EMOTIONS, 'neutral')
        : undefined,
      companionEmotion: s.companionEmotion
        ? pickEnum(s.companionEmotion, EMOTIONS, 'neutral')
        : undefined,
      emoteBubble: s.emoteBubble
        ? pickEnum(s.emoteBubble, BUBBLES, 'none')
        : undefined,
      sceneLandmark: s.sceneLandmark
        ? pickEnum(s.sceneLandmark, LANDMARKS, 'none')
        : undefined,
      cameraFraming: s.cameraFraming
        ? pickEnum(s.cameraFraming, FRAMINGS, 'medium')
        : undefined,
      cameraDrift: clamp(Number(s.cameraDrift) || 0.35, -1, 1),
      windStrength: clamp(Number(s.windStrength) || 0.45, 0, 1),
      lyricStyle: pickEnum(s.lyricStyle, LYRIC_STYLES, 'cinematic_fade'),
      palette: {
        skyTop: validHex(s.palette?.skyTop, '#0f172a'),
        skyBottom: validHex(s.palette?.skyBottom, '#312e81'),
        farLayer: validHex(s.palette?.farLayer, '#1e1b4b'),
        midLayer: validHex(s.palette?.midLayer, '#334155'),
        ground: validHex(s.palette?.ground, '#111827'),
        accent: validHex(s.palette?.accent, '#f59e0b'),
        lightGlow: validHex(s.palette?.lightGlow, '#fde68a'),
        characterMain: validHex(s.palette?.characterMain, '#e2e8f0'),
        characterScarf: validHex(s.palette?.characterScarf, '#f97316'),
      },
      particleConfig: {
        preset: pickEnum(s.particleConfig?.preset, PARTICLES, 'fireflies'),
        density: clamp(Number(s.particleConfig?.density) || 0.6, 0, 1),
        speed: clamp(Number(s.particleConfig?.speed) || 1.0, 0.2, 2.0),
        glowIntensity: clamp(Number(s.particleConfig?.glowIntensity) || 0.75, 0, 1),
        bloomRadius: clamp(Number(s.particleConfig?.bloomRadius) || 0.7, 0, 1),
        audioReactivity: clamp(Number(s.particleConfig?.audioReactivity) || 0.75, 0, 1),
        scanlines: Boolean(s.particleConfig?.scanlines ?? true),
        vignette: clamp(Number(s.particleConfig?.vignette) || 0.4, 0, 1),
      },
      props: Array.isArray(s.props)
        ? s.props.map((prop) => ({
            ...prop,
            interaction: prop.interaction
              ? pickEnum(prop.interaction, INTERACTION_TYPES, 'beat_pulse_emit')
              : undefined,
          }))
        : [],
    };
  });

  const normalizedScenes = rebalanceStretchedScenes(mappedScenes, lyrics, duration).map(
    (scene, idx) => {
      const overlapText = getOverlappingLyricsText(lyrics, scene.startTime, scene.endTime);
      const inferred = inferStoryStagingFromText(
        `${overlapText} ${scene.title} ${scene.narrativeBeat}`,
        idx,
        scene.companionPresent
      );
      const isSubdivided = scene.id.includes('-part-') || scene.id.includes('-sub-');
      return {
        ...scene,
        choreography: isSubdivided
          ? inferred.choreography
          : scene.choreography ?? inferred.choreography,
        characterAction: isSubdivided ? inferred.characterAction : scene.characterAction,
        characterEmotion: isSubdivided
          ? inferred.characterEmotion
          : scene.characterEmotion ?? inferred.characterEmotion,
        companionEmotion: scene.companionEmotion ?? inferred.companionEmotion,
        emoteBubble: isSubdivided
          ? inferred.emoteBubble
          : scene.emoteBubble ?? inferred.emoteBubble,
        sceneLandmark:
          isSubdivided && inferred.sceneLandmark !== 'none'
            ? inferred.sceneLandmark
            : scene.sceneLandmark ?? inferred.sceneLandmark,
        cameraFraming: scene.cameraFraming ?? inferred.cameraFraming,
        props: mergeSceneProps(isSubdivided ? [] : scene.props, overlapText, 4),
      };
    }
  );

  const rawKeyframes = Array.isArray(raw.keyframes) ? raw.keyframes : [];
  const keyframes: TransitionKeyframe[] = rawKeyframes.map((k, idx) => ({
    id: typeof k.id === 'string' && k.id ? k.id : `kf-${idx + 1}`,
    time: clamp(Number(k.time) || 0, 0.2, Math.max(0.5, duration - 0.2)),
    duration: clamp(Number(k.duration) || 1.0, 0.3, 2.5),
    effect: pickEnum(k.effect, TRANSITIONS, TRANSITIONS[idx % TRANSITIONS.length]),
    intensity: clamp(Number(k.intensity) || 1.0, 0.2, 1.5),
    label: typeof k.label === 'string' && k.label ? k.label : `转场关键帧 ${idx + 1}`,
    tintColor: validHex(k.tintColor, '#fbbf24'),
  }));

  return {
    title: typeof raw.title === 'string' && raw.title ? raw.title : '未命名像素 MV',
    artist: typeof raw.artist === 'string' && raw.artist ? raw.artist : 'Independent',
    duration,
    bpm: clamp(Number(raw.bpm) || 96, 50, 200),
    overallMood:
      typeof raw.overallMood === 'string' && raw.overallMood
        ? raw.overallMood
        : '叙事抒情',
    storySummary:
      typeof raw.storySummary === 'string' && raw.storySummary
        ? raw.storySummary
        : '由歌词与音频情绪驱动的像素风多幕故事短片。',
    assetPack,
    scenes: normalizedScenes,
    keyframes: keyframes.sort((a, b) => a.time - b.time),
    lyrics,
  };
}
