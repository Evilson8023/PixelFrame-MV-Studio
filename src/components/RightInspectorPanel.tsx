import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  getOverlappingLyricsText,
  getPropCatalogEntry,
  mergeSceneProps,
  PIXEL_PROP_CATALOG,
} from '../engine/propMatcher';
import type {
  CameraFraming,
  CharacterAction,
  CharacterEmotion,
  ChoreographyType,
  EmoteBubbleType,
  InteractionType,
  LyricAnimationStyle,
  ParticleLightingConfig,
  ParticlePreset,
  PixelAssetPack,
  PixelPropType,
  PropPlacement,
  SceneArchetype,
  SceneLandmarkType,
  StoryboardScene,
  SyncedLyric,
  TransitionEffect,
  TransitionKeyframe,
  WeatherEffectType,
} from '../types/mv';
import { formatTimestamp } from '../engine/timelineMath';

export type InspectorTab = 'scene' | 'keyframes' | 'particles';

interface RightInspectorPanelProps {
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  selectedScene: StoryboardScene | null;
  assetPack?: PixelAssetPack;
  lyrics: SyncedLyric[];
  keyframes: TransitionKeyframe[];
  selectedKeyframeId: string | null;
  currentTime: number;
  newKeyframeEffect: TransitionEffect;
  newKeyframeDuration: number;
  newKeyframeTint: string;
  isRevisingStoryboard: boolean;
  reviseError: string | null;
  isStoryboardConfirmed: boolean;
  onChangeNewKeyframeEffect: (fx: TransitionEffect) => void;
  onChangeNewKeyframeDuration: (dur: number) => void;
  onChangeNewKeyframeTint: (hex: string) => void;
  onUpdateScene: (sceneId: string, updater: (s: StoryboardScene) => StoryboardScene) => void;
  onApplyParticlesToAll: (config: ParticleLightingConfig) => void;
  onAddKeyframe: () => void;
  onUpdateKeyframe: (
    kfId: string,
    updater: (k: TransitionKeyframe) => TransitionKeyframe
  ) => void;
  onDeleteKeyframe: (kfId: string) => void;
  onPreviewKeyframe: (kf: TransitionKeyframe) => void;
  onReviseStoryboard: (instruction: string) => void;
  onConfirmStoryboard: () => void;
}

const ARCHETYPE_OPTIONS: { value: SceneArchetype; label: string }[] = [
  { value: 'rainy_street', label: '雨夜街巷 · Rainy Alley' },
  { value: 'train_platform', label: '午夜月台 · Train Platform' },
  { value: 'rooftop_dusk', label: '黄昏天台 · Rooftop Dusk' },
  { value: 'starry_hill', label: '星空山丘 · Starry Hill' },
  { value: 'ocean_pier', label: '黎明海堤 · Ocean Pier' },
  { value: 'memory_room', label: '微光旧室 · Memory Room' },
];

const WEATHER_OPTIONS: { value: WeatherEffectType; label: string }[] = [
  { value: 'clear', label: '晴朗微风' },
  { value: 'rain', label: '细雨与积水涟漪' },
  { value: 'storm_lightning', label: '雷暴闪电夜空' },
  { value: 'fog_mist', label: '贴地流动薄雾' },
  { value: 'petals', label: '随风落樱花瓣' },
  { value: 'embers', label: '飞舞火星余烬' },
  { value: 'snow', label: '静谧冬雪飘落' },
  { value: 'starfall', label: '流星雨划破天际' },
  { value: 'aurora_glow', label: '流光极光天幕' },
  { value: 'sunbeams', label: '破晓丁达尔光束' },
];

const INTERACTION_OPTIONS: { value: InteractionType; label: string }[] = [
  { value: 'carry_or_hold', label: '角色手持/携带' },
  { value: 'wind_blown', label: '随风力飘曳拖尾' },
  { value: 'weather_react', label: '与天气碰撞溅射' },
  { value: 'beat_pulse_emit', label: '音频卡点释放光环' },
  { value: 'orbit_or_float', label: '围绕角色漂浮盘旋' },
  { value: 'character_approach', label: '主角向道具靠近' },
  { value: 'environment_cast', label: '地面水面投影反光' },
];

