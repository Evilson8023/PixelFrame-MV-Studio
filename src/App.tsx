import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, History, Loader2, Lock, RotateCcw } from 'lucide-react';
import { AssetStageView } from './components/AssetStageView';
import { ExportHistoryModal } from './components/ExportHistoryModal';
import { ExportModal } from './components/ExportModal';
import { LeftStoryPanel } from './components/LeftStoryPanel';
import { MVViewport } from './components/MVViewport';
import {
  RightInspectorPanel,
  type InspectorTab,
} from './components/RightInspectorPanel';
import { ScriptStageView } from './components/ScriptStageView';
import { TimelineDock } from './components/TimelineDock';
import { MVAudioEngine, generateSyntheticPeaks } from './engine/audioEngine';
import { detectBeatTimestamps } from './engine/beatDetector';
import {
  DEMO_ASSET_PACK,
  DEMO_PROJECT,
  DEMO_RAW_LYRICS,
  DEMO_SCRIPT,
} from './engine/demoProject';
import {
  appendExportHistory,
  computeExportTimeStats,
  formatBitrateMbps,
  getExportProfile,
  type ExportHistoryItem,
  type ExportSettings,
} from './engine/exportConfig';
import { parseGeminiError } from './engine/geminiError';
import { normalizeCustomPixelSprite } from './engine/pixelSpriteRenderer';
import { getOverlappingLyricsText, mergeSceneProps } from './engine/propMatcher';
import { sanitizeMVProject, sanitizePixelAssetPack } from './engine/storyboardSanitizer';
import {
  formatTimestamp,
  getActiveSceneAtTime,
  parseLyricsToTimeline,
} from './engine/timelineMath';
import type {
  MVProject,
  MVScript,
  ParticleLightingConfig,
  PixelAssetPack,
  StoryboardScene,
  TransitionEffect,
  TransitionKeyframe,
  WorkflowStage,
} from './types/mv';

