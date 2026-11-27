import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MVAudioEngine } from '../engine/audioEngine';
import { renderDynamicLyricsOverlay } from '../engine/lyricRenderer';
import { PixelParticleSystem } from '../engine/particles';
import { PIXEL_H, PIXEL_W } from '../engine/pixelPrimitives';
import { renderPixelScene } from '../engine/sceneRenderer';
import {
  formatTimestamp,
  getActiveLyricAtTime,
  getActiveSceneAtTime,
  getActiveTransitionAtTime,
} from '../engine/timelineMath';
import { applyPixelTransition } from '../engine/transitions';
import type { AudioFrameFeatures, MVProject } from '../types/mv';

interface MVViewportProps {
  project: MVProject;
  audioEngine: MVAudioEngine;
  isPlaying: boolean;
  currentTime: number;
  seekTrigger: number;
  isExporting: boolean;
  exportProgress: number;
  exportElapsedSec?: number;
  exportTotalSec?: number;
  exportLabel?: string;
  canvasWidth?: number;
  canvasHeight?: number;
  onTogglePlay: () => void;
  onRestart: () => void;
  onTimeTick: (time: number) => void;
  onAddKeyframeAtCurrent: () => void;
  onCancelExport?: () => void;
  onRegisterCanvasRef: (canvas: HTMLCanvasElement | null) => void;
}

const TRANSITION_LABELS: Record<string, string> = {
  dither_dissolve: '抖动溶隐',
  pixel_wipe: '像素擦除',
  iris_circle: '虹膜收缩',
  glitch_tear: '扫描撕裂',
  flash_bloom: '辉光闪白',
  crt_collapse: 'CRT 开合',
};

