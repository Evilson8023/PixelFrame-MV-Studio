export type ExportResolution = '720p' | '1080p';
export type ExportQuality = 'standard' | 'high' | 'ultra';

export interface ExportSettings {
  resolution: ExportResolution;
  quality: ExportQuality;
}

export interface ExportProfile {
  resolution: ExportResolution;
  quality: ExportQuality;
  width: number;
  height: number;
  pixelScale: number;
  fps: number;
  videoBitsPerSecond: number;
  audioBitsPerSecond: number;
  label: string;
}

const BITRATE_MATRIX: Record<
  ExportResolution,
  Record<ExportQuality, { video: number; audio: number; fps: number }>
> = {
  '720p': {
    standard: { video: 2_500_000, audio: 128_000, fps: 30 },
    high: { video: 5_000_000, audio: 192_000, fps: 30 },
    ultra: { video: 8_000_000, audio: 256_000, fps: 30 },
  },
  '1080p': {
    standard: { video: 5_000_000, audio: 128_000, fps: 30 },
    high: { video: 8_500_000, audio: 192_000, fps: 30 },
    ultra: { video: 14_000_000, audio: 256_000, fps: 30 },
  },
};

export function getExportProfile(settings: ExportSettings): ExportProfile {
  const is1080 = settings.resolution === '1080p';
  const width = is1080 ? 1920 : 1280;
  const height = is1080 ? 1080 : 720;
  const pixelScale = is1080 ? 6 : 4;
  const spec = BITRATE_MATRIX[settings.resolution][settings.quality];

  const qualityNames: Record<ExportQuality, string> = {
    standard: '标准画质',
    high: '高清推荐',
    ultra: '母带高码率',
  };

  return {
    resolution: settings.resolution,
    quality: settings.quality,
    width,
    height,
    pixelScale,
    fps: spec.fps,
    videoBitsPerSecond: spec.video,
    audioBitsPerSecond: spec.audio,
    label: `${settings.resolution} · ${qualityNames[settings.quality]}`,
  };
}

export function estimateExportSizeMB(
  durationSeconds: number,
  videoBitsPerSecond: number,
  audioBitsPerSecond: number
): number {
  const safeDuration = Math.max(0, Number.isFinite(durationSeconds) ? durationSeconds : 0);
  const totalBits = safeDuration * (videoBitsPerSecond + audioBitsPerSecond);
  return Number((totalBits / 8 / (1024 * 1024)).toFixed(1));
}

export function formatBitrateMbps(bps: number): string {
  return `${(bps / 1_000_000).toFixed(1)} Mbps`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface ExportTimeStats {
  progress: number;
  elapsedSeconds: number;
  totalSeconds: number;
  remainingSeconds: number;
}

export function computeExportTimeStats(
  elapsedMs: number,
  totalMs: number
): ExportTimeStats {
  const safeTotalMs = Math.max(100, Number.isFinite(totalMs) ? totalMs : 100);
  const safeElapsedMs = Math.max(
    0,
    Math.min(safeTotalMs, Number.isFinite(elapsedMs) ? elapsedMs : 0)
  );
  const progress = safeElapsedMs / safeTotalMs;
  const totalSeconds = safeTotalMs / 1000;
  const elapsedSeconds = safeElapsedMs / 1000;
  const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);
  return {
    progress,
    elapsedSeconds,
    totalSeconds,
    remainingSeconds,
  };
}

export interface ExportHistoryItem {
  id: string;
  title: string;
  fileName: string;
  resolution: ExportResolution;
  quality: ExportQuality;
  videoBitsPerSecond: number;
  duration: number;
  fileSizeBytes: number;
  createdAtLabel: string;
  status: 'completed' | 'failed' | 'cancelled';
  errorMessage?: string;
  blobUrl?: string;
  settings: ExportSettings;
}

export function appendExportHistory(
  history: ExportHistoryItem[],
  item: ExportHistoryItem,
  maxItems = 8
): { next: ExportHistoryItem[]; evicted: ExportHistoryItem[] } {
  const combined = [item, ...history];
  const next = combined.slice(0, maxItems);
  const evicted = combined.slice(maxItems);
  return { next, evicted };
}
