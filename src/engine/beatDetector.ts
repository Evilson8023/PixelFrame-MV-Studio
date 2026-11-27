import { clamp } from './timelineMath';

function buildBpmBeatGrid(duration: number, bpm: number): number[] {
  const step = clamp((60 / Math.max(60, bpm)) * 4, 2.2, 4.5);
  const out: number[] = [];
  for (let t = step; t < duration - 1.2; t += step) {
    out.push(Number(t.toFixed(2)));
  }
  return out;
}

/**
 * Extracts salient beat/energy peak timestamps ("卡点") from normalized audio waveform peaks.
 * Falls back cleanly to adaptive lower threshold or BPM bar-grid when audio dynamics are smooth.
 */
export function detectBeatTimestamps(
  waveformPeaks: number[],
  duration: number,
  bpm = 96
): number[] {
  const safeDur = Math.max(8, Number(duration) || 44);
  if (!Array.isArray(waveformPeaks) || waveformPeaks.length < 8) {
    return buildBpmBeatGrid(safeDur, bpm);
  }

  const n = waveformPeaks.length;
  const mean = waveformPeaks.reduce((a, b) => a + b, 0) / n;
  const minGapSec = clamp(safeDur / 18, 1.8, 4.2);

  for (const prominence of [0.08, 0.03]) {
    const peaks: Array<{ time: number; score: number }> = [];
    for (let i = 2; i < n - 2; i++) {
      const cur = waveformPeaks[i];
      const localAvg =
        (waveformPeaks[i - 2] +
          waveformPeaks[i - 1] +
          waveformPeaks[i + 1] +
          waveformPeaks[i + 2]) /
        4;
      if (cur >= localAvg + prominence && cur >= mean * 0.9) {
        const time = Number((((i + 0.5) / n) * safeDur).toFixed(2));
        if (time >= 1.2 && time <= safeDur - 1.2) {
          peaks.push({ time, score: cur - localAvg + cur * 0.5 });
        }
      }
    }

    peaks.sort((a, b) => b.score - a.score);
    const maxBeats = clamp(Math.round(safeDur / 4.2), 14, 34);
    const selected: number[] = [];
    for (const p of peaks) {
      if (selected.every((t) => Math.abs(t - p.time) >= minGapSec)) {
        selected.push(p.time);
      }
      if (selected.length >= maxBeats) break;
    }

    if (selected.length >= 3) {
      selected.sort((a, b) => a - b);
      return selected;
    }
  }

  return buildBpmBeatGrid(safeDur, bpm);
}

/**
 * Recommends granular shot count for Stage 1 script & Stage 3 storyboard
 * based on individual lyric lines, beat drops, and song length (10-38 shots).
 */
export function computeGranularShotCount(
  duration: number,
  lyricLineCount: number,
  beatMarkerCount = 0
): { min: number; target: number; max: number } {
  const safeDur = Math.max(10, Number(duration) || 44);
  const lines = Math.max(2, Number(lyricLineCount) || 6);
  const byDuration = Math.round(safeDur / (safeDur <= 65 ? 3.5 : safeDur <= 150 ? 4.8 : 6.2));
  const byLyricsAndBeats = Math.round(lines * 1.15 + Math.min(8, beatMarkerCount * 0.35));
  const target = clamp(Math.max(byDuration, byLyricsAndBeats), 10, 36);

  return {
    min: Math.max(9, target - 3),
    target,
    max: Math.min(40, target + 4),
  };
}