const ACTION_OPTIONS: { value: CharacterAction; label: string }[] = [
  { value: 'walk', label: '漫步前行' },
  { value: 'idle', label: '驻足凝望' },
  { value: 'run', label: '奔跑追逐' },
  { value: 'look_up', label: '仰望夜空' },
  { value: 'reach_out', label: '伸手互动' },
  { value: 'sit', label: '静坐沉思' },
  { value: 'ride_moto', label: '骑行摩托' },
  { value: 'drive_car', label: '驾车疾驰' },
  { value: 'crouch_sneak', label: '猫腰潜行' },
  { value: 'kneel_plead', label: '跪地挽留' },
  { value: 'fall_down', label: '受惊摔倒' },
  { value: 'dance', label: '欢快起舞' },
  { value: 'turn_away', label: '转身离去' },
];

const CHOREOGRAPHY_OPTIONS: { value: ChoreographyType; label: string }[] = [
  { value: 'solo_journey', label: '单人叙事行进' },
  { value: 'ride_together', label: '摩托并肩兜风' },
  { value: 'meet_exchange', label: '相遇递物告白' },
  { value: 'sneak_and_caught', label: '偷摸惊慌被抓' },
  { value: 'vehicle_conflict', label: '豪车急刹冲突' },
  { value: 'chase_pursuit', label: '哭泣奔跑追逐' },
  { value: 'kneel_and_depart', label: '挽留与转身告别' },
  { value: 'group_dance', label: '热闹群舞狂欢' },
  { value: 'reminisce_ghost', label: '独坐追忆虚影' },
  { value: 'linger_together', label: '并肩依偎同行' },
];

const EMOTION_OPTIONS: { value: CharacterEmotion; label: string }[] = [
  { value: 'neutral', label: '平静' },
  { value: 'singing', label: '深情演唱' },
  { value: 'happy', label: '开心雀跃' },
  { value: 'love', label: '害羞心动' },
  { value: 'sad_cry', label: '委屈落泪' },
  { value: 'shocked', label: '惊愕呆住' },
  { value: 'angry', label: '生气抓狂' },
  { value: 'dizzy', label: '眩晕冒星' },
];

const BUBBLE_OPTIONS: { value: EmoteBubbleType; label: string }[] = [
  { value: 'none', label: '无气泡' },
  { value: 'heart', label: '爱心心动' },
  { value: 'broken_heart', label: '心碎裂痕' },
  { value: 'question', label: '疑问 ?' },
  { value: 'exclamation', label: '惊叹 !' },
  { value: 'sweat', label: '尴尬冷汗' },
  { value: 'music', label: '跃动音符' },
  { value: 'sparkle', label: '闪亮星芒' },
  { value: 'raincloud', label: '头顶乌云' },
  { value: 'speech', label: '对话省略' },
];

const LANDMARK_OPTIONS: { value: SceneLandmarkType; label: string }[] = [
  { value: 'none', label: '无额外建筑' },
  { value: 'village_huts', label: '寨子吊脚木屋' },
  { value: 'snack_stall', label: '路边小卖部' },
  { value: 'watchtower_guard', label: '瓜田与大爹岗哨' },
  { value: 'melon_patch', label: '绿荫西瓜地' },
  { value: 'city_road_cross', label: '城市斑马线红绿灯' },
  { value: 'cliff_overlook', label: '山崖公路远眺' },
  { value: 'mirror_frame', label: '复古立式长镜' },
  { value: 'stage_lights', label: '舞台扫射灯光' },
];

const FRAMING_OPTIONS: { value: CameraFraming; label: string }[] = [
  { value: 'wide', label: '远景全景' },
  { value: 'medium', label: '中景叙事' },
  { value: 'closeup', label: '近景特写' },
];

const LYRIC_STYLE_OPTIONS: { value: LyricAnimationStyle; label: string }[] = [
  { value: 'typewriter', label: '像素打字机' },
  { value: 'cinematic_fade', label: '电影缓入淡出' },
  { value: 'bounce_beat', label: '节拍脉冲律动' },
  { value: 'float_echo', label: '诗意漂浮回响' },
];