export const MVViewport: React.FC<MVViewportProps> = ({
  project,
  audioEngine,
  isPlaying,
  currentTime,
  seekTrigger,
  isExporting,
  exportProgress,
  exportElapsedSec = 0,
  exportTotalSec = 0,
  exportLabel = '',
  canvasWidth = 1280,
  canvasHeight = 720,
  onTogglePlay,
  onRestart,
  onTimeTick,
  onAddKeyframeAtCurrent,
  onCancelExport,
  onRegisterCanvasRef,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const projectRef = useRef(project);
  const isPlayingRef = useRef(isPlaying);
  const currentTimeRef = useRef(currentTime);
  const onTimeTickRef = useRef(onTimeTick);

  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [spectrumBars, setSpectrumBars] = useState<number[]>(() =>
    new Array(12).fill(0.15)
  );
  const [activeTransitionLabel, setActiveTransitionLabel] = useState<string | null>(null);

  const dirtyRef = useRef(true);

  const renderTriggerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    projectRef.current = project;
    dirtyRef.current = true;
    renderTriggerRef.current?.();
  }, [project]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    dirtyRef.current = true;
    renderTriggerRef.current?.();
  }, [isPlaying]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
    dirtyRef.current = true;
    renderTriggerRef.current?.();
  }, [currentTime]);

  useEffect(() => {
    onTimeTickRef.current = onTimeTick;
  }, [onTimeTick]);

  useEffect(() => {
    if (displayCanvasRef.current) {
      onRegisterCanvasRef(displayCanvasRef.current);
    }
    return () => onRegisterCanvasRef(null);
  }, [onRegisterCanvasRef]);

  // Keep audio engine synced on manual seek or resolution switch
  useEffect(() => {
    currentTimeRef.current = currentTime;
    dirtyRef.current = true;
    renderTriggerRef.current?.();
  }, [seekTrigger, currentTime, canvasWidth, canvasHeight]);

  // Main real-time procedural pixel rendering engine (mounted once)
  useEffect(() => {
    const displayCanvas = displayCanvasRef.current;
    if (!displayCanvas) return;
    const displayCtx = displayCanvas.getContext('2d');
    if (!displayCtx) return;

    const fromBuffer = document.createElement('canvas');
    fromBuffer.width = PIXEL_W;
    fromBuffer.height = PIXEL_H;
    const fromCtx = fromBuffer.getContext('2d', { willReadFrequently: true });

    const toBuffer = document.createElement('canvas');
    toBuffer.width = PIXEL_W;
    toBuffer.height = PIXEL_H;
    const toCtx = toBuffer.getContext('2d', { willReadFrequently: true });

    const compBuffer = document.createElement('canvas');
    compBuffer.width = PIXEL_W;
    compBuffer.height = PIXEL_H;
    const compCtx = compBuffer.getContext('2d');

    if (!fromCtx || !toCtx || !compCtx) return;

    const particles = new PixelParticleSystem();
    let rafId: number | null = null;
    let lastTs = performance.now();
    let frameAccum = 0;
    let uiSyncAccum = 0;
    let lastTransitionName: string | null = null;
    const targetFrameDt = 1 / 30;

    const paintFrame = (dt: number, playing: boolean) => {
      const proj = projectRef.current;
      const audio: AudioFrameFeatures = audioEngine.tickAndSample(dt, playing);

      if (playing) {
        currentTimeRef.current = audioEngine.getCurrentTime();
        if (currentTimeRef.current >= proj.duration) {
          audioEngine.seek(0);
          currentTimeRef.current = 0;
        }
      }

      const t = currentTimeRef.current;
      const sceneLookup = getActiveSceneAtTime(proj.scenes, t);
      const transLookup = getActiveTransitionAtTime(proj, t);
      const lyricLookup = getActiveLyricAtTime(proj.lyrics, t);

      if (sceneLookup) {
        const activeScene = sceneLookup.scene;

        if (transLookup) {
          renderPixelScene(
            fromCtx,
            transLookup.fromScene,
            t,
            Math.max(0, t - transLookup.fromScene.startTime),
            0.9,
            audio,
            proj.assetPack
          );
          renderPixelScene(
            toCtx,
            transLookup.toScene,
            t,
            Math.max(0, t - transLookup.toScene.startTime),
            0.1,
            audio,
            proj.assetPack
          );
          applyPixelTransition(
            compCtx,
            fromBuffer,
            toBuffer,
            transLookup.keyframe.effect,
            transLookup.progress,
            transLookup.keyframe.intensity,
            transLookup.keyframe.tintColor
          );
          particles.updateAndRender(
            compCtx,
            dt,
            t,
            transLookup.progress < 0.5
              ? transLookup.fromScene.particleConfig
              : transLookup.toScene.particleConfig,
            activeScene.palette.accent,
            activeScene.palette.lightGlow,
            audio
          );
        } else {
          renderPixelScene(
            compCtx,
            activeScene,
            t,
            sceneLookup.localTime,
            sceneLookup.progress,
            audio,
            proj.assetPack
          );
          particles.updateAndRender(
            compCtx,
            dt,
            t,
            activeScene.particleConfig,
            activeScene.palette.accent,
            activeScene.palette.lightGlow,
            audio
          );
        }

        // Upscale 320x180 pixel buffer onto display canvas crisply with cameraFraming & impact shake
        const framing = activeScene.cameraFraming ?? 'medium';
        const zoom =
          framing === 'closeup' ? 1.36 : framing === 'medium' ? 1.12 : 1.0;
        const srcW = Math.round(PIXEL_W / zoom);
        const srcH = Math.round(PIXEL_H / zoom);
        const isConflict = activeScene.choreography === 'vehicle_conflict';
        const shakeX =
          (isConflict && sceneLookup.localTime < 1.2) || audio.beatPulse > 0.72
            ? Math.round(Math.sin(t * 48) * (isConflict ? 3 : 1.5))
            : 0;
        const shakeY =
          isConflict && sceneLookup.localTime < 1.2
            ? Math.round(Math.cos(t * 54) * 2)
            : 0;
        const rawSrcX = Math.round((PIXEL_W - srcW) * 0.5 + shakeX);
        const rawSrcY = Math.round((PIXEL_H - srcH) * 0.56 + shakeY);
        const srcX = Math.max(0, Math.min(PIXEL_W - srcW, rawSrcX));
        const srcY = Math.max(0, Math.min(PIXEL_H - srcH, rawSrcY));

        displayCtx.imageSmoothingEnabled = false;
        displayCtx.clearRect(0, 0, displayCanvas.width, displayCanvas.height);
        displayCtx.drawImage(
          compBuffer,
          srcX,
          srcY,
          srcW,
          srcH,
          0,
          0,
          displayCanvas.width,
          displayCanvas.height
        );

        renderDynamicLyricsOverlay(
          displayCtx,
          displayCanvas.width,
          displayCanvas.height,
          activeScene,
          lyricLookup.current,
          lyricLookup.next,
          lyricLookup.progress,
          sceneLookup.localTime,
          audio
        );
      }

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.065 || !playing) {
        uiSyncAccum = 0;
        if (playing) {
          onTimeTickRef.current(t);
        }
        const bars = Array.from({ length: 12 }, (_, idx) => {
          const sample = audio.waveform[idx * 2] ?? 0;
          return Math.min(1, Math.max(0.12, Math.abs(sample) * 1.4 + audio.energy * 0.55));
        });
        setSpectrumBars(bars);

        const nextLabel = transLookup
          ? TRANSITION_LABELS[transLookup.keyframe.effect] ?? transLookup.keyframe.effect
          : null;
        if (nextLabel !== lastTransitionName) {
          lastTransitionName = nextLabel;
          setActiveTransitionLabel(nextLabel);
        }
      }
    };

    const tick = (now: number) => {
      rafId = null;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const playing = isPlayingRef.current;
      frameAccum += rawDt;

      if (playing) {
        if (frameAccum >= targetFrameDt || dirtyRef.current) {
          const dt = Math.min(0.05, Math.max(targetFrameDt, frameAccum));
          frameAccum = 0;
          dirtyRef.current = false;
          paintFrame(dt, true);
        }
        rafId = requestAnimationFrame(tick);
      } else if (dirtyRef.current) {
        dirtyRef.current = false;
        frameAccum = 0;
        paintFrame(0.016, false);
      }
    };

    const schedule = () => {
      if (rafId === null) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    renderTriggerRef.current = schedule;
    paintFrame(0.016, isPlayingRef.current);
    if (isPlayingRef.current) {
      schedule();
    }

    return () => {
      renderTriggerRef.current = null;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [audioEngine]);

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    setMuted(val === 0);
    audioEngine.setVolume(val);
  };

  const toggleMute = () => {
    if (muted) {
      const restored = volume > 0 ? volume : 0.8;
      setMuted(false);
      setVolume(restored);
      audioEngine.setVolume(restored);
    } else {
      setMuted(true);
      audioEngine.setVolume(0);
    }
  };

  const activeScene = getActiveSceneAtTime(project.scenes, currentTime)?.scene;

  return (
    <section
      aria-label="像素 MV 实时视窗"
      className="flex flex-col gap-3 min-w-0"
    >
      {/* 16:9 Procedural Pixel Canvas Frame */}
      <div className="relative w-full aspect-video bg-[#05070c] border border-slate-800 rounded-lg overflow-hidden shadow-2xl">
        <canvas
          ref={displayCanvasRef}
          data-testid="mv-canvas"
          data-scene-id={activeScene?.id ?? ''}
          data-scene-count={project.scenes.length}
          width={canvasWidth}
          height={canvasHeight}
          className="w-full h-full block pixelated"
        />

        {/* Subtle non-intrusive transition indicator when inside a keyframe */}
        {activeTransitionLabel && (
          <div className="absolute top-3 right-3 px-2.5 py-1 bg-slate-950/85 border border-amber-500/60 rounded text-xs font-mono-tabular text-amber-300 pointer-events-none">
            转场中 · {activeTransitionLabel}
          </div>
        )}

        {/* Export recording banner with percentage + dynamic time progress bar */}
        {isExporting && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center p-6 z-20">
            <div className="w-full max-w-md bg-[#121722] border border-slate-700 rounded-lg p-5 flex flex-col gap-4 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-100">
                    正在实时录制并封装像素 MV
                  </div>
                  {exportLabel && (
                    <div className="mt-0.5 text-xs text-slate-400 truncate">
                      {exportLabel} · 请保持当前页面可见
                    </div>
                  )}
                </div>
                <div className="text-lg font-mono-tabular font-bold text-amber-400 shrink-0">
                  {Math.round(exportProgress * 100)}%
                </div>
              </div>

              {/* Dynamic Time Progress Bar */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-slate-200">
                    已录制 {formatTimestamp(exportElapsedSec)} /{' '}
                    <span className="text-slate-400">
                      {formatTimestamp(exportTotalSec || project.duration)}
                    </span>
                  </span>
                  <span className="text-slate-400">
                    剩余{' '}
                    {formatTimestamp(
                      Math.max(0, (exportTotalSec || project.duration) - exportElapsedSec)
                    )}
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="视频导出时间进度"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(exportProgress * 100)}
                  className="relative w-full h-2.5 bg-[#0B0E14] border border-slate-800 rounded-full overflow-hidden"
                >
                  <div
                    className="h-full bg-gradient-to-r from-amber-600 via-amber-500 to-amber-300 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.round(exportProgress * 100))}%` }}
                  />
                </div>
              </div>

              {onCancelExport && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onCancelExport}
                    className="px-3 py-1.5 rounded-md border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
                  >
                    取消录制
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Single-Row Transport Bar */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#121722] border border-slate-800 rounded-lg">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? '暂停播放' : '开始播放'}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? '暂停' : '播放'}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            aria-label="从头播放"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重播</span>
          </button>

          <span className="text-xs font-mono-tabular text-slate-200 pl-1 whitespace-nowrap">
            {formatTimestamp(currentTime)} <span className="text-slate-500">/</span>{' '}
            <span className="text-slate-400">{formatTimestamp(project.duration)}</span>
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Live mini spectrum */}
          <div
            className="hidden sm:flex items-end gap-0.5 h-4 px-1"
            aria-hidden="true"
          >
            {spectrumBars.map((h, i) => (
              <span
                key={i}
                className="w-1 bg-amber-400/80 rounded-t-[1px] transition-all duration-75"
                style={{ height: `${Math.round(h * 16)}px` }}
              />
            ))}
          </div>

          {/* Volume */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? '取消静音' : '静音'}
              className="p-1 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              aria-label="音量"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="w-16 accent-amber-500 cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={onAddKeyframeAtCurrent}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>在此帧添加转场</span>
          </button>
        </div>
      </div>

      {/* Active Scene Narrative & Interaction Strip */}
      {activeScene && (
        <div className="flex flex-col gap-1 px-4 py-2.5 bg-[#121722]/70 border border-slate-800/80 rounded-lg text-xs">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-amber-300 shrink-0">
                {activeScene.chapterLabel}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-medium text-slate-100 shrink-0">
                {activeScene.title}
              </span>
              <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-slate-400 truncate hidden sm:inline">
                {activeScene.narrativeBeat}
              </span>
            </div>
            <span className="text-slate-400 shrink-0 whitespace-nowrap">
              {activeScene.emotion}
            </span>
          </div>
          {activeScene.interactionSummary && (
            <div className="text-[11px] text-amber-200/85 truncate">
              互动联动：{activeScene.interactionSummary}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
