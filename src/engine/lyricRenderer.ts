import type {
  AudioFrameFeatures,
  LyricAnimationStyle,
  StoryboardScene,
  SyncedLyric,
} from '../types/mv';
import { clamp } from './timelineMath';

/**
 * Renders dynamic, story-aligned pixel-styled lyrics onto the display canvas
 * (e.g., 1280x720) with measured scrims for WCAG contrast and crisp pixel framing.
 */
export function renderDynamicLyricsOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: StoryboardScene,
  currentLyric: SyncedLyric | null,
  nextLyric: SyncedLyric | null,
  lyricProgress: number,
  sceneLocalTime: number,
  audio: AudioFrameFeatures
): void {
  // Subtle opening chapter card during first 2.8 seconds of each scene
  if (sceneLocalTime >= 0 && sceneLocalTime < 2.8) {
    const fadeIn = clamp((sceneLocalTime + 0.35) / 0.45, 0, 1);
    const fadeOut = clamp((2.8 - sceneLocalTime) / 0.55, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);

    ctx.save();
    ctx.globalAlpha = alpha;
    const padX = Math.round(width * 0.032);
    const padY = Math.round(height * 0.045);

    ctx.fillStyle = 'rgba(11, 14, 20, 0.8)';
    ctx.fillRect(padX, padY, 310, 52);
    ctx.strokeStyle = scene.palette.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, padY, 310, 52);

    ctx.fillStyle = scene.palette.accent;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(scene.chapterLabel, padX + 14, padY + 20);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 15px "Noto Sans SC", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(scene.title, padX + 14, padY + 40);
    ctx.restore();
  }

  if (!currentLyric) return;

  const style: LyricAnimationStyle = scene.lyricStyle;
  const p = clamp(lyricProgress, 0, 1);
  const fadeIn = clamp(p / 0.14, 0, 1);
  const fadeOut = clamp((1 - p) / 0.14, 0, 1);
  const baseAlpha = Math.min(fadeIn, fadeOut);

  // Bottom measured dark scrim so lyrics always achieve > 4.5:1 contrast
  const scrimH = Math.round(height * 0.25);
  const scrimGrad = ctx.createLinearGradient(0, height - scrimH, 0, height);
  scrimGrad.addColorStop(0, 'rgba(6, 9, 15, 0)');
  scrimGrad.addColorStop(0.5, 'rgba(6, 9, 15, 0.56)');
  scrimGrad.addColorStop(1, 'rgba(6, 9, 15, 0.88)');
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(0, height - scrimH, width, scrimH);

  // Compute lyric text & vertical/scale offset per animation style
  let displayText = currentLyric.text;
  let offsetY = 0;
  let scale = 1;

  if (style === 'typewriter') {
    const revealRatio = clamp(p * 1.45, 0, 1);
    const chars = Math.max(1, Math.ceil(currentLyric.text.length * revealRatio));
    displayText = currentLyric.text.slice(0, chars);
  } else if (style === 'bounce_beat') {
    offsetY = -Math.round(audio.beatPulse * 7);
    scale = 1 + audio.beatPulse * 0.035;
  } else if (style === 'float_echo') {
    offsetY = Math.round(Math.sin(p * Math.PI * 2) * 3 - p * 5);
  } else {
    // cinematic_fade
    offsetY = Math.round((1 - fadeIn) * 6);
  }

  ctx.save();
  ctx.globalAlpha = baseAlpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const centerX = width / 2;
  const baseY = height - Math.round(height * 0.115) + offsetY;
  ctx.translate(centerX, baseY);
  ctx.scale(scale, scale);

  const fontSize = Math.max(18, Math.round(width * 0.023));
  ctx.font = `700 ${fontSize}px "Noto Sans SC", "Silkscreen", sans-serif`;

  // Crisp 2px pixel drop-shadow + main text
  ctx.fillStyle = '#05070c';
  ctx.fillText(displayText, 2, 2);
  ctx.fillText(displayText, -1, 0);

  ctx.fillStyle = '#f8fafc';
  ctx.fillText(displayText, 0, 0);

  // Blinking pixel cursor for typewriter
  if (style === 'typewriter' && p < 0.72) {
    const metrics = ctx.measureText(displayText);
    const cursorX = metrics.width / 2 + 6;
    if (Math.floor(p * 18) % 2 === 0) {
      ctx.fillStyle = scene.palette.accent;
      ctx.fillRect(cursorX, -fontSize * 0.42, 6, fontSize * 0.84);
    }
  }

  // Optional poetic subtext
  if (currentLyric.subtext) {
    ctx.font = `500 ${Math.max(11, Math.round(width * 0.011))}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.84)';
    ctx.fillText(currentLyric.subtext, 0, Math.round(fontSize * 0.95));
  }

  ctx.restore();

  // Subtle preview of next lyric line
  if (nextLyric && p > 0.55) {
    ctx.save();
    ctx.globalAlpha = clamp((p - 0.55) / 0.45, 0, 1) * 0.58;
    ctx.textAlign = 'center';
    ctx.font = `500 ${Math.max(12, Math.round(width * 0.012))}px "Noto Sans SC", sans-serif`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(nextLyric.text, width / 2, height - Math.round(height * 0.032));
    ctx.restore();
  }
}
