import React, { useRef } from 'react';
import type { MVProject, TransitionKeyframe } from '../types/mv';
import { clamp, formatTimestamp } from '../engine/timelineMath';

interface TimelineDockProps {
  project: MVProject;
  waveformPeaks: number[];
  currentTime: number;
  selectedSceneId: string;
  selectedKeyframeId: string | null;
  onSeek: (time: number) => void;
  onSelectScene: (sceneId: string, startTime: number) => void;
  onSelectKeyframe: (kf: TransitionKeyframe) => void;
}

export const TimelineDock: React.FC<TimelineDockProps> = ({
  project,
  waveformPeaks,
  currentTime,
  selectedSceneId,
  selectedKeyframeId,
  onSeek,
  onSelectScene,
  onSelectKeyframe,
}) => {
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const computeTimeFromPointer = (clientX: number): number => {
    const el = trackAreaRef.current;
    if (!el) return currentTime;
    const rect = el.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    return Number((ratio * project.duration).toFixed(2));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only scrub if clicking directly on the ruler/waveform background
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    onSeek(computeTimeFromPointer(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    onSeek(computeTimeFromPointer(e.clientX));
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const playheadPct = clamp(
    (currentTime / Math.max(0.1, project.duration)) * 100,
    0,
    100
  );

  // Compute 6 evenly spaced time ticks
  const tickCount = 6;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => {
    const t = (project.duration * i) / tickCount;
    return { t, pct: (i / tickCount) * 100 };
  });

  return (
    <section
      aria-label="多轨叙事时间轴"
      className="bg-[#121722] border border-slate-800 rounded-lg p-3 flex flex-col gap-2 select-none"
    >
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-200">多轨时间轴</span>
          <span className="hidden sm:inline">
            点击波形或拖动手柄可精准定位帧 · 点击菱形标记可预览并编辑转场
          </span>
        </div>
        <span className="font-mono-tabular text-slate-300">
          {formatTimestamp(currentTime)} / {formatTimestamp(project.duration)}
        </span>
      </div>

      <div className="flex gap-3">
        {/* Track Labels Column */}
        <div className="hidden md:flex flex-col justify-between w-20 shrink-0 pt-5 pb-1 text-[11px] text-slate-400 font-medium">
          <div className="h-7 flex items-center">音频波形</div>
          <div className="h-8 flex items-center">故事分镜</div>
          <div className="h-6 flex items-center">动态歌词</div>
          <div className="h-6 flex items-center">转场关键帧</div>
        </div>

        {/* Interactive Timeline Tracks */}
        <div
          ref={trackAreaRef}
          className="relative flex-1 min-w-0 flex flex-col gap-1.5"
        >
          {/* Time Ruler + Scrubbable Hit Surface */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="播放时间轴定位"
            aria-valuemin={0}
            aria-valuemax={Math.round(project.duration)}
            aria-valuenow={Math.round(currentTime)}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') onSeek(Math.min(project.duration, currentTime + 1));
              if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 1));
            }}
            className="relative h-5 border-b border-slate-800 cursor-ew-resize"
          >
            {ticks.map((tk, idx) => (
              <span
                key={idx}
                className="absolute top-0 text-[10px] font-mono-tabular text-slate-500 -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
                style={{ left: `${tk.pct}%` }}
              >
                {formatTimestamp(tk.t)}
              </span>
            ))}
          </div>

          {/* Track 0: Waveform Bars (also scrubbable) */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="h-7 bg-[#0B0E14] rounded border border-slate-800/80 px-1 flex items-center gap-[2px] cursor-ew-resize overflow-hidden"
          >
            {waveformPeaks.map((pk, idx) => {
              const barPct = (idx / Math.max(1, waveformPeaks.length)) * 100;
              const passed = barPct <= playheadPct;
              return (
                <div
                  key={idx}
                  className={`flex-1 rounded-sm transition-colors ${
                    passed ? 'bg-amber-400/80' : 'bg-slate-700/75'
                  }`}
                  style={{ height: `${Math.max(14, Math.round(pk * 100))}%` }}
                />
              );
            })}
          </div>

          {/* Track 1: Storyboard Scenes */}
          <div className="relative h-8 bg-[#0B0E14] rounded border border-slate-800/80 overflow-hidden">
            {project.scenes.map((scene) => {
              const leftPct = (scene.startTime / project.duration) * 100;
              const widthPct =
                ((scene.endTime - scene.startTime) / project.duration) * 100;
              const isSelected = scene.id === selectedSceneId;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onSelectScene(scene.id, scene.startTime + 0.1)}
                  title={`${scene.title} (${formatTimestamp(scene.startTime)} - ${formatTimestamp(scene.endTime)})`}
                  style={{
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                    background: `linear-gradient(90deg, ${scene.palette.skyBottom}cc, ${scene.palette.farLayer}cc)`,
                  }}
                  className={`absolute top-0 bottom-0 px-2 text-left text-[11px] font-medium text-slate-100 border-r border-slate-950/80 truncate transition-opacity cursor-pointer ${
                    isSelected
                      ? 'ring-1 ring-inset ring-amber-400 opacity-100'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  {scene.chapterLabel} · {scene.title}
                </button>
              );
            })}
          </div>

          {/* Track 2: Synced Lyrics */}
          <div className="relative h-6 bg-[#0B0E14] rounded border border-slate-800/80 overflow-hidden">
            {project.lyrics.map((lyr) => {
              const leftPct = (lyr.startTime / project.duration) * 100;
              const widthPct = Math.max(
                2,
                ((lyr.endTime - lyr.startTime) / project.duration) * 100
              );
              const isCurrent =
                currentTime >= lyr.startTime && currentTime <= lyr.endTime;
              return (
                <button
                  key={lyr.id}
                  type="button"
                  onClick={() => onSeek(lyr.startTime + 0.05)}
                  title={lyr.text}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-0.5 bottom-0.5 px-1.5 rounded-sm text-[10px] truncate text-left border transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-200'
                      : 'bg-slate-800/70 border-slate-700/70 text-slate-300 hover:bg-slate-700/80'
                  }`}
                >
                  {lyr.text}
                </button>
              );
            })}
          </div>

          {/* Track 3: Custom Transition Keyframes */}
          <div className="relative h-6 bg-[#0B0E14] rounded border border-slate-800/80">
            {project.keyframes.map((kf) => {
              const leftPct = clamp((kf.time / project.duration) * 100, 1, 99);
              const durWidthPct = (kf.duration / project.duration) * 100;
              const isSelected = kf.id === selectedKeyframeId;
              return (
                <React.Fragment key={kf.id}>
                  {/* Transition window span */}
                  <div
                    className="absolute top-1.5 bottom-1.5 rounded-sm pointer-events-none opacity-35"
                    style={{
                      left: `${Math.max(0, leftPct - durWidthPct / 2)}%`,
                      width: `${durWidthPct}%`,
                      backgroundColor: kf.tintColor,
                    }}
                  />
                  {/* Keyframe diamond button */}
                  <button
                    type="button"
                    aria-label={`转场关键帧 ${kf.label}`}
                    title={`${kf.label} (${formatTimestamp(kf.time)})`}
                    onClick={() => onSelectKeyframe(kf)}
                    style={{ left: `${leftPct}%` }}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rotate-45 border transition-transform cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 border-white scale-125 z-10'
                        : 'bg-slate-900 border-amber-400 hover:scale-110'
                    }`}
                  />
                </React.Fragment>
              );
            })}
          </div>

          {/* Vertical Playhead Needle */}
          <div
            aria-hidden="true"
            className="absolute top-0 bottom-0 w-[2px] bg-amber-400 pointer-events-none z-20"
            style={{ left: `${playheadPct}%` }}
          >
            <div className="w-2.5 h-2.5 -ml-[4px] bg-amber-400 rotate-45 -mt-0.5" />
          </div>
        </div>
      </div>
    </section>
  );
};
