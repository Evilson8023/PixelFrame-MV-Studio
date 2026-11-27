import type {
  CameraFraming,
  CharacterAction,
  CharacterEmotion,
  ChoreographyType,
  EmoteBubbleType,
  PixelPropType,
  PropPlacement,
  SceneLandmarkType,
  SceneProp,
  SyncedLyric,
} from '../types/mv';
import { clamp } from './timelineMath';

export interface PropCatalogEntry {
  type: PixelPropType;
  label: string;
  defaultPlacement: PropPlacement;
  keywords: string[];
}

export const PIXEL_PROP_CATALOG: PropCatalogEntry[] = [
  {
    type: 'motorcycle',
    label: '飞驰摩托',
    defaultPlacement: 'foreground',
    keywords: ['摩托', '机车', '电摩', '骑车', 'motorcycle', 'motorbike'],
  },
  {
    type: 'car',
    label: '黑色轿车',
    defaultPlacement: 'foreground',
    keywords: ['宝马', '轿车', '汽车', '跑车', '急刹', '车窗', 'bmw', 'car', 'sedan'],
  },
  {
    type: 'letter',
    label: '未寄出的信',
    defaultPlacement: 'foreground',
    keywords: ['信', '信封', '信纸', '情书', '邮票', '明信片', 'letter', 'envelope', 'postcard'],
  },
  {
    type: 'neon_sign',
    label: '霓虹灯牌',
    defaultPlacement: 'midground',
    keywords: ['霓虹', '灯牌', '招牌', '灯箱', 'neon', 'sign'],
  },
  {
    type: 'clock',
    label: '站台时钟',
    defaultPlacement: 'midground',
    keywords: ['钟', '钟声', '时钟', '怀表', '手表', '秒针', '指针', '六年', '晃眼', 'clock', 'watch'],
  },
  {
    type: 'scarf',
    label: '随风旧围巾',
    defaultPlacement: 'character',
    keywords: ['围巾', '红围巾', '旧围巾', '丝巾', '风衣', '裤脚', 'scarf'],
  },
  {
    type: 'train',
    label: '末班列车',
    defaultPlacement: 'midground',
    keywords: ['末班车', '列车', '火车', '地铁', '电车', '汽笛', '铁轨', '车灯', 'train', 'subway'],
  },
  {
    type: 'shooting_star',
    label: '划过流星',
    defaultPlacement: 'sky',
    keywords: ['流星', '银河', '星星', '星辰', '星空', '星光', 'meteor', 'shooting star', 'stars'],
  },
  {
    type: 'guitar',
    label: '共鸣琴弦',
    defaultPlacement: 'foreground',
    keywords: ['琴弦', '吉他', '钢琴', '木吉他', '琴', '弹奏', '弦', 'guitar', 'piano', 'strings'],
  },
  {
    type: 'waves',
    label: '海岸浪花',
    defaultPlacement: 'foreground',
    keywords: ['浪花', '海浪', '潮汐', '海风', '大海', '海岸', 'wave', 'ocean', 'tide'],
  },
  {
    type: 'lighthouse',
    label: '远岸灯塔',
    defaultPlacement: 'midground',
    keywords: ['灯塔', '航标', 'lighthouse', 'beacon'],
  },
  {
    type: 'window',
    label: '微光旧窗',
    defaultPlacement: 'midground',
    keywords: ['旧窗', '窗台', '窗户', '窗棂', '推开窗', '镜子', 'window', 'mirror'],
  },
  {
    type: 'umbrella',
    label: '雨中透明伞',
    defaultPlacement: 'character',
    keywords: ['雨伞', '黑伞', '透明伞', '撑伞', '纸伞', '伞', 'umbrella'],
  },
  {
    type: 'coffee_cup',
    label: '温热咖啡杯',
    defaultPlacement: 'foreground',
    keywords: ['咖啡', '热茶', '奶茶', '酒', '香槟', '红河', '小卖部', 'coffee', 'cup', 'tea'],
  },
  {
    type: 'camera',
    label: '复古胶片机',
    defaultPlacement: 'foreground',
    keywords: ['相机', '胶片', '快门', '照片', '相片', '拍立得', 'camera', 'photo', 'polaroid'],
  },
  {
    type: 'lantern',
    label: '漂浮天灯',
    defaultPlacement: 'sky',
    keywords: ['灯笼', '天灯', '孔明灯', '烟火', '烟花', '花火', 'lantern', 'firework'],
  },
  {
    type: 'bicycle',
    label: '街角单车',
    defaultPlacement: 'foreground',
    keywords: ['单车', '自行车', '脚踏车', '车铃', 'bicycle', 'bike'],
  },
  {
    type: 'flower',
    label: '摇曳花束',
    defaultPlacement: 'foreground',
    keywords: ['玫瑰', '樱花', '向日葵', '花瓣', '野花', '花束', '鲜花', '西瓜', '姑娘', 'flower', 'rose'],
  },
  {
    type: 'paper_plane',
    label: '折纸飞机',
    defaultPlacement: 'sky',
    keywords: ['纸飞机', '纸船', '风筝', 'paper plane', 'kite'],
  },
  {
    type: 'vinyl_record',
    label: '黑胶唱片',
    defaultPlacement: 'foreground',
    keywords: ['唱片', '黑胶', '磁带', '耳机', '随身听', 'vinyl', 'cassette', 'headphones'],
  },
  {
    type: 'moon',
    label: '夜空弯月',
    defaultPlacement: 'sky',
    keywords: ['月亮', '月光', '弯月', '满月', '残月', '夜晚', 'moon', 'moonlight'],
  },
  {
    type: 'candle',
    label: '摇曳烛火',
    defaultPlacement: 'foreground',
    keywords: ['蜡烛', '烛光', '烛火', '火苗', '篝火', 'candle', 'flame'],
  },
];

