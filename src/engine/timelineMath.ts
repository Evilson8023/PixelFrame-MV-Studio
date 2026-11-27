import type {
  MVProject,
  StoryboardScene,
  SyncedLyric,
  TransitionKeyframe,
} from '../types/mv';

export const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function formatTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b];
  }
  return [0, 0, 0];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) =>
    Math.round(clamp(v, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function lerpColor(hexA: string, hexB: string, t: number): string {
  const k = clamp(t, 0, 1);
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

/**
 * Deterministic Bayer 4x4 ordered dithering value in [0, 1).
 */
export function bayerThreshold(x: number, y: number): number {
  const ix = ((Math.floor(x) % 4) + 4) % 4;
  const iy = ((Math.floor(y) % 4) + 4) % 4;
  return (BAYER_4X4[iy][ix] + 0.5) / 16;
}

/**
 * Parses either LRC-formatted lyrics (`[00:12.34] Line`) or plain text lines
 * into non-overlapping SyncedLyric items spanning [0, duration].
 */
export function parseLyricsToTimeline(
  rawText: string,
  duration: number
): SyncedLyric[] {
  const totalDur = Math.max(8, duration);
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const lrcRegex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
  const timedEntries: { time: number; text: string }[] = [];

  for (const line of lines) {
    // Ignore metadata tags like [ar:...] or [ti:...]
    if (/^\[(ar|ti|al|by|offset):.*\]$/i.test(line)) {
      continue;
    }
    const match = line.match(lrcRegex);
    if (match) {
      const min = parseInt(match[1], 10);
      const sec = parseInt(match[2], 10);
      const fracStr = match[3] || '0';
      const frac =
        fracStr.length === 3
          ? parseInt(fracStr, 10) / 1000
          : fracStr.length === 2
            ? parseInt(fracStr, 10) / 100
            : parseInt(fracStr, 10) / 10;
      const text = match[4].trim();
      if (text.length > 0) {
        timedEntries.push({
          time: clamp(min * 60 + sec + frac, 0, Math.max(0, totalDur - 0.5)),
          text,
        });
      }
    }
  }

  if (timedEntries.length > 0) {
    timedEntries.sort((a, b) => a.time - b.time);
    return timedEntries.map((entry, idx) => {
      const nextTime =
        idx < timedEntries.length - 1
          ? timedEntries[idx + 1].time
          : totalDur;
      const endTime = Math.max(entry.time + 0.8, Math.min(totalDur, nextTime - 0.08));
      return {
        id: `lyric-${idx + 1}`,
        startTime: Number(entry.time.toFixed(2)),
        endTime: Number(endTime.toFixed(2)),
        text: entry.text,
        emotionWeight: idx === timedEntries.length - 1 ? 0.85 : 0.65,
      };
    });
  }

  // Plain text distribution with breathing room at start & end
  const plainLines = lines.filter((l) => !/^\[.*\]$/.test(l));
  if (plainLines.length === 0) return [];

  const introPad = Math.min(1.5, totalDur * 0.05);
  const outroPad = Math.min(1.5, totalDur * 0.05);
  const usable = Math.max(4, totalDur - introPad - outroPad);
  const slot = usable / plainLines.length;

  return plainLines.map((text, idx) => {
    const startTime = introPad + idx * slot;
    const endTime = Math.max(startTime + 0.8, introPad + (idx + 1) * slot - 0.12);
    return {
      id: `lyric-${idx + 1}`,
      startTime: Number(startTime.toFixed(2)),
      endTime: Number(Math.min(totalDur, endTime).toFixed(2)),
      text,
      emotionWeight: 0.6 + 0.3 * Math.sin((idx / Math.max(1, plainLines.length - 1)) * Math.PI),
    };
  });
}

export interface SceneLookupResult {
  scene: StoryboardScene;
  index: number;
  localTime: number;
  progress: number;
}

export function getActiveSceneAtTime(
  scenes: StoryboardScene[],
  time: number
): SceneLookupResult | null {
  if (scenes.length === 0) return null;
  const sorted = [...scenes].sort((a, b) => a.startTime - b.startTime);
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    if (time >= s.startTime && time <= s.endTime) {
      const span = Math.max(0.01, s.endTime - s.startTime);
      return {
        scene: s,
        index: i,
        localTime: time - s.startTime,
        progress: clamp((time - s.startTime) / span, 0, 1),
      };
    }
  }
  if (time < sorted[0].startTime) {
    return { scene: sorted[0], index: 0, localTime: 0, progress: 0 };
  }
  const last = sorted[sorted.length - 1];
  return {
    scene: last,
    index: sorted.length - 1,
    localTime: Math.max(0, time - last.startTime),
    progress: 1,
  };
}

export interface ActiveTransitionResult {
  keyframe: TransitionKeyframe;
  progress: number; // 0..1 across duration
  fromScene: StoryboardScene;
  toScene: StoryboardScene;
}

/**
 * Evaluates whether a custom transition keyframe is active at `time`.
 * Transition window runs [keyframe.time - duration/2, keyframe.time + duration/2]
 * clamped to [0, projectDuration], smoothly blending outgoing & incoming scenes.
 */
export function getActiveTransitionAtTime(
  project: MVProject,
  time: number
): ActiveTransitionResult | null {
  if (project.keyframes.length === 0 || project.scenes.length === 0) {
    return null;
  }

  const sortedScenes = [...project.scenes].sort((a, b) => a.startTime - b.startTime);

  for (const kf of project.keyframes) {
    const half = Math.max(0.15, kf.duration / 2);
    const start = Math.max(0, kf.time - half);
    const end = Math.min(project.duration, kf.time + half);
    if (time >= start && time <= end && end > start) {
      const progress = clamp((time - start) / (end - start), 0, 1);
      const beforeScene =
        getActiveSceneAtTime(sortedScenes, Math.max(0, start - 0.05))?.scene ??
        sortedScenes[0];
      const afterScene =
        getActiveSceneAtTime(sortedScenes, Math.min(project.duration, end + 0.05))
          ?.scene ?? sortedScenes[sortedScenes.length - 1];

      return {
        keyframe: kf,
        progress,
        fromScene: beforeScene,
        toScene: afterScene,
      };
    }
  }

  return null;
}

export interface ActiveLyricResult {
  current: SyncedLyric | null;
  next: SyncedLyric | null;
  progress: number;
}

export function getActiveLyricAtTime(
  lyrics: SyncedLyric[],
  time: number
): ActiveLyricResult {
  if (lyrics.length === 0) {
    return { current: null, next: null, progress: 0 };
  }
  const sorted = [...lyrics].sort((a, b) => a.startTime - b.startTime);
  for (let i = 0; i < sorted.length; i++) {
    const l = sorted[i];
    if (time >= l.startTime && time <= l.endTime) {
      const span = Math.max(0.1, l.endTime - l.startTime);
      return {
        current: l,
        next: i + 1 < sorted.length ? sorted[i + 1] : null,
        progress: clamp((time - l.startTime) / span, 0, 1),
      };
    }
  }
  const upcoming = sorted.find((l) => l.startTime > time) ?? null;
  return { current: null, next: upcoming, progress: 0 };
}

/**
 * Re-balances scene endTimes cleanly when scenes are ordered or edited so there are no gaps or overlaps.
 */
export function normalizeSceneBounds(
  scenes: StoryboardScene[],
  totalDuration: number
): StoryboardScene[] {
  if (scenes.length === 0) return [];
  const safeTotal = Math.max(4, Number(totalDuration) || 44);
  const sorted = [...scenes].sort((a, b) => a.startTime - b.startTime);
  const minSpan = Math.min(2, safeTotal / Math.max(1, sorted.length * 1.5));
  let cursor = 0;

  return sorted.map((scene, idx) => {
    const startTime = idx === 0 ? 0 : cursor;
    const remainingMin = (sorted.length - 1 - idx) * minSpan;
    const maxEnd = Math.max(startTime + minSpan, safeTotal - remainingMin);
    const rawEnd = Number.isFinite(scene.endTime) ? scene.endTime : startTime + minSpan;
    const endTime =
      idx === sorted.length - 1
        ? safeTotal
        : clamp(rawEnd, startTime + minSpan, maxEnd);
    cursor = endTime;
    return {
      ...scene,
      startTime: Number(startTime.toFixed(2)),
      endTime: Number(endTime.toFixed(2)),
    };
  });
}

/**
 * Prevents the "108-second frozen final scene" failure mode:
 * If a scene spans > 14s (or > 18% of a >= 30s song) AND covers multiple lyric lines,
 * automatically subdivides that span across the lyric boundaries into kinetic shots.
 */
export function rebalanceStretchedScenes(
  scenes: StoryboardScene[],
  lyrics: SyncedLyric[],
  totalDuration: number
): StoryboardScene[] {
  if (scenes.length === 0) return [];
  const normalized = normalizeSceneBounds(scenes, totalDuration);
  if (totalDuration < 24 || lyrics.length < 2) return normalized;

  const maxLyricSceneSpan = Math.max(12, totalDuration * 0.16);
  const maxInstrumentalSpan = Math.max(24, totalDuration * 0.4);
  const expanded: StoryboardScene[] = [];

  for (const scene of normalized) {
    const span = scene.endTime - scene.startTime;
    const innerLyrics = lyrics.filter(
      (l) => l.endTime > scene.startTime + 0.5 && l.startTime < scene.endTime - 0.5
    );

    if (innerLyrics.length < 2) {
      if (span <= maxInstrumentalSpan) {
        expanded.push(scene);
        continue;
      }
      // Split extremely long instrumental span into balanced ~7s visual beats
      const chunks = Math.max(2, Math.min(5, Math.round(span / 7.5)));
      const step = span / chunks;
      for (let c = 0; c < chunks; c++) {
        const subStart = scene.startTime + c * step;
        const subEnd = c === chunks - 1 ? scene.endTime : scene.startTime + (c + 1) * step;
        expanded.push({
          ...scene,
          id: c === 0 ? scene.id : `${scene.id}-sub-${c + 1}`,
          chapterLabel:
            c === 0
              ? scene.chapterLabel
              : `${scene.chapterLabel}.${c + 1}`,
          title: c === 0 ? scene.title : `${scene.title} · 延续镜头 ${c + 1}`,
          startTime: Number(subStart.toFixed(2)),
          endTime: Number(subEnd.toFixed(2)),
          cameraFraming: c % 2 === 1 ? 'closeup' : 'medium',
          cameraDrift: c % 2 === 0 ? Math.abs(scene.cameraDrift || 0.35) : -Math.abs(scene.cameraDrift || 0.35),
        });
      }
      continue;
    }

    if (span <= maxLyricSceneSpan) {
      expanded.push(scene);
      continue;
    }

    // Group inner lyrics into ~4.5-7s dramatic shots
    const groups: SyncedLyric[][] = [];
    let currentGroup: SyncedLyric[] = [];
    for (const l of innerLyrics) {
      currentGroup.push(l);
      const groupStart = currentGroup[0].startTime;
      if (l.endTime - groupStart >= 4.2 || currentGroup.length >= 2) {
        groups.push(currentGroup);
        currentGroup = [];
      }
    }
    if (currentGroup.length > 0) {
      if (groups.length > 0 && currentGroup[0].endTime - currentGroup[0].startTime < 2.5) {
        groups[groups.length - 1].push(...currentGroup);
      } else {
        groups.push(currentGroup);
      }
    }

    if (groups.length <= 1) {
      expanded.push(scene);
      continue;
    }

    groups.forEach((grp, gIdx) => {
      const subStart = gIdx === 0 ? scene.startTime : Math.max(scene.startTime, grp[0].startTime);
      const subEnd =
        gIdx === groups.length - 1
          ? scene.endTime
          : Math.min(scene.endTime, groups[gIdx + 1][0].startTime);
      const snippet = grp.map((g) => g.text).join(' ').trim();
      const shortSnippet = snippet.length > 14 ? `${snippet.slice(0, 14)}…` : snippet;
      expanded.push({
        ...scene,
        id: gIdx === 0 ? scene.id : `${scene.id}-part-${gIdx + 1}`,
        chapterLabel:
          gIdx === 0 ? scene.chapterLabel : `${String(expanded.length + 1).padStart(2, '0')}`,
        title: shortSnippet || `${scene.title} (${gIdx + 1})`,
        narrativeBeat: snippet ? `歌词剧情演绎：${snippet}` : scene.narrativeBeat,
        startTime: Number(subStart.toFixed(2)),
        endTime: Number(Math.max(subStart + 1.5, subEnd).toFixed(2)),
        cameraFraming: gIdx % 3 === 2 ? 'closeup' : gIdx % 2 === 0 ? 'wide' : 'medium',
      });
    });
  }

  return normalizeSceneBounds(expanded, totalDuration);
}
