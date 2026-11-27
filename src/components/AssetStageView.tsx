import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  RefreshCw,
  Wand2,
} from 'lucide-react';
import type {
  CelestialType,
  CustomCharacterDesign,
  CustomEnvironmentBlueprint,
  CustomPixelSprite,
  HorizonStyle,
  PixelAssetPack,
  PropPlacement,
} from '../types/mv';
import { PixelPreviewCanvas } from './PixelPreviewCanvas';

interface AssetStageViewProps {
  assetPack: PixelAssetPack;
  isGeneratingAssets: boolean;
  isGeneratingStoryboard: boolean;
  regeneratingSpriteId: string | null;
  stageError: string | null;
  onBackToScript: () => void;
  onChangeAssetPack: (updater: (prev: PixelAssetPack) => PixelAssetPack) => void;
  onRegenerateAllAssets: () => void;
  onRegenerateSprite: (spriteId: string, instruction: string) => void;
  onConfirmAssetsAndGenerateStoryboard: () => void;
}

const HAIR_OPTIONS: { value: CustomCharacterDesign['hairStyle']; label: string }[] = [
  { value: 'short', label: '利落短发' },
  { value: 'long', label: '飘逸长发' },
  { value: 'bob', label: '齐耳短发' },
  { value: 'spiky', label: '不羁刺猬发' },
  { value: 'hood', label: '风衣兜帽' },
];

const ACCESSORY_OPTIONS: { value: CustomCharacterDesign['accessory']; label: string }[] = [
  { value: 'none', label: '无随身配饰' },
  { value: 'umbrella', label: '雨中透明伞' },
  { value: 'satchel', label: '邮差斜挎包' },
  { value: 'guitar', label: '背负木吉他' },
  { value: 'camera', label: '复古胶片机' },
  { value: 'lantern', label: '手提暖光灯' },
  { value: 'headphones', label: '头戴式耳机' },
];

const CELESTIAL_OPTIONS: { value: CelestialType; label: string }[] = [
  { value: 'none', label: '无天体元素' },
  { value: 'sun', label: '落日 / 晨阳' },
  { value: 'crescent_moon', label: '夜空弯月' },
  { value: 'full_moon', label: '皎洁满月' },
  { value: 'aurora', label: '流光极光' },
  { value: 'stars', label: '闪烁繁星' },
  { value: 'storm_cloud', label: '厚重雨云' },
];

const HORIZON_OPTIONS: { value: HorizonStyle; label: string }[] = [
  { value: 'city_neon', label: '霓虹街景楼宇' },
  { value: 'station_canopy', label: '铁道站台雨棚' },
  { value: 'rooftop_wires', label: '天台电线天际' },
  { value: 'pine_mountains', label: '松林连绵山脊' },
  { value: 'ocean_horizon', label: '海岸线与栈道' },
  { value: 'warm_window', label: '室内格子旧窗' },
  { value: 'forest_ruins', label: '森林石拱遗迹' },
];

const PLACEMENT_OPTIONS: { value: PropPlacement; label: string }[] = [
  { value: 'character', label: '角色随身 / 互动' },
  { value: 'foreground', label: '前景特写' },
  { value: 'midground', label: '中景舞台' },
  { value: 'sky', label: '天空背景' },
];