const TRANSITION_LABEL_MAP: Record<TransitionEffect, string> = {
  dither_dissolve: '像素抖动溶隐',
  pixel_wipe: '像素幕帘擦除',
  iris_circle: '复古虹膜圆缩',
  glitch_tear: '扫描线撕裂',
  flash_bloom: '辉光闪白',
  crt_collapse: 'CRT 开合',
};

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export default function App() {
  const audioEngineRef = useRef<MVAudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new MVAudioEngine();
  }
  const audioEngine = audioEngineRef.current;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [workflowStage, setWorkflowStage] = useState<WorkflowStage>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'storyboard' : 'script';
  });

  const [script, setScript] = useState<MVScript>(DEMO_SCRIPT);
  const [assetPack, setAssetPack] = useState<PixelAssetPack>(DEMO_ASSET_PACK);
  const [project, setProject] = useState<MVProject>(DEMO_PROJECT);
  const [isStoryboardConfirmed, setIsStoryboardConfirmed] = useState(false);

  const [songTitle, setSongTitle] = useState(DEMO_PROJECT.title);
  const [songArtist, setSongArtist] = useState(DEMO_PROJECT.artist);
  const [rawLyrics, setRawLyrics] = useState(DEMO_RAW_LYRICS);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [uploadedAudioPayload, setUploadedAudioPayload] = useState<{
    base64: string;
    mimeType: string;
  } | null>(null);

  const [waveformPeaks, setWaveformPeaks] = useState<number[]>(() =>
    generateSyntheticPeaks(160, DEMO_PROJECT.duration)
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [seekTrigger, setSeekTrigger] = useState(0);

  const [selectedSceneId, setSelectedSceneId] = useState(
    DEMO_PROJECT.scenes[0].id
  );
  const [selectedKeyframeId, setSelectedKeyframeId] = useState<string | null>(
    DEMO_PROJECT.keyframes[0]?.id ?? null
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('scene');

  const [newKeyframeEffect, setNewKeyframeEffect] =
    useState<TransitionEffect>('glitch_tear');
  const [newKeyframeDuration, setNewKeyframeDuration] = useState(1.0);
  const [newKeyframeTint, setNewKeyframeTint] = useState('#fbbf24');

  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isGeneratingAssets, setIsGeneratingAssets] = useState(false);
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [isRevisingStoryboard, setIsRevisingStoryboard] = useState(false);
  const [regeneratingSpriteId, setRegeneratingSpriteId] = useState<string | null>(null);

  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [stageError, setStageError] = useState<string | null>(null);
  const [reviseError, setReviseError] = useState<string | null>(null);

  const [showExportModal, setShowExportModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    resolution: '1080p',
    quality: 'high',
  });
  const [exportCanvasSize, setExportCanvasSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportElapsedSec, setExportElapsedSec] = useState(0);
  const [exportTotalSec, setExportTotalSec] = useState(0);
  const [activeExportLabel, setActiveExportLabel] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportHistory, setExportHistory] = useState<ExportHistoryItem[]>([]);
  const exportCancelRef = useRef<(() => void) | null>(null);

  const beatMarkers = useMemo(
    () => detectBeatTimestamps(waveformPeaks, project.duration, project.bpm),
    [waveformPeaks, project.duration, project.bpm]
  );

  // Sync body state & stage attributes
  useEffect(() => {
    document.body.dataset.state = isPlaying ? 'playing' : 'paused';
    document.body.dataset.stage = workflowStage;
  }, [isPlaying, workflowStage]);

  // Support ?autostart=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setWorkflowStage('storyboard');
      setIsStoryboardConfirmed(true);
      audioEngine.play(0).then(() => setIsPlaying(true));
    }
  }, [audioEngine]);

  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      await audioEngine.play(currentTime);
      setIsPlaying(true);
    }
  }, [audioEngine, currentTime, isPlaying]);

  const handleSeek = useCallback(
    (time: number) => {
      const clamped = Math.max(0, Math.min(project.duration, time));
      audioEngine.seek(clamped);
      setCurrentTime(clamped);
      setSeekTrigger((n) => n + 1);
      const hit = getActiveSceneAtTime(project.scenes, clamped);
      if (hit) {
        setSelectedSceneId(hit.scene.id);
      }
    },
    [audioEngine, project.duration, project.scenes]
  );

  const handleRestart = useCallback(async () => {
    audioEngine.seek(0);
    setCurrentTime(0);
    setSeekTrigger((n) => n + 1);
    setSelectedSceneId(project.scenes[0]?.id ?? '');
    if (!isPlaying) {
      await audioEngine.play(0);
      setIsPlaying(true);
    }
  }, [audioEngine, isPlaying, project.scenes]);

  // Spacebar play/pause shortcut outside form inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (workflowStage !== 'storyboard') return;
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      handleTogglePlay();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, workflowStage]);

  const handleUploadAudio = async (file: File) => {
    setAnalyzeError(null);
    setStageError(null);
    setExportNotice(null);
    try {
      const { duration, peaks } = await audioEngine.loadAudioFile(file);
      setIsPlaying(false);
      setCurrentTime(0);
      setSeekTrigger((n) => n + 1);
      setAudioFileName(file.name);
      setWaveformPeaks(peaks);
      setIsStoryboardConfirmed(false);

      const cleanTitle = file.name.replace(/\.[^.]+$/, '');
      setSongTitle(cleanTitle);

      if (file.size <= 10 * 1024 * 1024) {
        const buf = await file.arrayBuffer();
        setUploadedAudioPayload({
          base64: arrayBufferToBase64(buf),
          mimeType: file.type || 'audio/mpeg',
        });
      } else {
        setUploadedAudioPayload(null);
      }

      setScript((prev) => {
        const ratio = duration / Math.max(1, prev.duration);
        return {
          ...prev,
          title: cleanTitle,
          duration,
          beats: prev.beats.map((b) => ({
            ...b,
            startTime: Number((b.startTime * ratio).toFixed(2)),
            endTime: Number((b.endTime * ratio).toFixed(2)),
          })),
        };
      });

      setProject((prev) => {
        const ratio = duration / Math.max(1, prev.duration);
        const scaledScenes = prev.scenes.map((s) => ({
          ...s,
          startTime: Number((s.startTime * ratio).toFixed(2)),
          endTime: Number((s.endTime * ratio).toFixed(2)),
        }));
        const scaledKeyframes = prev.keyframes.map((k) => ({
          ...k,
          time: Number((k.time * ratio).toFixed(2)),
        }));
        const syncedLyrics = parseLyricsToTimeline(rawLyrics, duration);
        return sanitizeMVProject(
          {
            ...prev,
            title: cleanTitle,
            duration,
            scenes: scaledScenes,
            keyframes: scaledKeyframes,
            lyrics: syncedLyrics.length > 0 ? syncedLyrics : prev.lyrics,
          },
          duration
        );
      });
    } catch (err: unknown) {
      setAnalyzeError(
        err instanceof Error ? err.message : '音频文件读取失败，请更换格式重试。'
      );
    }
  };

  const handleRestoreDemo = () => {
    setAnalyzeError(null);
    setStageError(null);
    setReviseError(null);
    setExportNotice(null);
    setIsPlaying(false);
    const peaks = audioEngine.useDemoTrack(DEMO_PROJECT.duration, DEMO_PROJECT.bpm);
    setWaveformPeaks(peaks);
    setAudioFileName(null);
    setUploadedAudioPayload(null);
    setScript(DEMO_SCRIPT);
    setAssetPack(DEMO_ASSET_PACK);
    setProject(DEMO_PROJECT);
    setIsStoryboardConfirmed(false);
    setSongTitle(DEMO_PROJECT.title);
    setSongArtist(DEMO_PROJECT.artist);
    setRawLyrics(DEMO_RAW_LYRICS);
    setSelectedSceneId(DEMO_PROJECT.scenes[0].id);
    setSelectedKeyframeId(DEMO_PROJECT.keyframes[0]?.id ?? null);
    setCurrentTime(0);
    setSeekTrigger((n) => n + 1);
  };

  const handleSyncLyricsOnly = () => {
    const parsed = parseLyricsToTimeline(rawLyrics, project.duration);
    if (parsed.length === 0) {
      setAnalyzeError('请先输入至少一行有效歌词文本。');
      return;
    }
    setAnalyzeError(null);
    setProject((prev) => ({
      ...prev,
      title: songTitle || prev.title,
      artist: songArtist || prev.artist,
      lyrics: parsed,
      scenes: prev.scenes.map((scene) => {
        const overlapText = getOverlappingLyricsText(
          parsed,
          scene.startTime,
          scene.endTime
        );
        return {
          ...scene,
          props: mergeSceneProps(scene.props, overlapText, 4),
        };
      }),
    }));
  };

  // STEP 1: Audio + Lyrics -> Editable Granular MVScript
  const handleGenerateScriptWithAI = async (refinementNote?: string) => {
    if (!rawLyrics.trim()) {
      setAnalyzeError('请先输入歌词内容（支持 LRC 时间轴或纯文本分段）后再生成分镜脚本。');
      return;
    }
    setAnalyzeError(null);
    setStageError(null);
    setIsGeneratingScript(true);
    try {
      const response = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: songTitle,
          artist: songArtist,
          lyrics: rawLyrics,
          duration: project.duration,
          bpm: project.bpm,
          beatMarkers,
          audioBase64: uploadedAudioPayload?.base64,
          audioMimeType: uploadedAudioPayload?.mimeType,
          refinementNote,
          currentScript: refinementNote ? script : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || '分镜脚本生成失败');
      }
      setScript({
        ...data,
        duration: project.duration,
        beats: Array.isArray(data.beats)
          ? data.beats.map((b: MVScript['beats'][number], i: number) => ({
              ...b,
              id: b.id || `beat-${i + 1}`,
              index: i + 1,
              propsNeeded: Array.isArray(b.propsNeeded) ? b.propsNeeded : [],
            }))
          : DEMO_SCRIPT.beats,
      });
      setIsStoryboardConfirmed(false);
      setWorkflowStage('script');
    } catch (err: unknown) {
      const parsedErr = parseGeminiError(err);
      setAnalyzeError(parsedErr.userMessage);
      setStageError(parsedErr.userMessage);
    } finally {
      setIsGeneratingScript(false);
    }
  };

  // STEP 2: Confirmed MVScript -> Bespoke PixelAssetPack
  const handleConfirmScriptAndGenerateAssets = async () => {
    setStageError(null);
    setIsGeneratingAssets(true);
    try {
      const response = await fetch('/api/generate-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || '像素资产生成失败');
      }
      const cleanAssets = sanitizePixelAssetPack(data);
      setAssetPack(cleanAssets);
      setIsStoryboardConfirmed(false);
      setWorkflowStage('assets');
    } catch (err: unknown) {
      const parsedErr = parseGeminiError(err);
      setStageError(parsedErr.userMessage);
    } finally {
      setIsGeneratingAssets(false);
    }
  };

  const handleRegenerateSprite = async (spriteId: string, instruction: string) => {
    setStageError(null);
    setRegeneratingSpriteId(spriteId);
    try {
      const response = await fetch('/api/generate-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script,
          currentAssetPack: assetPack,
          targetAsset: { kind: 'sprite', id: spriteId, instruction },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || '道具精灵重绘失败');
      }
      if (data.sprite) {
        const normalized = normalizeCustomPixelSprite(data.sprite, spriteId);
        setAssetPack((prev) => ({
          ...prev,
          sprites: prev.sprites.map((sp) => (sp.id === spriteId ? normalized : sp)),
        }));
      }
    } catch (err: unknown) {
      const parsedErr = parseGeminiError(err);
      setStageError(parsedErr.userMessage);
    } finally {
      setRegeneratingSpriteId(null);
    }
  };

  // STEP 3: Confirmed Script + Confirmed AssetPack -> Executable Granular Storyboard
  const handleConfirmAssetsAndGenerateStoryboard = async () => {
    setStageError(null);
    setReviseError(null);
    setIsGeneratingStoryboard(true);
    try {
      const response = await fetch('/api/generate-storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script,
          assetPack,
          lyrics: rawLyrics,
          duration: project.duration,
          beatMarkers,
          audioBase64: uploadedAudioPayload?.base64,
          audioMimeType: uploadedAudioPayload?.mimeType,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || '像素分镜生成失败');
      }
      const sanitized = sanitizeMVProject({ ...data, assetPack }, project.duration);
      if (/\[\d{1,2}:\d{2}/.test(rawLyrics)) {
        const lrcParsed = parseLyricsToTimeline(rawLyrics, sanitized.duration);
        if (lrcParsed.length > 0) {
          sanitized.lyrics = lrcParsed.map((l, idx) => ({
            ...l,
            subtext: sanitized.lyrics[idx]?.subtext,
          }));
        }
      }
      setProject(sanitized);
      setSelectedSceneId(sanitized.scenes[0]?.id ?? '');
      setSelectedKeyframeId(sanitized.keyframes[0]?.id ?? null);
      setIsStoryboardConfirmed(false);
      setWorkflowStage('storyboard');
      handleSeek(0);
    } catch (err: unknown) {
      const parsedErr = parseGeminiError(err);
      setStageError(parsedErr.userMessage);
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  // STEP 3B: Natural Language Targeted Revision of Generated Storyboard
  const handleReviseStoryboard = async (instruction: string) => {
    setReviseError(null);
    setIsRevisingStoryboard(true);
    try {
      const response = await fetch('/api/revise-storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: { ...project, assetPack },
          instruction,
          selectedSceneId,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || '分镜修改重生成失败');
      }
      const sanitized = sanitizeMVProject({ ...data, assetPack }, project.duration);
      if (/\[\d{1,2}:\d{2}/.test(rawLyrics)) {
        const lrcParsed = parseLyricsToTimeline(rawLyrics, sanitized.duration);
        if (lrcParsed.length > 0) {
          sanitized.lyrics = lrcParsed.map((l, idx) => ({
            ...l,
            subtext: sanitized.lyrics[idx]?.subtext,
          }));
        }
      }
      setProject(sanitized);
      setIsStoryboardConfirmed(false);
      setSeekTrigger((n) => n + 1);
    } catch (err: unknown) {
      const parsedErr = parseGeminiError(err);
      setReviseError(parsedErr.userMessage);
    } finally {
      setIsRevisingStoryboard(false);
    }
  };

  const handleUpdateAssetPack = (
    updater: (prev: PixelAssetPack) => PixelAssetPack
  ) => {
    setAssetPack((prev) => {
      const next = updater(prev);
      setProject((proj) => ({ ...proj, assetPack: next }));
      return next;
    });
    setIsStoryboardConfirmed(false);
  };

  const handleUpdateScene = (
    sceneId: string,
    updater: (s: StoryboardScene) => StoryboardScene
  ) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => (s.id === sceneId ? updater(s) : s)),
    }));
  };

  const handleApplyParticlesToAll = (config: ParticleLightingConfig) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => ({
        ...s,
        particleConfig: { ...config },
      })),
    }));
  };

  const handleAddKeyframe = useCallback(() => {
    const t = Math.max(0.4, Math.min(project.duration - 0.4, currentTime));
    const newKf: TransitionKeyframe = {
      id: `kf-${Date.now()}`,
      time: Number(t.toFixed(2)),
      duration: newKeyframeDuration,
      effect: newKeyframeEffect,
      intensity: 1.0,
      label: `${TRANSITION_LABEL_MAP[newKeyframeEffect]} · ${formatTimestamp(t)}`,
      tintColor: newKeyframeTint,
    };
    setProject((prev) => ({
      ...prev,
      keyframes: [...prev.keyframes, newKf].sort((a, b) => a.time - b.time),
    }));
    setSelectedKeyframeId(newKf.id);
    setInspectorTab('keyframes');
  }, [currentTime, newKeyframeDuration, newKeyframeEffect, newKeyframeTint, project.duration]);

  const handleUpdateKeyframe = (
    kfId: string,
    updater: (k: TransitionKeyframe) => TransitionKeyframe
  ) => {
    setProject((prev) => ({
      ...prev,
      keyframes: prev.keyframes
        .map((k) => (k.id === kfId ? updater(k) : k))
        .sort((a, b) => a.time - b.time),
    }));
  };

  const handleDeleteKeyframe = (kfId: string) => {
    setProject((prev) => ({
      ...prev,
      keyframes: prev.keyframes.filter((k) => k.id !== kfId),
    }));
    if (selectedKeyframeId === kfId) {
      setSelectedKeyframeId(null);
    }
  };

  const handlePreviewKeyframe = async (kf: TransitionKeyframe) => {
    setSelectedKeyframeId(kf.id);
    setInspectorTab('keyframes');
    const previewStart = Math.max(0, kf.time - kf.duration / 2 - 0.15);
    audioEngine.seek(previewStart);
    setCurrentTime(previewStart);
    setSeekTrigger((n) => n + 1);
    if (!isPlaying) {
      await audioEngine.play(previewStart);
      setIsPlaying(true);
    }
  };

  const recordHistoryItem = useCallback((item: ExportHistoryItem) => {
    setExportHistory((prev) => {
      const { next, evicted } = appendExportHistory(prev, item, 8);
      evicted.forEach((old) => {
        if (old.blobUrl) URL.revokeObjectURL(old.blobUrl);
      });
      return next;
    });
  }, []);

  const triggerDownloadFromUrl = (url: string, fileName: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleClearExportHistory = () => {
    setExportHistory((prev) => {
      prev.forEach((item) => {
        if (item.blobUrl) URL.revokeObjectURL(item.blobUrl);
      });
      return [];
    });
  };

  const handleExportVideo = async (chosenSettings: ExportSettings) => {
    const canvas = canvasRef.current;
    const profile = getExportProfile(chosenSettings);
    const createdAtLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const safeFileName = `${(project.title || 'pixelframe-mv').replace(/\s+/g, '_')}_${profile.resolution}.webm`;

    if (!canvas || typeof MediaRecorder === 'undefined') {
      setShowExportModal(false);
      setExportNotice('当前浏览器环境不支持 Canvas MediaRecorder 实时录制。');
      recordHistoryItem({
        id: `exp-${Date.now()}`,
        title: project.title,
        fileName: safeFileName,
        resolution: profile.resolution,
        quality: profile.quality,
        videoBitsPerSecond: profile.videoBitsPerSecond,
        duration: project.duration,
        fileSizeBytes: 0,
        createdAtLabel,
        status: 'failed',
        errorMessage: '浏览器不支持 Canvas MediaRecorder',
        settings: chosenSettings,
      });
      return;
    }

    setExportSettings(chosenSettings);
    setShowExportModal(false);
    setExportNotice(null);
    setExportCanvasSize({ width: profile.width, height: profile.height });
    setIsExporting(true);
    setExportProgress(0);
    setExportElapsedSec(0);
    setExportTotalSec(project.duration);
    setActiveExportLabel(`${profile.label} · ${formatBitrateMbps(profile.videoBitsPerSecond)}`);

    let cancelled = false;

    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      const videoStream = canvas.captureStream(profile.fps);
      const audioStream = audioEngine.getExportAudioStream();
      const tracks = [
        ...videoStream.getVideoTracks(),
        ...(audioStream ? audioStream.getAudioTracks() : []),
      ];
      const combined = new MediaStream(tracks);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';

      const recorderOptions: MediaRecorderOptions = {
        videoBitsPerSecond: profile.videoBitsPerSecond,
        audioBitsPerSecond: profile.audioBitsPerSecond,
      };
      if (mimeType) {
        recorderOptions.mimeType = mimeType;
      }

      const recorder = new MediaRecorder(combined, recorderOptions);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        };
      });

      audioEngine.seek(0);
      setCurrentTime(0);
      setSeekTrigger((n) => n + 1);
      await audioEngine.play(0);
      setIsPlaying(true);
      recorder.start(250);

      const totalMs = Math.min(project.duration * 1000, 180_000);
      const startedAt = performance.now();

      await new Promise<void>((resolve) => {
        const timer = window.setInterval(() => {
          const elapsed = performance.now() - startedAt;
          const stats = computeExportTimeStats(elapsed, totalMs);
          setExportProgress(stats.progress);
          setExportElapsedSec(stats.elapsedSeconds);
          setExportTotalSec(stats.totalSeconds);
          if (elapsed >= totalMs) {
            window.clearInterval(timer);
            resolve();
          }
        }, 120);

        exportCancelRef.current = () => {
          cancelled = true;
          window.clearInterval(timer);
          resolve();
        };
      });

      exportCancelRef.current = null;
      recorder.stop();
      audioEngine.pause();
      setIsPlaying(false);

      const blob = await donePromise;

      if (cancelled) {
        recordHistoryItem({
          id: `exp-${Date.now()}`,
          title: project.title,
          fileName: safeFileName,
          resolution: profile.resolution,
          quality: profile.quality,
          videoBitsPerSecond: profile.videoBitsPerSecond,
          duration: project.duration,
          fileSizeBytes: 0,
          createdAtLabel,
          status: 'cancelled',
          settings: chosenSettings,
        });
        setExportNotice('已取消当前视频录制，可从快速下载历史中随时重试。');
        return;
      }

      const url = URL.createObjectURL(blob);
      triggerDownloadFromUrl(url, safeFileName);
      recordHistoryItem({
        id: `exp-${Date.now()}`,
        title: project.title,
        fileName: safeFileName,
        resolution: profile.resolution,
        quality: profile.quality,
        videoBitsPerSecond: profile.videoBitsPerSecond,
        duration: project.duration,
        fileSizeBytes: blob.size,
        createdAtLabel,
        status: 'completed',
        blobUrl: url,
        settings: chosenSettings,
      });

      setExportNotice(
        `WebM 像素 MV 视频导出完成（${profile.label} · ${formatBitrateMbps(profile.videoBitsPerSecond)}）。`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : '视频导出过程中出现错误。';
      setExportNotice(msg);
      recordHistoryItem({
        id: `exp-${Date.now()}`,
        title: project.title,
        fileName: safeFileName,
        resolution: profile.resolution,
        quality: profile.quality,
        videoBitsPerSecond: profile.videoBitsPerSecond,
        duration: project.duration,
        fileSizeBytes: 0,
        createdAtLabel,
        status: 'failed',
        errorMessage: msg,
        settings: chosenSettings,
      });
    } finally {
      exportCancelRef.current = null;
      setIsExporting(false);
      setExportProgress(0);
      setExportElapsedSec(0);
      setExportTotalSec(0);
      setActiveExportLabel('');
      setExportCanvasSize(null);
    }
  };

  const selectedScene = useMemo(() => {
    return (
      project.scenes.find((s) => s.id === selectedSceneId) ??
      project.scenes[0] ??
      null
    );
  }, [project.scenes, selectedSceneId]);

  const exportUnlocked = workflowStage === 'storyboard' && isStoryboardConfirmed;

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="h-14 px-5 border-b border-slate-800/90 flex items-center justify-between gap-6 shrink-0 bg-[#0B0E14]">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          PixelFrame
        </a>

        {/* Zone 2: 4-Step Director Workflow + Quick History */}
        <nav
          aria-label="分步导演工作流"
          className="hidden md:flex items-center gap-4 text-xs font-medium text-slate-400"
        >
          {(
            [
              ['script', '1. 分镜脚本'],
              ['assets', '2. 像素资产'],
              ['storyboard', '3. 像素分镜'],
            ] as const
          ).map(([stageKey, label]) => {
            const active = workflowStage === stageKey;
            return (
              <button
                key={stageKey}
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => {
                  if (stageKey !== 'storyboard' && isPlaying) {
                    audioEngine.pause();
                    setIsPlaying(false);
                  }
                  setWorkflowStage(stageKey);
                }}
                className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-800 text-amber-300 font-semibold'
                    : 'hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            );
          })}

          <span aria-hidden="true" className="text-slate-700">|</span>

          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            快速下载历史{exportHistory.length > 0 ? ` (${exportHistory.length})` : ''}
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action (Locked until storyboard confirmed) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (!exportUnlocked) {
                setWorkflowStage('storyboard');
                return;
              }
              setShowExportModal(true);
            }}
            disabled={isExporting || !exportUnlocked}
            title={
              exportUnlocked
                ? '选择导出分辨率与画质'
                : '请先完成前 3 步并在右侧确认分镜无误后解锁导出'
            }
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              exportUnlocked
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>录制导出中…</span>
              </>
            ) : exportUnlocked ? (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>导出 MV 视频</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>核对分镜后导出</span>
              </>
            )}
          </button>
        </div>
      </header>

      {exportNotice && (
        <div
          role="status"
          className="mx-4 mt-3 px-4 py-2.5 rounded-md bg-[#121722] border border-amber-500/40 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{exportNotice}</span>
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-medium transition-colors cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>快速下载历史</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportVideo(exportSettings)}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重试本次渲染</span>
            </button>
            <button
              type="button"
              onClick={() => setExportNotice(null)}
              className="text-slate-400 hover:text-slate-200 text-xs cursor-pointer"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Main Responsive Stage Workspace */}
      <main className="flex-1 p-4 flex flex-col gap-3.5 max-w-[1680px] w-full mx-auto">
        {workflowStage === 'script' && (
          <div className="grid grid-cols-1 lg:grid-cols-[316px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] gap-4 items-stretch min-h-0 lg:h-[680px]">
            <LeftStoryPanel
              workflowStage={workflowStage}
              project={project}
              script={script}
              assetPack={assetPack}
              beatMarkers={beatMarkers}
              songTitle={songTitle}
              songArtist={songArtist}
              rawLyrics={rawLyrics}
              audioFileName={audioFileName}
              currentTime={currentTime}
              selectedSceneId={selectedSceneId}
              isGeneratingScript={isGeneratingScript}
              analyzeError={analyzeError}
              onChangeTitle={setSongTitle}
              onChangeArtist={setSongArtist}
              onChangeLyrics={setRawLyrics}
              onUploadAudio={handleUploadAudio}
              onRestoreDemo={handleRestoreDemo}
              onSyncLyricsOnly={handleSyncLyricsOnly}
              onGenerateScriptWithAI={() => handleGenerateScriptWithAI()}
              onSelectScene={(sceneId, startTime) => {
                setSelectedSceneId(sceneId);
                handleSeek(startTime);
              }}
              onJumpStage={(s) => setWorkflowStage(s)}
            />

            <ScriptStageView
              script={script}
              beatMarkers={beatMarkers}
              isGeneratingScript={isGeneratingScript}
              isGeneratingAssets={isGeneratingAssets}
              stageError={stageError}
              onChangeScript={(updater) => {
                setScript(updater);
                setIsStoryboardConfirmed(false);
              }}
              onRefineScriptWithAI={(note) => handleGenerateScriptWithAI(note)}
              onConfirmScriptAndGenerateAssets={handleConfirmScriptAndGenerateAssets}
            />
          </div>
        )}

        {workflowStage === 'assets' && (
          <div className="grid grid-cols-1 lg:grid-cols-[316px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] gap-4 items-stretch min-h-0 lg:h-[680px]">
            <LeftStoryPanel
              workflowStage={workflowStage}
              project={project}
              script={script}
              assetPack={assetPack}
              beatMarkers={beatMarkers}
              songTitle={songTitle}
              songArtist={songArtist}
              rawLyrics={rawLyrics}
              audioFileName={audioFileName}
              currentTime={currentTime}
              selectedSceneId={selectedSceneId}
              isGeneratingScript={isGeneratingScript}
              analyzeError={analyzeError}
              onChangeTitle={setSongTitle}
              onChangeArtist={setSongArtist}
              onChangeLyrics={setRawLyrics}
              onUploadAudio={handleUploadAudio}
              onRestoreDemo={handleRestoreDemo}
              onSyncLyricsOnly={handleSyncLyricsOnly}
              onGenerateScriptWithAI={() => handleGenerateScriptWithAI()}
              onSelectScene={(sceneId, startTime) => {
                setSelectedSceneId(sceneId);
                handleSeek(startTime);
              }}
              onJumpStage={(s) => setWorkflowStage(s)}
            />

            <AssetStageView
              assetPack={assetPack}
              isGeneratingAssets={isGeneratingAssets}
              isGeneratingStoryboard={isGeneratingStoryboard}
              regeneratingSpriteId={regeneratingSpriteId}
              stageError={stageError}
              onBackToScript={() => setWorkflowStage('script')}
              onChangeAssetPack={handleUpdateAssetPack}
              onRegenerateAllAssets={handleConfirmScriptAndGenerateAssets}
              onRegenerateSprite={handleRegenerateSprite}
              onConfirmAssetsAndGenerateStoryboard={
                handleConfirmAssetsAndGenerateStoryboard
              }
            />
          </div>
        )}

        {workflowStage === 'storyboard' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-[316px_minmax(0,1fr)_316px] xl:grid-cols-[340px_minmax(0,1fr)_340px] gap-4 items-stretch min-h-0 lg:h-[560px]">
              <LeftStoryPanel
                workflowStage={workflowStage}
                project={project}
                script={script}
                assetPack={assetPack}
                beatMarkers={beatMarkers}
                songTitle={songTitle}
                songArtist={songArtist}
                rawLyrics={rawLyrics}
                audioFileName={audioFileName}
                currentTime={currentTime}
                selectedSceneId={selectedSceneId}
                isGeneratingScript={isGeneratingScript}
                analyzeError={analyzeError}
                onChangeTitle={setSongTitle}
                onChangeArtist={setSongArtist}
                onChangeLyrics={setRawLyrics}
                onUploadAudio={handleUploadAudio}
                onRestoreDemo={handleRestoreDemo}
                onSyncLyricsOnly={handleSyncLyricsOnly}
                onGenerateScriptWithAI={() => handleGenerateScriptWithAI()}
                onSelectScene={(sceneId, startTime) => {
                  setSelectedSceneId(sceneId);
                  setInspectorTab('scene');
                  handleSeek(startTime);
                }}
                onJumpStage={(s) => setWorkflowStage(s)}
              />

              <MVViewport
                project={project}
                audioEngine={audioEngine}
                isPlaying={isPlaying}
                currentTime={currentTime}
                seekTrigger={seekTrigger}
                isExporting={isExporting}
                exportProgress={exportProgress}
                exportElapsedSec={exportElapsedSec}
                exportTotalSec={exportTotalSec}
                exportLabel={activeExportLabel}
                canvasWidth={exportCanvasSize?.width}
                canvasHeight={exportCanvasSize?.height}
                onTogglePlay={handleTogglePlay}
                onRestart={handleRestart}
                onTimeTick={setCurrentTime}
                onAddKeyframeAtCurrent={handleAddKeyframe}
                onCancelExport={() => exportCancelRef.current?.()}
                onRegisterCanvasRef={(el) => {
                  canvasRef.current = el;
                }}
              />

              <RightInspectorPanel
                activeTab={inspectorTab}
                onChangeTab={setInspectorTab}
                selectedScene={selectedScene}
                assetPack={project.assetPack ?? assetPack}
                lyrics={project.lyrics}
                keyframes={project.keyframes}
                selectedKeyframeId={selectedKeyframeId}
                currentTime={currentTime}
                newKeyframeEffect={newKeyframeEffect}
                newKeyframeDuration={newKeyframeDuration}
                newKeyframeTint={newKeyframeTint}
                isRevisingStoryboard={isRevisingStoryboard}
                reviseError={reviseError}
                isStoryboardConfirmed={isStoryboardConfirmed}
                onChangeNewKeyframeEffect={setNewKeyframeEffect}
                onChangeNewKeyframeDuration={setNewKeyframeDuration}
                onChangeNewKeyframeTint={setNewKeyframeTint}
                onUpdateScene={handleUpdateScene}
                onApplyParticlesToAll={handleApplyParticlesToAll}
                onAddKeyframe={handleAddKeyframe}
                onUpdateKeyframe={handleUpdateKeyframe}
                onDeleteKeyframe={handleDeleteKeyframe}
                onPreviewKeyframe={handlePreviewKeyframe}
                onReviseStoryboard={handleReviseStoryboard}
                onConfirmStoryboard={() => setIsStoryboardConfirmed(true)}
              />
            </div>

            <TimelineDock
              project={project}
              waveformPeaks={waveformPeaks}
              currentTime={currentTime}
              selectedSceneId={selectedSceneId}
              selectedKeyframeId={selectedKeyframeId}
              onSeek={handleSeek}
              onSelectScene={(sceneId, startTime) => {
                setSelectedSceneId(sceneId);
                setInspectorTab('scene');
                handleSeek(startTime);
              }}
              onSelectKeyframe={handlePreviewKeyframe}
            />
          </>
        )}
      </main>

      <ExportModal
        isOpen={showExportModal}
        settings={exportSettings}
        duration={project.duration}
        projectTitle={project.title}
        onChangeSettings={setExportSettings}
        onClose={() => setShowExportModal(false)}
        onConfirmExport={handleExportVideo}
      />

      <ExportHistoryModal
        isOpen={showHistoryModal}
        history={exportHistory}
        onClose={() => setShowHistoryModal(false)}
        onDownloadItem={(item) => {
          if (item.blobUrl) {
            triggerDownloadFromUrl(item.blobUrl, item.fileName);
          }
        }}
        onRetryItem={(settings) => handleExportVideo(settings)}
        onClearHistory={handleClearExportHistory}
        onStartNewExport={() => {
          if (exportUnlocked) {
            setShowExportModal(true);
          } else {
            setShowHistoryModal(false);
            setWorkflowStage('storyboard');
          }
        }}
      />
    </div>
  );
}
