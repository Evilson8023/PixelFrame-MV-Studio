import React, { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import {
  estimateExportSizeMB,
  formatBitrateMbps,
  getExportProfile,
  type ExportQuality,
  type ExportResolution,
  type ExportSettings,
} from '../engine/exportConfig';
import { formatTimestamp } from '../engine/timelineMath';

interface ExportModalProps {
  isOpen: boolean;
  settings: ExportSettings;
  duration: number;
  projectTitle: string;
  onChangeSettings: (next: ExportSettings) => void;
  onClose: () => void;
  onConfirmExport: (settings: ExportSettings) => void;
}

const RESOLUTION_CHOICES: {
  value: ExportResolution;
  title: string;
  detail: string;
}[] = [
  {
    value: '720p',
    title: '720p HD (1280×720)',
    detail: '4× 整数倍像素缩放 · 录制速度更快',
  },
  {
    value: '1080p',
    title: '1080p Full HD (1920×1080)',
    detail: '6× 整数倍像素缩放 · 锐利大屏观感',
  },
];

const QUALITY_CHOICES: {
  value: ExportQuality;
  title: string;
  detail: string;
}[] = [
  {
    value: 'standard',
    title: '标准画质',
    detail: '轻量体积，适合快速分享',
  },
  {
    value: 'high',
    title: '高清推荐',
    detail: '兼顾粒子细节与流畅度',
  },
  {
    value: 'ultra',
    title: '母带高码率',
    detail: '极低压缩失真，保留清晰抖动纹理',
  },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  settings,
  duration,
  projectTitle,
  onChangeSettings,
  onClose,
  onConfirmExport,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const profile = getExportProfile(settings);
  const estMB = estimateExportSizeMB(
    duration,
    profile.videoBitsPerSecond,
    profile.audioBitsPerSecond
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#121722] border border-slate-700 rounded-lg shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2
              id="export-modal-title"
              className="text-sm font-semibold text-slate-100"
            >
              导出像素 MV 视频设置
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 truncate max-w-sm">
              {projectTitle} · 时长 {formatTimestamp(duration)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导出设置"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-5">
          {/* Resolution Selection */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-slate-300">
              输出分辨率
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {RESOLUTION_CHOICES.map((opt) => {
                const active = settings.resolution === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChangeSettings({ ...settings, resolution: opt.value })
                    }
                    className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/10 border-amber-500 text-slate-100'
                        : 'bg-[#0B0E14] border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.title}</div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {opt.detail}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quality Selection */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-slate-300">
              导出画质与码率档位
            </span>
            <div className="grid grid-cols-3 gap-2">
              {QUALITY_CHOICES.map((opt) => {
                const active = settings.quality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChangeSettings({ ...settings, quality: opt.value })
                    }
                    className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/10 border-amber-500 text-slate-100'
                        : 'bg-[#0B0E14] border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.title}</div>
                    <div className="mt-1 text-[11px] text-slate-400 leading-snug">
                      {opt.detail}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic MediaRecorder Bitrate Readout */}
          <div className="px-3.5 py-3 rounded-md bg-[#0B0E14] border border-slate-800 grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-400">视频码率</div>
              <div className="mt-0.5 font-mono-tabular font-semibold text-amber-300">
                {formatBitrateMbps(profile.videoBitsPerSecond)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">音频 / 帧率</div>
              <div className="mt-0.5 font-mono-tabular font-semibold text-slate-200">
                {Math.round(profile.audioBitsPerSecond / 1000)} kbps · {profile.fps} fps
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">预估文件体积</div>
              <div className="mt-0.5 font-mono-tabular font-semibold text-slate-200">
                约 {estMB} MB
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-800 flex items-center justify-end gap-2.5 bg-[#0B0E14]/50">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-md border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onConfirmExport(settings)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>开始录制并导出 ({profile.resolution})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