export const AssetStageView: React.FC<AssetStageViewProps> = ({
  assetPack,
  isGeneratingAssets,
  isGeneratingStoryboard,
  regeneratingSpriteId,
  stageError,
  onBackToScript,
  onChangeAssetPack,
  onRegenerateAllAssets,
  onRegenerateSprite,
  onConfirmAssetsAndGenerateStoryboard,
}) => {
  const [spritePrompts, setSpritePrompts] = useState<Record<string, string>>({});

  const updateCharacter = (
    roleKey: 'protagonist' | 'companion',
    updater: (c: CustomCharacterDesign) => CustomCharacterDesign
  ) => {
    onChangeAssetPack((prev) => {
      const target = prev[roleKey];
      if (!target) return prev;
      return { ...prev, [roleKey]: updater(target) };
    });
  };

  const updateEnvironment = (
    envId: string,
    updater: (env: CustomEnvironmentBlueprint) => CustomEnvironmentBlueprint
  ) => {
    onChangeAssetPack((prev) => ({
      ...prev,
      environments: prev.environments.map((env) => (env.id === envId ? updater(env) : env)),
    }));
  };

  const updateSprite = (
    spriteId: string,
    updater: (sp: CustomPixelSprite) => CustomPixelSprite
  ) => {
    onChangeAssetPack((prev) => ({
      ...prev,
      sprites: prev.sprites.map((sp) => (sp.id === spriteId ? updater(sp) : sp)),
    }));
  };

  return (
    <section
      aria-label="第 2 步：专属像素资产核对"
      className="flex flex-col bg-[#121722] border border-slate-800 rounded-lg overflow-hidden h-full min-h-[600px]"
    >
      {/* Header Bar */}
      <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-[#0f141e]">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono-tabular font-semibold text-amber-400">
              STAGE 02 · 专属像素资产核对与微调
            </span>
            <span className="text-xs text-slate-500">·</span>
            <span className="text-xs text-slate-300">
              {assetPack.environments.length} 套环境蓝图 · {assetPack.sprites.length} 个 16×16 道具精灵
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            所有像素角色、定制天幕场景及 16×16 点阵道具均按脚本实时生成；核对无误后即可进入像素分镜生成。
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToScript}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回修改脚本</span>
          </button>

          <button
            type="button"
            onClick={onRegenerateAllAssets}
            disabled={isGeneratingAssets || isGeneratingStoryboard}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-xs font-medium text-slate-100 cursor-pointer"
          >
            {isGeneratingAssets ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>重新生成全套资产</span>
          </button>

          <button
            type="button"
            onClick={onConfirmAssetsAndGenerateStoryboard}
            disabled={isGeneratingStoryboard || isGeneratingAssets}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGeneratingStoryboard ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>正在编排像素分镜…</span>
              </>
            ) : (
              <>
                <span>像素资产核对无误，生成像素分镜</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {stageError && (
        <div
          role="alert"
          className="mx-5 mt-3 px-3.5 py-2.5 rounded-md bg-red-950/50 border border-red-800/80 text-xs text-red-200"
        >
          {stageError}
        </div>
      )}

      <div className="p-5 flex flex-col gap-6 overflow-y-auto flex-1">
        {/* Weather & VFX Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#0B0E14] border border-slate-800 text-xs">
          <div>
            <span className="font-semibold text-amber-300">天气系统规划：</span>
            <span className="text-slate-300">{assetPack.weatherSummary}</span>
          </div>
          <div>
            <span className="font-semibold text-amber-300">光影交互规则：</span>
            <span className="text-slate-300">{assetPack.vfxSummary}</span>
          </div>
        </div>

        {/* Section 1: Custom Characters */}
        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold text-slate-200">
            1. 定制像素角色设计（实时代码驱动渲染）
          </h3>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {(
              [
                ['protagonist', assetPack.protagonist],
                ...(assetPack.companion ? ([['companion', assetPack.companion]] as const) : []),
              ] as const
            ).map(([roleKey, char]) => (
              <div
                key={roleKey}
                className="p-3.5 rounded-lg bg-[#0B0E14] border border-slate-800 flex items-start gap-4"
              >
                <PixelPreviewCanvas mode="character" character={char} className="shrink-0" />
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      aria-label={`${char.role} 名称`}
                      value={char.name}
                      onChange={(e) =>
                        updateCharacter(roleKey, (c) => ({ ...c, name: e.target.value }))
                      }
                      className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-xs font-semibold text-slate-100 w-36 focus:border-amber-500 focus:outline-none"
                    />
                    <span className="text-[11px] text-amber-300">{char.role}</span>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed">{char.description}</p>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label={`${char.name} 发型`}
                      value={char.hairStyle}
                      onChange={(e) =>
                        updateCharacter(roleKey, (c) => ({
                          ...c,
                          hairStyle: e.target.value as CustomCharacterDesign['hairStyle'],
                        }))
                      }
                      className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    >
                      {HAIR_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`${char.name} 随身配饰`}
                      value={char.accessory}
                      onChange={(e) =>
                        updateCharacter(roleKey, (c) => ({
                          ...c,
                          accessory: e.target.value as CustomCharacterDesign['accessory'],
                        }))
                      }
                      className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                    >
                      {ACCESSORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    {(
                      [
                        ['bodyColor', '外套'],
                        ['hairColor', '发色'],
                        ['scarfColor', '围巾'],
                        ['accentColor', '点缀'],
                      ] as const
                    ).map(([field, label]) => (
                      <label
                        key={field}
                        className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer"
                      >
                        <input
                          type="color"
                          aria-label={`${char.name} ${label}`}
                          value={char[field]}
                          onChange={(e) =>
                            updateCharacter(roleKey, (c) => ({
                              ...c,
                              [field]: e.target.value,
                            }))
                          }
                          className="w-6 h-5 rounded border border-slate-700 bg-transparent cursor-pointer"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Custom Environments */}
        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold text-slate-200">
            2. 定制环境舞台蓝图 ({assetPack.environments.length} 套)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {assetPack.environments.map((env) => (
              <div
                key={env.id}
                className="p-3 rounded-lg bg-[#0B0E14] border border-slate-800 flex flex-col gap-2.5"
              >
                <div className="flex items-start gap-3">
                  <PixelPreviewCanvas
                    mode="environment"
                    environment={env}
                    className="w-32 h-[72px] shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    <input
                      type="text"
                      aria-label={`场景名称 ${env.name}`}
                      value={env.name}
                      onChange={(e) =>
                        updateEnvironment(env.id, (item) => ({ ...item, name: e.target.value }))
                      }
                      className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-xs font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-400 line-clamp-2">{env.description}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label={`${env.name} 天体`}
                    value={env.celestial}
                    onChange={(e) =>
                      updateEnvironment(env.id, (item) => ({
                        ...item,
                        celestial: e.target.value as CelestialType,
                      }))
                    }
                    className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-[11px] text-slate-200 focus:border-amber-500 focus:outline-none"
                  >
                    {CELESTIAL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`${env.name} 地平线风格`}
                    value={env.horizonStyle}
                    onChange={(e) =>
                      updateEnvironment(env.id, (item) => ({
                        ...item,
                        horizonStyle: e.target.value as HorizonStyle,
                      }))
                    }
                    className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-[11px] text-slate-200 focus:border-amber-500 focus:outline-none"
                  >
                    {HORIZON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    {(
                      [
                        ['skyTop', '天顶'],
                        ['skyBottom', '暮色'],
                        ['accentColor', '霓虹'],
                        ['groundColor', '地面'],
                      ] as const
                    ).map(([field, label]) => (
                      <label
                        key={field}
                        className="flex items-center gap-1 text-[10px] text-slate-400 cursor-pointer"
                      >
                        <input
                          type="color"
                          aria-label={`${env.name} ${label}`}
                          value={env[field]}
                          onChange={(e) =>
                            updateEnvironment(env.id, (item) => ({
                              ...item,
                              [field]: e.target.value,
                            }))
                          }
                          className="w-5 h-4 rounded border border-slate-700 bg-transparent cursor-pointer"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                  <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={env.reflectiveGround}
                      onChange={(e) =>
                        updateEnvironment(env.id, (item) => ({
                          ...item,
                          reflectiveGround: e.target.checked,
                        }))
                      }
                      className="accent-amber-500"
                    />
                    <span>水面倒影</span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Bespoke 16x16 Pixel Sprites */}
        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold text-slate-200">
            3. 定制 16×16 像素道具精灵 ({assetPack.sprites.length} 个 — 支持文字针对性重绘)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {assetPack.sprites.map((sp) => {
              const promptVal = spritePrompts[sp.id] ?? '';
              const isBusy = regeneratingSpriteId === sp.id;
              return (
                <div
                  key={sp.id}
                  className="p-3 rounded-lg bg-[#0B0E14] border border-slate-800 flex flex-col gap-2.5"
                >
                  <div className="flex items-start gap-3">
                    <PixelPreviewCanvas mode="sprite" sprite={sp} className="shrink-0" />
                    <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          aria-label={`精灵名称 ${sp.name}`}
                          value={sp.name}
                          onChange={(e) =>
                            updateSprite(sp.id, (item) => ({ ...item, name: e.target.value }))
                          }
                          className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-xs font-semibold text-slate-100 w-36 focus:border-amber-500 focus:outline-none"
                        />
                        <select
                          aria-label={`${sp.name} 默认锚点`}
                          value={sp.defaultPlacement}
                          onChange={(e) =>
                            updateSprite(sp.id, (item) => ({
                              ...item,
                              defaultPlacement: e.target.value as PropPlacement,
                            }))
                          }
                          className="px-2 py-1 rounded bg-[#121722] border border-slate-800 text-[11px] text-slate-200 focus:border-amber-500 focus:outline-none"
                        >
                          {PLACEMENT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {sp.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label={`重绘 ${sp.name} 描述`}
                      value={promptVal}
                      onChange={(e) =>
                        setSpritePrompts((prev) => ({ ...prev, [sp.id]: e.target.value }))
                      }
                      placeholder="输入重绘要求，如：改成泛蓝光的玻璃瓶…"
                      className="flex-1 min-w-0 px-2.5 py-1 rounded bg-[#121722] border border-slate-800 text-[11px] text-slate-200 focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!promptVal.trim() || isBusy}
                      onClick={() => {
                        onRegenerateSprite(sp.id, promptVal.trim());
                        setSpritePrompts((prev) => ({ ...prev, [sp.id]: '' }));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-[11px] font-medium text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Wand2 className="w-3 h-3" />
                      )}
                      <span>AI 重绘</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