export const VALID_PROP_TYPES: PixelPropType[] = PIXEL_PROP_CATALOG.map((e) => e.type);

export const VALID_PROP_PLACEMENTS: PropPlacement[] = [
  'sky',
  'midground',
  'foreground',
  'character',
];

const CATALOG_BY_TYPE = new Map<PixelPropType, PropCatalogEntry>(
  PIXEL_PROP_CATALOG.map((entry) => [entry.type, entry])
);

export function getPropCatalogEntry(type: PixelPropType): PropCatalogEntry {
  return CATALOG_BY_TYPE.get(type) ?? PIXEL_PROP_CATALOG[0];
}

/**
 * Recommends a rich storyboard scene count based on song duration and lyric line count
 * so every song section (Intro, Verse, Pre-Chorus, Chorus, Bridge, Outro) gets dynamic pacing.
 */
export function computeRecommendedSceneCount(
  durationSeconds: number,
  lyricLineCount: number
): { min: number; target: number; max: number } {
  const safeDur = Math.max(10, Number(durationSeconds) || 44);
  const lines = Math.max(1, Number(lyricLineCount) || 6);

  // Target ~1 scene every 5-12 seconds depending on total length, boosted by lyric density
  const durationBased = Math.round(safeDur / (safeDur <= 65 ? 5.2 : safeDur <= 140 ? 9.5 : 13));
  const lyricBased = Math.round(lines * 0.85);
  const target = clamp(Math.max(durationBased, Math.min(lyricBased + 2, 16)), 8, 16);

  return {
    min: Math.max(7, target - 2),
    target,
    max: Math.min(18, target + 2),
  };
}

/**
 * Deterministically extracts concrete visual objects mentioned in Chinese or English lyrics.
 */
