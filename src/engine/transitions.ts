import type { TransitionEffect } from '../types/mv';
import { PIXEL_H, PIXEL_W } from './pixelPrimitives';
import { bayerThreshold, clamp, hexToRgb } from './timelineMath';

/**
 * Composites two 320x180 scene buffers (`fromCanvas` -> `toCanvas`) into `outCtx`
 * using the selected custom keyframe transition effect.
 */
export function applyPixelTransition(
  outCtx: CanvasRenderingContext2D,
  fromCanvas: HTMLCanvasElement,
  toCanvas: HTMLCanvasElement,
  effect: TransitionEffect,
  progress: number,
  intensity = 1,
  tintColor = '#fbbf24'
): void {
  const p = clamp(progress, 0, 1);
  outCtx.imageSmoothingEnabled = false;
  outCtx.clearRect(0, 0, PIXEL_W, PIXEL_H);

  if (effect === 'dither_dissolve') {
    const fromCtx = fromCanvas.getContext('2d');
    const toCtx = toCanvas.getContext('2d');
    if (!fromCtx || !toCtx) {
      outCtx.drawImage(p < 0.5 ? fromCanvas : toCanvas, 0, 0);
      return;
    }
    const fromData = fromCtx.getImageData(0, 0, PIXEL_W, PIXEL_H);
    const toData = toCtx.getImageData(0, 0, PIXEL_W, PIXEL_H);
    const outData = outCtx.createImageData(PIXEL_W, PIXEL_H);
    const fd = fromData.data;
    const td = toData.data;
    const od = outData.data;

    for (let y = 0; y < PIXEL_H; y++) {
      for (let x = 0; x < PIXEL_W; x++) {
        const idx = (y * PIXEL_W + x) * 4;
        const thresh = bayerThreshold(x, y);
        const src = p > thresh ? td : fd;
        od[idx] = src[idx];
        od[idx + 1] = src[idx + 1];
        od[idx + 2] = src[idx + 2];
        od[idx + 3] = 255;
      }
    }
    outCtx.putImageData(outData, 0, 0);
    return;
  }

  if (effect === 'pixel_wipe') {
    outCtx.drawImage(fromCanvas, 0, 0);
    const colW = 8;
    const cols = Math.ceil(PIXEL_W / colW);
    for (let c = 0; c < cols; c++) {
      const stagger = (c / cols) * 0.45;
      const localP = clamp((p - stagger) / 0.55, 0, 1);
      const h = Math.round(localP * PIXEL_H);
      if (h > 0) {
        outCtx.drawImage(
          toCanvas,
          c * colW,
          0,
          colW,
          h,
          c * colW,
          0,
          colW,
          h
        );
        // Glowing pixel edge along wipe frontier
        if (localP > 0.02 && localP < 0.98) {
          outCtx.fillStyle = tintColor;
          outCtx.fillRect(c * colW, h - 2, colW, 2);
        }
      }
    }
    return;
  }

  if (effect === 'iris_circle') {
    const isClosing = p < 0.5;
    const baseCanvas = isClosing ? fromCanvas : toCanvas;
    outCtx.drawImage(baseCanvas, 0, 0);
    const radiusNorm = isClosing ? 1 - p * 2 : (p - 0.5) * 2;
    const maxR = Math.hypot(PIXEL_W / 2, PIXEL_H / 2);
    const r = Math.max(0, radiusNorm * maxR);

    // Pixelated circular mask outside radius r
    outCtx.fillStyle = '#05070c';
    const cx = PIXEL_W / 2;
    const cy = PIXEL_H / 2;
    for (let y = 0; y < PIXEL_H; y++) {
      const dy = y - cy;
      if (Math.abs(dy) >= r) {
        outCtx.fillRect(0, y, PIXEL_W, 1);
      } else {
        const dx = Math.floor(Math.sqrt(r * r - dy * dy));
        const leftW = Math.max(0, Math.floor(cx - dx));
        const rightX = Math.min(PIXEL_W, Math.ceil(cx + dx));
        if (leftW > 0) outCtx.fillRect(0, y, leftW, 1);
        if (rightX < PIXEL_W) outCtx.fillRect(rightX, y, PIXEL_W - rightX, 1);
      }
    }
    return;
  }

  if (effect === 'glitch_tear') {
    const base = p < 0.5 ? fromCanvas : toCanvas;
    const sliceH = 6;
    const peak = Math.sin(p * Math.PI); // 0 -> 1 -> 0
    const maxOffset = Math.round(28 * intensity * peak);

    for (let y = 0; y < PIXEL_H; y += sliceH) {
      const hash = Math.sin(y * 12.98 + Math.floor(p * 24) * 7.13);
      const dx = Math.round(hash * maxOffset);
      const useTarget = p > 0.35 && Math.abs(hash) < p;
      const src = useTarget ? toCanvas : base;
      outCtx.drawImage(src, 0, y, PIXEL_W, sliceH, dx, y, PIXEL_W, sliceH);
      // Chromatic accent strip on strong glitch slices
      if (Math.abs(hash) > 0.72 && peak > 0.25) {
        outCtx.fillStyle = tintColor;
        outCtx.globalAlpha = 0.45 * peak;
        outCtx.fillRect(0, y, PIXEL_W, 2);
        outCtx.globalAlpha = 1;
      }
    }
    return;
  }

  if (effect === 'flash_bloom') {
    const base = p < 0.5 ? fromCanvas : toCanvas;
    outCtx.drawImage(base, 0, 0);
    const flash = Math.pow(Math.sin(p * Math.PI), 1.4) * clamp(intensity, 0.3, 1.4);
    const [r, g, b] = hexToRgb(tintColor);
    outCtx.save();
    outCtx.globalCompositeOperation = 'lighter';
    outCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${clamp(flash * 0.9, 0, 1)})`;
    outCtx.fillRect(0, 0, PIXEL_W, PIXEL_H);
    outCtx.fillStyle = `rgba(255, 255, 255, ${clamp(flash * 0.65, 0, 1)})`;
    outCtx.fillRect(0, 0, PIXEL_W, PIXEL_H);
    outCtx.restore();
    return;
  }

  if (effect === 'crt_collapse') {
    const isCollapsing = p < 0.5;
    const base = isCollapsing ? fromCanvas : toCanvas;
    const phase = isCollapsing ? 1 - p * 2 : (p - 0.5) * 2;
    outCtx.fillStyle = '#04060a';
    outCtx.fillRect(0, 0, PIXEL_W, PIXEL_H);

    const h = Math.max(2, Math.round(PIXEL_H * Math.pow(phase, 1.8)));
    const w = phase < 0.2 ? Math.max(4, Math.round(PIXEL_W * (phase / 0.2))) : PIXEL_W;
    const dx = Math.round((PIXEL_W - w) / 2);
    const dy = Math.round((PIXEL_H - h) / 2);
    outCtx.drawImage(base, 0, 0, PIXEL_W, PIXEL_H, dx, dy, w, h);

    if (phase < 0.35) {
      outCtx.fillStyle = '#ffffff';
      outCtx.globalAlpha = 1 - phase / 0.35;
      outCtx.fillRect(dx, Math.round(PIXEL_H / 2) - 1, w, 2);
      outCtx.globalAlpha = 1;
    }
    return;
  }

  outCtx.drawImage(p < 0.5 ? fromCanvas : toCanvas, 0, 0);
}
