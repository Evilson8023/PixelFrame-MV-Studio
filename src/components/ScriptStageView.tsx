import React, { useState } from 'react';
import {
  ArrowRight,
  Loader2,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { formatTimestamp } from '../engine/timelineMath';
import type {
  BeatCutType,
  CameraFraming,
  CharacterAction,
  CharacterEmotion,
  ChoreographyType,
  EmoteBubbleType,
  MVScript,
  SceneLandmarkType,
  ScriptBeat,
} from '../types/mv';

interface ScriptStageViewProps {
  script: MVScript;
  beatMarkers: number[];
  isGeneratingScript: boolean;
  isGeneratingAssets: boolean;
  stageError: string | null;
  onChangeScript: (updater: (prev: MVScript) => MVScript) => void;
  onRefineScriptWithAI: (instruction: string) => void;
  onConfirmScriptAndGenerateAssets: () => void;
}

const BEAT_TYPE_OPTIONS: { value: BeatCutType; label: string }[] = [
  { value: 'lyric_line', label: '单句歌词镜头' },
  { value: 'beat_drop', label: '音频卡点切镜' },
  { value: 'climax_surge', label: '副歌高潮爆发' },
  { value: 'bridge_pause', label: '间奏/留白停顿' },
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
  { value: 'closeup', label: '近景情绪特写' },
];

export const ScriptStageView: React.FC<ScriptStageViewProps> = ({
  script,
  beatMarkers,
  isGeneratingScript,
  isGeneratingAssets,
  stageError,
  onChangeScript,
  onRefineScriptWithAI,
  onConfirmScriptAndGenerateAssets,
}) => {
  const [refineInput, setRefineInput] = useState('');

  const updateBeat = (beatId: string, updater: (b: ScriptBeat) => ScriptBeat) => {
    onChangeScript((prev) => ({
      ...prev,
      beats: prev.beats.map((b) => (b.id === beatId ? updater(b) : b)),
    }));
  };

  const handleSplitBeat = (beatId: string) => {
    onChangeScript((prev) => {
      const idx = prev.beats.findIndex((b) => b.id === beatId);
      if (idx === -1) return prev;
      const target = prev.beats[idx];
      if (target.endTime - target.startTime < 1.2) return prev;
      const mid = Number(((target.startTime + target.endTime) / 2).toFixed(2));
      const first: ScriptBeat = { ...target, endTime: mid };
      const second: ScriptBeat = {
        ...target,
        id: `beat-${Date.now()}`,
        startTime: mid,
        beatType: 'beat_drop',
        sectionTag: `${target.sectionTag} · 卡点细分`,
        storyBeat: `${target.storyBeat}（卡点特写推进）`,
      };
      const next = [...prev.beats];
      next.splice(idx, 1, first, second);
      return {
        ...prev,
        beats: next.map((b, i) => ({ ...b, index: i + 1 })),
      };
    });
  };

  const handleDeleteBeat = (beatId: string) => {
    onChangeScript((prev) => {
      if (prev.beats.length <= 2) return prev;
      const filtered = prev.beats.filter((b) => b.id !== beatId);
      return {
        ...prev,
        beats: filtered.map((b, i) => ({ ...b, index: i + 1 })),
      };
    });
  };

  const handleAddBeat = () => {
    onChangeScript((prev) => {
      const last = prev.beats[prev.beats.length - 1];
      const end = prev.duration || 44;
      const splitStart = last
        ? Number(Math.max(0, last.endTime - 2.5).toFixed(2))
        : 0;
      const adjusted = prev.beats.map((b, i) =>
        i === prev.beats.length - 1 && b.endTime - splitStart > 1.0
          ? { ...b, endTime: splitStart }
          : b
      );
      const added: ScriptBeat = {
        id: `beat-${Date.now()}`,
        index: adjusted.length + 1,
        startTime: splitStart,
        endTime: end,
        sectionTag: '追加卡点镜头',
        beatType: 'beat_drop',
        lyricLine: last?.lyricLine || '新增卡点片段',
        storyBeat: '补充情绪或道具互动细节的过渡镜头。',
        environmentIdea: last?.environmentIdea || '延续上一幕场景氛围',
        characterAction: 'reach_out',
        companionPresent: Boolean(last?.companionPresent),
        propsNeeded: last?.propsNeeded ?? ['记忆道具'],
        weatherIdea: last?.weatherIdea || '微风光尘',
        vfxIdea: '节拍脉冲辉光',
        interactionScript: '道具在风中与主角肢体动作产生实时光线互动。',
      };
      return {
        ...prev,
        beats: [...adjusted, added],
      };
    });
  };

  return (
    <section
      aria-label="第 1 步：分镜脚本工作台"
      className="flex flex-col bg-[#121722] border border-slate-800 rounded-lg overflow-hidden h-full min-h-[600px]"
    >
      {/* Header Bar */}
      <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-[#0f141e]">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono-tabular font-semibold text-amber-400">
              STAGE 01 · 分镜脚本策划与卡点拆分
            </span>
            <span className="text-xs text-slate-500">·</span>
            <span className="text-xs text-slate-300">
              共 {script.beats.length} 幕分镜 · 已识别 {beatMarkers.length} 个音频卡点
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            先审阅或自由修改故事世界观、角色设定、卡点镜头与互动关系；确认脚本后再生成本曲专属像素资产。
          </p>
        </div>

        <button
          type="button"
          onClick={onConfirmScriptAndGenerateAssets}
          disabled={isGeneratingAssets || isGeneratingScript}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isGeneratingAssets ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>正在依据脚本绘制像素资产…</span>
            </>
          ) : (
            <>
              <span>确认分镜脚本，生成像素资产</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>

      {stageError && (
        <div
          role="alert"
          className="mx-5 mt-3 px-3.5 py-2.5 rounded-md bg-red-950/50 border border-red-800/80 text-xs text-red-200"
        >
          {stageError}
        </div>
      )}

      <div className="p-5 flex flex-col gap-5 overflow-y-auto flex-1">
        {/* Song Worldview & Character Specs */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 p-4 rounded-lg bg-[#0B0E14] border border-slate-800">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="script-world-setting" className="text-xs font-medium text-slate-300">
              专属世界观与美术舞台（由歌曲发散生成）
            </label>
            <textarea
              id="script-world-setting"
              rows={2}
              value={script.worldSetting}
              onChange={(e) =>
                onChangeScript((prev) => ({ ...prev, worldSetting: e.target.value }))
              }
              className="px-3 py-2 rounded-md bg-[#121722] border border-slate-800 focus:border-amber-500 focus:outline-none text-xs text-slate-100 leading-relaxed resize-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="script-story-arc" className="text-xs font-medium text-slate-300">
              完整故事主线脉络
            </label>
            <textarea
              id="script-story-arc"
              rows={2}
              value={script.storyArc}
              onChange={(e) =>
                onChangeScript((prev) => ({ ...prev, storyArc: e.target.value }))
              }
              className="px-3 py-2 rounded-md bg-[#121722] border border-slate-800 focus:border-amber-500 focus:outline-none text-xs text-slate-100 leading-relaxed resize-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="script-protagonist" className="text-xs font-medium text-slate-300">
              主角外观与核心性格设定
            </label>
            <input
              id="script-protagonist"
              type="text"
              value={script.protagonistSpec}
              onChange={(e) =>
                onChangeScript((prev) => ({ ...prev, protagonistSpec: e.target.value }))
              }
              className="px-3 py-1.5 rounded-md bg-[#121722] border border-slate-800 focus:border-amber-500 focus:outline-none text-xs text-slate-100"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="script-companion" className="text-xs font-medium text-slate-300">
              同行伴侣 / 关键配角设定（可选）
            </label>
            <input
              id="script-companion"
              type="text"
              value={script.companionSpec ?? ''}
              onChange={(e) =>
                onChangeScript((prev) => ({ ...prev, companionSpec: e.target.value }))
              }
              placeholder="若双人叙事可在此填写伴行角色特征…"
              className="px-3 py-1.5 rounded-md bg-[#121722] border border-slate-800 focus:border-amber-500 focus:outline-none text-xs text-slate-100"
            />
          </div>
        </div>

        {/* Conversational AI Script Tweak */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-3 rounded-lg bg-[#0B0E14] border border-slate-800">
          <div className="flex items-center gap-2 text-xs text-amber-300 shrink-0 font-medium">
            <Sparkles className="w-4 h-4" />
            <span>AI 脚本微调：</span>
          </div>
          <input
            type="text"
            aria-label="脚本微调需求描述"
            value={refineInput}
            onChange={(e) => setRefineInput(e.target.value)}
            placeholder="例如：把副歌改成暴风雨海边灯塔对峙，增加纸船和闪电的互动镜头…"
            className="flex-1 min-w-0 px-3 py-1.5 rounded-md bg-[#121722] border border-slate-800 focus:border-amber-500 focus:outline-none text-xs text-slate-100"
          />
          <button
            type="button"
            disabled={!refineInput.trim() || isGeneratingScript}
            onClick={() => {
              onRefineScriptWithAI(refineInput.trim());
              setRefineInput('');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGeneratingScript ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>按要求修改脚本</span>
          </button>
        </div>

        {/* Granular Beat-Cut Script Cards */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-200">
              逐句 / 卡点细化分镜脚本 ({script.beats.length} 幕)
            </h3>
            <button
              type="button"
              onClick={handleAddBeat}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增卡点分镜</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {script.beats.map((beat) => (
              <div
                key={beat.id}
                className="p-3.5 rounded-lg bg-[#0B0E14] border border-slate-800 hover:border-slate-700 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-mono-tabular text-amber-300 font-semibold">
                      #{String(beat.index).padStart(2, '0')}
                    </span>
                    <input
                      type="text"
                      aria-label={`分镜 ${beat.index} 段落标签`}
                      value={beat.sectionTag}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({ ...b, sectionTag: e.target.value }))
                      }
                      className="w-36 px-2 py-1 rounded bg-[#121722] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                    <select
                      aria-label={`分镜 ${beat.index} 切镜类型`}
                      value={beat.beatType}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({
                          ...b,
                          beatType: e.target.value as BeatCutType,
                        }))
                      }
                      className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    >
                      {BEAT_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-tabular text-slate-400">
                      {formatTimestamp(beat.startTime)} – {formatTimestamp(beat.endTime)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSplitBeat(beat.id)}
                      title="拆分为两个更密集的卡点分镜"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] cursor-pointer"
                    >
                      <Scissors className="w-3 h-3" />
                      <span>再细分</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBeat(beat.id)}
                      aria-label={`删除第 ${beat.index} 幕脚本`}
                      className="p-1 rounded bg-slate-800 hover:bg-red-900/60 text-slate-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Lyric + Story */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">对应歌词 / 段落节点</label>
                    <input
                      type="text"
                      value={beat.lyricLine}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({ ...b, lyricLine: e.target.value }))
                      }
                      className="px-2.5 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-amber-200 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">镜头叙事动作描述</label>
                    <input
                      type="text"
                      value={beat.storyBeat}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({ ...b, storyBeat: e.target.value }))
                      }
                      className="px-2.5 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Environment, Props, Action, Weather */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">定制场景舞台</label>
                    <input
                      type="text"
                      value={beat.environmentIdea}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({ ...b, environmentIdea: e.target.value }))
                      }
                      className="px-2.5 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">需生成道具（逗号分隔）</label>
                    <input
                      type="text"
                      value={beat.propsNeeded.join(', ')}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({
                          ...b,
                          propsNeeded: e.target.value
                            .split(/[,，、]/)
                            .map((s) => s.trim())
                            .filter(Boolean),
                        }))
                      }
                      className="px-2.5 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">天气与光效构想</label>
                    <input
                      type="text"
                      value={`${beat.weatherIdea}${beat.vfxIdea ? ` · ${beat.vfxIdea}` : ''}`}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({
                          ...b,
                          weatherIdea: e.target.value,
                          vfxIdea: '',
                        }))
                      }
                      className="px-2.5 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">角色姿态与同行</label>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={beat.characterAction}
                        onChange={(e) =>
                          updateBeat(beat.id, (b) => ({
                            ...b,
                            characterAction: e.target.value as CharacterAction,
                          }))
                        }
                        className="flex-1 px-2 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                      >
                        {ACTION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-[#121722] border border-slate-800 text-[11px] text-slate-300 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={beat.companionPresent}
                          onChange={(e) =>
                            updateBeat(beat.id, (b) => ({
                              ...b,
                              companionPresent: e.target.checked,
                            }))
                          }
                          className="accent-amber-500"
                        />
                        <span>双人</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Choreography, Emotion, Emote Bubble, Landmark, Framing */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">剧情走位编排</label>
                    <select
                      aria-label={`分镜 ${beat.index} 剧情走位`}
                      value={beat.choreography ?? 'solo_journey'}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({
                          ...b,
                          choreography: e.target.value as ChoreographyType,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    >
                      {CHOREOGRAPHY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">角色表情</label>
                    <select
                      aria-label={`分镜 ${beat.index} 角色表情`}
                      value={beat.characterEmotion ?? 'singing'}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({
                          ...b,
                          characterEmotion: e.target.value as CharacterEmotion,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    >
                      {EMOTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">头顶漫画气泡</label>
                    <select
                      aria-label={`分镜 ${beat.index} 漫画气泡`}
                      value={beat.emoteBubble ?? 'none'}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({
                          ...b,
                          emoteBubble: e.target.value as EmoteBubbleType,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    >
                      {BUBBLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">叙事地标建筑</label>
                    <select
                      aria-label={`分镜 ${beat.index} 叙事地标`}
                      value={beat.sceneLandmark ?? 'none'}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({
                          ...b,
                          sceneLandmark: e.target.value as SceneLandmarkType,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    >
                      {LANDMARK_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-400">镜头景别</label>
                    <select
                      aria-label={`分镜 ${beat.index} 镜头景别`}
                      value={beat.cameraFraming ?? 'medium'}
                      onChange={(e) =>
                        updateBeat(beat.id, (b) => ({
                          ...b,
                          cameraFraming: e.target.value as CameraFraming,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    >
                      {FRAMING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Explicit Interaction Script */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-amber-300/90 font-medium">
                    元素交互脚本（角色 × 道具 × 场景 × 天气 × 特效如何联动）
                  </label>
                  <input
                    type="text"
                    value={beat.interactionScript}
                    onChange={(e) =>
                      updateBeat(beat.id, (b) => ({ ...b, interactionScript: e.target.value }))
                    }
                    className="px-2.5 py-1.5 rounded bg-[#121722] border border-amber-500/30 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