export function extractPropsFromLyrics(
  lyricText: string,
  maxProps = 4
): SceneProp[] {
  if (!lyricText || typeof lyricText !== 'string') return [];
  const lower = lyricText.toLowerCase();

  const matches: Array<{ entry: PropCatalogEntry; pos: number }> = [];
  for (const entry of PIXEL_PROP_CATALOG) {
    let earliest = Number.POSITIVE_INFINITY;
    for (const kw of entry.keywords) {
      const idx = lower.indexOf(kw.toLowerCase());
      if (idx !== -1 && idx < earliest) {
        earliest = idx;
      }
    }
    if (earliest !== Number.POSITIVE_INFINITY) {
      matches.push({ entry, pos: earliest });
    }
  }

  matches.sort((a, b) => a.pos - b.pos);

  return matches.slice(0, maxProps).map(({ entry }) => ({
    type: entry.type,
    label: entry.label,
    placement: entry.defaultPlacement,
    emphasis: 1.0,
  }));
}

/**
 * Collects concatenated lyric text overlapping the scene's [startTime, endTime] window.
 */
export function getOverlappingLyricsText(
  lyrics: SyncedLyric[],
  startTime: number,
  endTime: number
): string {
  if (!Array.isArray(lyrics) || lyrics.length === 0) return '';
  return lyrics
    .filter((l) => l.endTime > startTime + 0.15 && l.startTime < endTime - 0.15)
    .map((l) => l.text)
    .join(' ');
}

/**
 * Combines AI-generated or manually edited props with lyric-extracted concrete props,
 * avoiding duplicates and capping at maxProps.
 */
