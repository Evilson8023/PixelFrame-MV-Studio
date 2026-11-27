import React from 'react';
import { Loader2, Music, RefreshCw, Upload, Wand2 } from 'lucide-react';
import type { MVProject, MVScript, PixelAssetPack, WorkflowStage } from '../types/mv';
import { formatTimestamp } from '../engine/timelineMath';

interface LeftStoryPanelProps {
  workflowStage: WorkflowStage;
  project: MVProject;
  script: MVScript;
  assetPack: PixelAssetPack;
  beatMarkers: number[];
  songTitle: string;
  songArtist: string;
  rawLyrics: string;
  audioFileName: string | null;
  currentTime: number;
  selectedSceneId: string;
  isGeneratingScript: boolean;
  analyzeError: string | null;
  onChangeTitle: (val: string) => void;
  onChangeArtist: (val: string) => void;
  onChangeLyrics: (val: string) => void;
  onUploadAudio: (file: File) => void;
  onRestoreDemo: () => void;
  onSyncLyricsOnly: () => void;
  onGenerateScriptWithAI: () => void;
  onSelectScene: (sceneId: string, startTime: number) => void;
  onJumpStage: (stage: WorkflowStage) => void;
}

export const LeftStoryPanel: React.FC<LeftStoryPanelProps> = ({
  workflowStage,
  project,
  script,
  assetPack,
  beatMarkers,
  songTitle,
  songArtist,
  rawLyrics,
  audioFileName,
  currentTime,
  selectedSceneId,
  isGeneratingScript,
  analyzeError,
  onChangeTitle,
  onChangeArtist,
  onChangeLyrics,
  onUploadAudio,
  onRestoreDemo,
  onSyncLyricsOnly,
  onGenerateScriptWithAI,
  onSelectScene,
  onJumpStage,
}) => {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadAudio(file);
    }
    e.target.value = '';
  };

  return (
    <aside
      aria-label="歌曲初始素材与分镜脚本驱动"
      className="flex flex-col bg-[#121722] border border-slate-800 rounded-lg overflow-hidden h-full"
    >
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-100">
          初始素材：音频与歌词
        </h2>
        <button
          type="button"
          onClick={onRestoreDemo}
          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          <span>载入示例曲目</span>
        </button>
      </div>

      <div className="p-4 flex flex-col gap-3.5 overflow-y-auto flex-1">
        {/* Audio File Upload */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">歌曲音频</span>
            <span className="text-xs font-mono-tabular text-slate-400">
              {formatTimestamp(project.duration)} · {Math.round(project.bpm)} BPM · {beatMarkers.length} 卡点
            </span>
          </div>

          <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-md border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#0B0E14] text-xs text-slate-300 cursor-pointer transition-colors">
            <span className="flex items-center gap-2 min-w-0">
              <Music className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">
                {audioFileName
                  ? audioFileName
                  : '内置合成器示例曲目（点击上传 MP3 / WAV）'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 text-slate-200 whitespace-nowrap shrink-0">
              <Upload className="w-3 h-3" />
              <span>上传</span>
            </span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        </div>

        {/* Title & Artist */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="mv-song-title" className="text-xs text-slate-400">
              曲目名称
            </label>
            <input
              id="mv-song-title"
              type="text"
              value={songTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="输入歌名"
              className="px-2.5 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 focus:border-amber-500 focus:outline-none text-xs text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="mv-song-artist" className="text-xs text-slate-400">
              创作者
            </label>
            <input
              id="mv-song-artist"
              type="text"
              value={songArtist}
              onChange={(e) => onChangeArtist(e.target.value)}
              placeholder="歌手或制作人"
              className="px-2.5 py-1.5 rounded-md bg-[#0B0E14] border border-slate-800 focus:border-amber-500 focus:outline-none text-xs text-slate-100"
            />
          </div>
        </div>

        {/* Lyrics Editor */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="mv-lyrics-input"
              className="text-xs font-medium text-slate-300"
            >
              歌词文本（支持 LRC 或纯文本）
            </label>
            <button
              type="button"
              onClick={onSyncLyricsOnly}
              className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-2 cursor-pointer"
            >
              仅同步字幕
            </button>
          </div>
          <textarea
            id="mv-lyrics-input"
            rows={5}
            value={rawLyrics}
            onChange={(e) => onChangeLyrics(e.target.value)}
            placeholder="[00:04.00] 在这里粘贴带有时间戳或分行的歌词…"
            className="w-full px-3 py-2 rounded-md bg-[#0B0E14] border border-slate-800 focus:border-amber-500 focus:outline-none text-xs leading-relaxed text-slate-200 font-mono-tabular resize-none"
          />
        </div>

        {/* Step 1 Generation CTA */}
        <button
          type="button"
          onClick={onGenerateScriptWithAI}
          disabled={isGeneratingScript}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
        >
          {isGeneratingScript ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>正在根据音频与歌词策划分镜脚本…</span>
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" />
              <span>第 1 步：生成可编辑分镜脚本</span>
            </>
          )}
        </button>

        {analyzeError && (
          <div
            role="alert"
            className="px-3 py-2.5 rounded-md bg-red-950/50 border border-red-800/80 text-xs text-red-200 leading-relaxed flex flex-col gap-2"
          >
            <span>{analyzeError}</span>
            <button
              type="button"
              onClick={onGenerateScriptWithAI}
              disabled={isGeneratingScript}
              className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-900/60 hover:bg-red-800/70 text-red-100 text-[11px] font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>立即重试</span>
            </button>
          </div>
        )}

        {/* Stage-Aware Summary / Shot List */}
        {workflowStage !== 'storyboard' ? (
          <div className="pt-2 border-t border-slate-800 flex flex-col gap-2.5 text-xs">
            <div className="text-xs font-semibold text-slate-200">导演工作流当前进度</div>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => onJumpStage('script')}
                className={`px-3 py-2 rounded-md border text-left transition-colors cursor-pointer ${
                  workflowStage === 'script'
                    ? 'bg-slate-800/85 border-amber-500/70 text-amber-300'
                    : 'bg-[#0B0E14] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">1. 分镜脚本 ({script.beats.length} 幕卡点)</div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">{script.worldSetting}</div>
              </button>

              <button
                type="button"
                onClick={() => onJumpStage('assets')}
                className={`px-3 py-2 rounded-md border text-left transition-colors cursor-pointer ${
                  workflowStage === 'assets'
                    ? 'bg-slate-800/85 border-amber-500/70 text-amber-300'
                    : 'bg-[#0B0E14] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">
                  2. 像素资产 ({assetPack.environments.length} 场景 · {assetPack.sprites.length} 道具)
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  主角：{assetPack.protagonist.name}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onJumpStage('storyboard')}
                className="px-3 py-2 rounded-md border bg-[#0B0E14] border-slate-800 text-slate-300 hover:border-slate-700 text-left transition-colors cursor-pointer"
              >
                <div className="font-semibold">3. 像素分镜预览与修改 ({project.scenes.length} 幕)</div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  可实时预览互动并在核对无误后解锁导出
                </div>
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-2 border-t border-slate-800 flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200 whitespace-nowrap">
                  细粒度像素分镜 ({project.scenes.length} 幕)
                </span>
                <span className="text-xs text-slate-400 truncate">{project.overallMood}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {project.storySummary}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              {project.scenes.map((scene) => {
                const isCurrent =
                  currentTime >= scene.startTime && currentTime <= scene.endTime;
                const isSelected = scene.id === selectedSceneId;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => onSelectScene(scene.id, scene.startTime + 0.15)}
                    className={`w-full text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800/85 border-amber-500/70'
                        : isCurrent
                          ? 'bg-slate-800/45 border-slate-700'
                          : 'bg-[#0B0E14] border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-100 truncate">
                        {scene.title}
                      </span>
                      <span className="font-mono-tabular text-slate-400 shrink-0">
                        {formatTimestamp(scene.startTime)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                      <span>{scene.sectionTag ?? scene.chapterLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{scene.emotion}</span>
                    </div>
                    {scene.interactionSummary && (
                      <div className="mt-1 text-[11px] text-amber-200/85 truncate">
                        联动：{scene.interactionSummary}
                      </div>
                    )}
                    {scene.props.length > 0 && (
                      <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                        道具：{scene.props.map((p) => p.label).join(' · ')}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