const TRANSITION_OPTIONS: { value: TransitionEffect; label: string }[] = [
  { value: 'dither_dissolve', label: 'Bayer 抖动溶隐' },
  { value: 'pixel_wipe', label: '锯齿像素幕帘擦除' },
  { value: 'iris_circle', label: '复古虹膜圆缩切换' },
  { value: 'glitch_tear', label: '扫描线错位撕裂' },
  { value: 'flash_bloom', label: '高能辉光过曝闪白' },
  { value: 'crt_collapse', label: 'CRT 显像管开合' },
];

const PARTICLE_OPTIONS: { value: ParticlePreset; label: string }[] = [
  { value: 'rain', label: '斜风细雨与水花' },
  { value: 'fireflies', label: '萤火虫微光游移' },
  { value: 'embers', label: '炽热上升余烬' },
  { value: 'sakura', label: '飘零樱花花瓣' },
  { value: 'snow', label: '静谧冬夜飞雪' },
  { value: 'starlight', label: '星尘脉冲闪烁' },
  { value: 'none', label: '关闭粒子层' },
];

const PLACEMENT_LABELS: Record<PropPlacement, string> = {
  sky: '天空',
  midground: '中景',
  foreground: '前景',
  character: '角色旁',
};

export const RightInspectorPanel: React.FC<RightInspectorPanelProps> = ({
  activeTab,
  onChangeTab,
  selectedScene,
  assetPack,
  lyrics,
  keyframes,
  selectedKeyframeId,
  currentTime,
  newKeyframeEffect,
  newKeyframeDuration,
  newKeyframeTint,
  isRevisingStoryboard,
  reviseError,
  isStoryboardConfirmed,
  onChangeNewKeyframeEffect,
  onChangeNewKeyframeDuration,
  onChangeNewKeyframeTint,
  onUpdateScene,
  onApplyParticlesToAll,
  onAddKeyframe,
  onUpdateKeyframe,
  onDeleteKeyframe,
  onPreviewKeyframe,
  onReviseStoryboard,
  onConfirmStoryboard,
}) => {
  const [propToAdd, setPropToAdd] = useState<PixelPropType>('letter');
  const [customSpriteIdToAdd, setCustomSpriteIdToAdd] = useState<string>(
    assetPack?.sprites[0]?.id ?? ''
  );
  const [revisionPrompt, setRevisionPrompt] = useState('');

  return (
    <aside
      aria-label="场景、互动与分镜核对面板"
      className="flex flex-col bg-[#121722] border border-slate-800 rounded-lg overflow-hidden h-full"
    >
      {/* Segmented Control Tabs */}
      <div className="p-2 border-b border-slate-800 shrink-0">
        <div
          role="tablist"
          aria-label="参数面板切换"
          className="grid grid-cols-3 gap-1 p-1 bg-[#0B0E14] rounded-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'scene'}
            onClick={() => onChangeTab('scene')}
            className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'scene'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            场景与互动
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'keyframes'}
            onClick={() => onChangeTab('keyframes')}
            className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'keyframes'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            转场关键帧 ({keyframes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'particles'}
            onClick={() => onChangeTab('particles')}
            className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'particles'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            粒子光影
          </button>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-3.5 overflow-y-auto flex-1">
        {/* TAB 1: SCENE + CUSTOM ASSETS + INTERACTION INSPECTOR */}
        {activeTab === 'scene' && selectedScene && (
          <>
            <div className="flex flex-col gap-1 pb-2.5 border-b border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {selectedScene.sectionTag
                    ? `${selectedScene.chapterLabel} · ${selectedScene.sectionTag}`
                    : selectedScene.chapterLabel}
                </span>
                <span className="font-mono-tabular">
                  {formatTimestamp(selectedScene.startTime)} –{' '}
                  {formatTimestamp(selectedScene.endTime)}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">
                {selectedScene.title}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {selectedScene.narrativeBeat}
              </p>
            </div>

            {/* Custom Environment + Weather */}
            {assetPack && assetPack.environments.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="scene-custom-env-select"
                  className="text-xs font-medium text-slate-300"
                >
                  专属像素场景舞台（来自资产库）
                </label>
                <select
                  id="scene-custom-env-select"
                  value={selectedScene.environmentId ?? ''}
                  onChange={(e) => {
                    const chosenId = e.target.value;
                    const env = assetPack.environments.find((item) => item.id === chosenId);
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      environmentId: chosenId || undefined,
                      archetype: env ? env.archetypeFallback : s.archetype,
                    }));
                  }}
                  className="px-2.5 py-2 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="">使用基础像素场景模板</option>
                  {assetPack.environments.map((env) => (
                    <option key={env.id} value={env.id}>
                      {env.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="scene-archetype-select"
                  className="text-xs font-medium text-slate-300"
                >
                  像素场景模板
                </label>
                <select
                  id="scene-archetype-select"
                  value={selectedScene.archetype}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      archetype: e.target.value as SceneArchetype,
                    }))
                  }
                  className="px-2.5 py-2 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {ARCHETYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="scene-weather-select"
                  className="text-xs font-medium text-slate-300"
                >
                  天气现象联动
                </label>
                <select
                  id="scene-weather-select"
                  value={selectedScene.weatherEffect ?? 'clear'}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      weatherEffect: e.target.value as WeatherEffectType,
                    }))
                  }
                  className="px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {WEATHER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="scene-action-select"
                  className="text-xs font-medium text-slate-300"
                >
                  主角动作
                </label>
                <select
                  id="scene-action-select"
                  value={selectedScene.characterAction}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      characterAction: e.target.value as CharacterAction,
                    }))
                  }
                  className="px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {ACTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="scene-choreography-select"
                  className="text-xs font-medium text-slate-300"
                >
                  剧情走位编排
                </label>
                <select
                  id="scene-choreography-select"
                  value={selectedScene.choreography ?? 'solo_journey'}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      choreography: e.target.value as ChoreographyType,
                    }))
                  }
                  className="px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {CHOREOGRAPHY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="scene-emotion-select"
                  className="text-xs font-medium text-slate-300"
                >
                  主角面部表情
                </label>
                <select
                  id="scene-emotion-select"
                  value={selectedScene.characterEmotion ?? 'singing'}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      characterEmotion: e.target.value as CharacterEmotion,
                    }))
                  }
                  className="px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {EMOTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="scene-bubble-select"
                  className="text-xs font-medium text-slate-300"
                >
                  漫画气泡
                </label>
                <select
                  id="scene-bubble-select"
                  value={selectedScene.emoteBubble ?? 'none'}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      emoteBubble: e.target.value as EmoteBubbleType,
                    }))
                  }
                  className="px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {BUBBLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="scene-landmark-select"
                  className="text-xs font-medium text-slate-300"
                >
                  叙事地标
                </label>
                <select
                  id="scene-landmark-select"
                  value={selectedScene.sceneLandmark ?? 'none'}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      sceneLandmark: e.target.value as SceneLandmarkType,
                    }))
                  }
                  className="px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {LANDMARK_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="scene-framing-select"
                  className="text-xs font-medium text-slate-300"
                >
                  镜头景别
                </label>
                <select
                  id="scene-framing-select"
                  value={selectedScene.cameraFraming ?? 'medium'}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      cameraFraming: e.target.value as CameraFraming,
                    }))
                  }
                  className="px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {FRAMING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="scene-interaction-summary"
                className="text-xs font-medium text-amber-300/90"
              >
                角色 × 道具 × 天气互动表现说明
              </label>
              <input
                id="scene-interaction-summary"
                type="text"
                value={selectedScene.interactionSummary ?? ''}
                onChange={(e) =>
                  onUpdateScene(selectedScene.id, (s) => ({
                    ...s,
                    interactionSummary: e.target.value,
                  }))
                }
                placeholder="描述本幕主角、道具、天气之间的交互表现…"
                className="px-2.5 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="scene-lyric-style-select"
                  className="text-xs font-medium text-slate-300"
                >
                  动态歌词风格
                </label>
                <select
                  id="scene-lyric-style-select"
                  value={selectedScene.lyricStyle}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      lyricStyle: e.target.value as LyricAnimationStyle,
                    }))
                  }
                  className="px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {LYRIC_STYLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between px-2.5 py-1.5 mt-5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-200 cursor-pointer">
                <span>双人同行</span>
                <input
                  type="checkbox"
                  checked={selectedScene.companionPresent}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      companionPresent: e.target.checked,
                    }))
                  }
                  className="accent-amber-500 cursor-pointer"
                />
              </label>
            </div>

            {/* Interactive Props & Custom Sprites */}
            <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">
                  画面道具与物理交互方式
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const overlap = getOverlappingLyricsText(
                      lyrics,
                      selectedScene.startTime,
                      selectedScene.endTime
                    );
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      props: mergeSceneProps(s.props, overlap, 4),
                    }));
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>从歌词补充</span>
                </button>
              </div>

              {selectedScene.props.length === 0 ? (
                <p className="text-[11px] text-slate-500 py-2 px-2.5 rounded border border-dashed border-slate-800">
                  暂无道具，可从资产精灵库或预设列表添加。
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {selectedScene.props.map((prop, propIdx) => (
                    <div
                      key={`${prop.type}-${prop.spriteId ?? propIdx}`}
                      className="flex flex-col gap-1.5 px-2.5 py-2 rounded bg-[#0B0E14] border border-slate-800 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-slate-100 font-medium truncate">
                            {prop.label}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {PLACEMENT_LABELS[prop.placement]}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`移除道具 ${prop.label}`}
                          onClick={() =>
                            onUpdateScene(selectedScene.id, (s) => ({
                              ...s,
                              props: s.props.filter((_, i) => i !== propIdx),
                            }))
                          }
                          className="p-1 rounded text-slate-400 hover:text-red-300 hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <select
                        aria-label={`${prop.label} 交互方式`}
                        value={prop.interaction ?? 'beat_pulse_emit'}
                        onChange={(e) =>
                          onUpdateScene(selectedScene.id, (s) => ({
                            ...s,
                            props: s.props.map((item, i) =>
                              i === propIdx
                                ? { ...item, interaction: e.target.value as InteractionType }
                                : item
                            ),
                          }))
                        }
                        className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-[11px] text-amber-200 focus:border-amber-500 focus:outline-none"
                      >
                        {INTERACTION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            交互：{opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {/* Add from Custom Sprites */}
              {assetPack && assetPack.sprites.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    aria-label="选择本曲定制像素精灵"
                    value={customSpriteIdToAdd || assetPack.sprites[0].id}
                    onChange={(e) => setCustomSpriteIdToAdd(e.target.value)}
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    {assetPack.sprites.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        [定制精灵] {sp.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = customSpriteIdToAdd || assetPack.sprites[0].id;
                      const sp = assetPack.sprites.find((item) => item.id === targetId);
                      if (!sp) return;
                      onUpdateScene(selectedScene.id, (s) => ({
                        ...s,
                        props: [
                          ...s.props.slice(0, 3),
                          {
                            type: 'custom_sprite',
                            spriteId: sp.id,
                            label: sp.name,
                            placement: sp.defaultPlacement,
                            emphasis: 1.15,
                            interaction: 'carry_or_hold',
                          },
                        ],
                      }));
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>添加精灵</span>
                  </button>
                </div>
              )}

              {/* Add from Built-in Catalog */}
              <div className="flex items-center gap-2">
                <select
                  aria-label="选择标准像素道具"
                  value={propToAdd}
                  onChange={(e) => setPropToAdd(e.target.value as PixelPropType)}
                  className="flex-1 min-w-0 px-2 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {PIXEL_PROP_CATALOG.map((item) => (
                    <option key={item.type} value={item.type}>
                      {item.label}（{PLACEMENT_LABELS[item.defaultPlacement]}）
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const entry = getPropCatalogEntry(propToAdd);
                    onUpdateScene(selectedScene.id, (s) => {
                      if (s.props.some((p) => p.type === entry.type)) return s;
                      return {
                        ...s,
                        props: [
                          ...s.props.slice(0, 3),
                          {
                            type: entry.type,
                            label: entry.label,
                            placement: entry.defaultPlacement,
                            emphasis: 1.1,
                            interaction: 'beat_pulse_emit',
                          },
                        ],
                      };
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>添加道具</span>
                </button>
              </div>
            </div>

            {/* Sliders & Swatches */}
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-800">
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">风力与围巾/物体飘动</span>
                  <span className="font-mono-tabular text-slate-400">
                    {Math.round(selectedScene.windStrength * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="风力强度"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selectedScene.windStrength}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, (s) => ({
                      ...s,
                      windStrength: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-5 gap-2 pt-1">
                {(
                  [
                    ['skyTop', '天顶'],
                    ['skyBottom', '地平线'],
                    ['accent', '主霓虹'],
                    ['lightGlow', '光晕'],
                    ['characterScarf', '围巾'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex flex-col items-center gap-1 text-[11px] text-slate-400 cursor-pointer"
                  >
                    <input
                      type="color"
                      aria-label={label}
                      value={selectedScene.palette[key]}
                      onChange={(e) =>
                        onUpdateScene(selectedScene.id, (s) => ({
                          ...s,
                          palette: {
                            ...s.palette,
                            [key]: e.target.value,
                          },
                        }))
                      }
                      className="w-9 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </>
        )}

        {/* TAB 2: CUSTOM TRANSITION KEYFRAMES */}
        {activeTab === 'keyframes' && (
          <>
            <div className="p-3 rounded-md bg-[#0B0E14] border border-slate-800 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  新建转场关键帧
                </span>
                <span className="font-mono-tabular text-amber-300">
                  时间点 {formatTimestamp(currentTime)}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="new-kf-effect"
                  className="text-xs text-slate-400"
                >
                  转场算法效果
                </label>
                <select
                  id="new-kf-effect"
                  value={newKeyframeEffect}
                  onChange={(e) =>
                    onChangeNewKeyframeEffect(e.target.value as TransitionEffect)
                  }
                  className="px-2.5 py-1.5 rounded-md bg-[#121722] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {TRANSITION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>持续时长</span>
                    <span className="font-mono-tabular">
                      {newKeyframeDuration.toFixed(1)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="转场持续时长"
                    min={0.4}
                    max={2.2}
                    step={0.1}
                    value={newKeyframeDuration}
                    onChange={(e) =>
                      onChangeNewKeyframeDuration(Number(e.target.value))
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
                <label className="flex flex-col items-center gap-1 text-[11px] text-slate-400 cursor-pointer">
                  <span>光效色</span>
                  <input
                    type="color"
                    aria-label="转场染色"
                    value={newKeyframeTint}
                    onChange={(e) => onChangeNewKeyframeTint(e.target.value)}
                    className="w-9 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={onAddKeyframe}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>在当前播放头插入关键帧</span>
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-slate-300">
                已配置转场关键帧
              </span>

              {keyframes.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-800 rounded-md">
                  暂无关键帧。点击上方按钮或时间轴即可插入转场。
                </p>
              ) : (
                keyframes.map((kf) => {
                  const isSelected = kf.id === selectedKeyframeId;
                  return (
                    <div
                      key={kf.id}
                      className={`p-3 rounded-md border flex flex-col gap-2.5 transition-colors ${
                        isSelected
                          ? 'bg-slate-800/75 border-amber-500/70'
                          : 'bg-[#0B0E14] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-100 truncate">
                            {kf.label}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-slate-400">
                            {formatTimestamp(kf.time)} · {kf.duration.toFixed(1)}s
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPreviewKeyframe(kf)}
                            aria-label={`预览关键帧 ${kf.label}`}
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteKeyframe(kf.id)}
                            aria-label={`删除关键帧 ${kf.label}`}
                            className="p-1.5 rounded bg-slate-800 hover:bg-red-900/60 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label={`关键帧 ${kf.label} 转场效果`}
                          value={kf.effect}
                          onChange={(e) =>
                            onUpdateKeyframe(kf.id, (k) => ({
                              ...k,
                              effect: e.target.value as TransitionEffect,
                            }))
                          }
                          className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                        >
                          {TRANSITION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            aria-label={`关键帧 ${kf.label} 时长`}
                            min={0.4}
                            max={2.2}
                            step={0.1}
                            value={kf.duration}
                            onChange={(e) =>
                              onUpdateKeyframe(kf.id, (k) => ({
                                ...k,
                                duration: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-amber-500 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* TAB 3: PARTICLE LIGHTING SYSTEM */}
        {activeTab === 'particles' && selectedScene && (
          <>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="particle-preset-select"
                className="text-xs font-medium text-slate-300"
              >
                粒子物理预设（实时作用于当前场景）
              </label>
              <select
                id="particle-preset-select"
                value={selectedScene.particleConfig.preset}
                onChange={(e) =>
                  onUpdateScene(selectedScene.id, (s) => ({
                    ...s,
                    particleConfig: {
                      ...s.particleConfig,
                      preset: e.target.value as ParticlePreset,
                    },
                  }))
                }
                className="px-2.5 py-2 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                {PARTICLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-3">
              {(
                [
                  ['density', '粒子发射密度', 0, 1, 0.05],
                  ['speed', '物理运动速率', 0.2, 2.0, 0.05],
                  ['glowIntensity', '粒子光晕与辉光强度', 0, 1, 0.05],
                  ['bloomRadius', '泛光扩散半径', 0, 1, 0.05],
                  ['audioReactivity', '音频节拍脉冲响应', 0, 1, 0.05],
                  ['vignette', '暗角电影遮罩', 0, 1, 0.05],
                ] as const
              ).map(([field, label, min, max, step]) => (
                <div key={field} className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{label}</span>
                    <span className="font-mono-tabular text-slate-400">
                      {Math.round(selectedScene.particleConfig[field] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={label}
                    min={min}
                    max={max}
                    step={step}
                    value={selectedScene.particleConfig[field]}
                    onChange={(e) =>
                      onUpdateScene(selectedScene.id, (s) => ({
                        ...s,
                        particleConfig: {
                          ...s.particleConfig,
                          [field]: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              ))}
            </div>

            <label className="flex items-center justify-between px-3 py-2 rounded-md bg-[#0B0E14] border border-slate-800 text-xs text-slate-200 cursor-pointer">
              <span>复古像素扫描线纹理 (Scanlines)</span>
              <input
                type="checkbox"
                checked={selectedScene.particleConfig.scanlines}
                onChange={(e) =>
                  onUpdateScene(selectedScene.id, (s) => ({
                    ...s,
                    particleConfig: {
                      ...s.particleConfig,
                      scanlines: e.target.checked,
                    },
                  }))
                }
                className="accent-amber-500 cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() => onApplyParticlesToAll(selectedScene.particleConfig)}
              className="w-full px-3 py-2 rounded-md border border-slate-700 hover:border-amber-500/70 bg-[#0B0E14] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              将当前粒子与光影配置同步至全部场景
            </button>
          </>
        )}
      </div>

      {/* Bottom Sticky: Targeted AI Revision + Storyboard Confirmation Gate */}
      <div className="p-3.5 border-t border-slate-800 bg-[#0f141e] flex flex-col gap-2.5 shrink-0">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="storyboard-revision-input"
            className="text-[11px] font-medium text-slate-300"
          >
            对分镜不满意？输入文字描述进行针对性重新生成：
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="storyboard-revision-input"
              type="text"
              value={revisionPrompt}
              onChange={(e) => setRevisionPrompt(e.target.value)}
              placeholder="例如：第5幕改为雷雨闪电，纸飞机改为绕着主角飞…"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={!revisionPrompt.trim() || isRevisingStoryboard}
              onClick={() => {
                onReviseStoryboard(revisionPrompt.trim());
                setRevisionPrompt('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-medium text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRevisingStoryboard ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>重改分镜</span>
            </button>
          </div>
          {reviseError && (
            <p role="alert" className="text-[11px] text-red-300">
              {reviseError}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onConfirmStoryboard}
          className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            isStoryboardConfirmed
              ? 'bg-emerald-600/25 border border-emerald-500/60 text-emerald-300'
              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {isStoryboardConfirmed
              ? '分镜核对无误 · 已解锁导出'
              : '确认分镜无误，解锁导出'}
          </span>
        </button>
      </div>
    </aside>
  );
};