export function mergeSceneProps(
  existingProps: SceneProp[] | undefined,
  lyricText: string,
  maxProps = 4
): SceneProp[] {
  const seen = new Set<string>();
  const merged: SceneProp[] = [];

  for (const p of existingProps ?? []) {
    if (!p) continue;
    const isCustom = p.type === 'custom_sprite';
    if (!isCustom && !CATALOG_BY_TYPE.has(p.type)) continue;
    const dedupKey = isCustom && p.spriteId ? `custom:${p.spriteId}` : `${p.type}:${p.label ?? ''}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    const meta = getPropCatalogEntry(isCustom ? 'letter' : p.type);
    merged.push({
      type: p.type,
      spriteId: typeof p.spriteId === 'string' && p.spriteId.trim() ? p.spriteId.trim() : undefined,
      label: typeof p.label === 'string' && p.label.trim() ? p.label.trim() : meta.label,
      placement: VALID_PROP_PLACEMENTS.includes(p.placement)
        ? p.placement
        : meta.defaultPlacement,
      emphasis: clamp(Number(p.emphasis) || 1.0, 0.5, 1.3),
      interaction: p.interaction,
    });
  }

  for (const extracted of extractPropsFromLyrics(lyricText, maxProps)) {
    if (merged.length >= maxProps) break;
    const hasSameBuiltIn = merged.some((m) => m.type === extracted.type);
    if (hasSameBuiltIn) continue;
    merged.push(extracted);
  }

  return merged.slice(0, maxProps);
}

export interface InferredStoryStaging {
  choreography: ChoreographyType;
  characterAction: CharacterAction;
  characterEmotion: CharacterEmotion;
  companionEmotion: CharacterEmotion;
  emoteBubble: EmoteBubbleType;
  sceneLandmark: SceneLandmarkType;
  cameraFraming: CameraFraming;
}

/**
 * Infers expressive character choreography, facial emotions, comic bubbles, and stage landmarks
 * directly from song lyrics and scene narrative keywords when not explicitly set.
 */
export function inferStoryStagingFromText(
  text: string,
  sceneIndex = 0,
  companionPresent = false
): InferredStoryStaging {
  const s = (text || '').toLowerCase();

  if (/(宝马|急刹|撞|轿车|上车|bmw|car)/.test(s)) {
    return {
      choreography: 'vehicle_conflict',
      characterAction: 'fall_down',
      characterEmotion: 'dizzy',
      companionEmotion: 'neutral',
      emoteBubble: 'question',
      sceneLandmark: 'city_road_cross',
      cameraFraming: 'closeup',
    };
  }

  if (/(偷|西瓜|大爹|发现|躲|抓|steal|caught|melon)/.test(s)) {
    return {
      choreography: 'sneak_and_caught',
      characterAction: 'crouch_sneak',
      characterEmotion: 'shocked',
      companionEmotion: 'happy',
      emoteBubble: 'sweat',
      sceneLandmark: /大爹|看守/.test(s) ? 'watchtower_guard' : 'melon_patch',
      cameraFraming: 'medium',
    };
  }

  if (/(跪下|问你为啥|不敢回答|挽留|磕头|kneel|plead)/.test(s)) {
    return {
      choreography: 'kneel_and_depart',
      characterAction: 'kneel_plead',
      characterEmotion: 'sad_cry',
      companionEmotion: 'neutral',
      emoteBubble: 'broken_heart',
      sceneLandmark: 'none',
      cameraFraming: 'closeup',
    };
  }

  if (/(追|在哪|受不了|一个人|流泪|哭|伤心|镜子|雨云|chase|cry)/.test(s)) {
    const isRainSad = /(一个人|流泪|伤心|镜子|哭|轻轻的走)/.test(s);
    return {
      choreography: isRainSad ? 'reminisce_ghost' : 'chase_pursuit',
      characterAction: isRainSad ? 'sit' : 'run',
      characterEmotion: 'sad_cry',
      companionEmotion: 'happy',
      emoteBubble: isRainSad ? 'raincloud' : 'exclamation',
      sceneLandmark: /镜子/.test(s) ? 'mirror_frame' : /崖|城|在哪/.test(s) ? 'cliff_overlook' : 'none',
      cameraFraming: isRainSad ? 'closeup' : 'wide',
    };
  }

  if (/(小卖部|买|送|红河|礼物|咖啡|递|情书|信)/.test(s) && companionPresent) {
    return {
      choreography: 'meet_exchange',
      characterAction: 'reach_out',
      characterEmotion: 'love',
      companionEmotion: 'happy',
      emoteBubble: 'heart',
      sceneLandmark: /小卖部/.test(s) ? 'snack_stall' : 'none',
      cameraFraming: 'medium',
    };
  }

  if (/(摩托|骑着|出发|单车|自行车|兜风)/.test(s)) {
    return {
      choreography: companionPresent ? 'ride_together' : 'solo_journey',
      characterAction: 'ride_moto',
      characterEmotion: 'happy',
      companionEmotion: 'happy',
      emoteBubble: 'music',
      sceneLandmark: /寨子|村/.test(s) ? 'village_huts' : 'none',
      cameraFraming: 'wide',
    };
  }

  if (/(寨子|姑娘多|跳舞|欢呼|派对|舞池|舞台|合唱)/.test(s)) {
    return {
      choreography: 'group_dance',
      characterAction: 'dance',
      characterEmotion: 'happy',
      companionEmotion: 'happy',
      emoteBubble: 'music',
      sceneLandmark: /寨子|姑娘/.test(s) ? 'village_huts' : 'stage_lights',
      cameraFraming: 'wide',
    };
  }

  if (/(六年|重逢|普通话|卷裤脚|站台|告别|离开)/.test(s)) {
    return {
      choreography: 'kneel_and_depart',
      characterAction: 'turn_away',
      characterEmotion: 'shocked',
      companionEmotion: 'neutral',
      emoteBubble: 'sweat',
      sceneLandmark: /小卖部/.test(s) ? 'snack_stall' : 'none',
      cameraFraming: 'medium',
    };
  }

  if (companionPresent) {
    return {
      choreography: sceneIndex % 2 === 0 ? 'linger_together' : 'meet_exchange',
      characterAction: 'walk',
      characterEmotion: 'singing',
      companionEmotion: 'happy',
      emoteBubble: 'sparkle',
      sceneLandmark: 'none',
      cameraFraming: 'medium',
    };
  }

  return {
    choreography: 'solo_journey',
    characterAction: sceneIndex % 3 === 1 ? 'look_up' : 'walk',
    characterEmotion: 'singing',
    companionEmotion: 'neutral',
    emoteBubble: sceneIndex % 2 === 0 ? 'music' : 'none',
    sceneLandmark: 'none',
    cameraFraming: sceneIndex % 3 === 2 ? 'closeup' : 'medium',
  };
}

