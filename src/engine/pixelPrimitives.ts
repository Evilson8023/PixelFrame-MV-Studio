import { bayerThreshold, clamp, hexToRgb, lerpColor } from './timelineMath';

export const PIXEL_W = 320;
export const PIXEL_H = 180;

export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  alpha = 1
): void {
  if (alpha <= 0) return;
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= PIXEL_W || iy < 0 || iy >= PIXEL_H) return;
  if (alpha < 1) {
    ctx.globalAlpha = alpha;
  }
  ctx.fillStyle = color;
  ctx.fillRect(ix, iy, 1, 1);
  if (alpha < 1) {
    ctx.globalAlpha = 1;
  }
}

export function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha = 1
): void {
  if (alpha <= 0 || w <= 0 || h <= 0) return;
  if (alpha < 1) {
    ctx.globalAlpha = alpha;
  }
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  if (alpha < 1) {
    ctx.globalAlpha = 1;
  }
}

/**
 * Renders an authentic 4x4 Bayer ordered-dithered sky gradient onto the 320x180 grid.
 */
export function drawDitheredSky(
  ctx: CanvasRenderingContext2D,
  topHex: string,
  bottomHex: string,
  height: number,
  bands = 6
): void {
  const h = Math.min(PIXEL_H, Math.max(1, Math.round(height)));
  const bandColors: string[] = [];
  for (let i = 0; i <= bands; i++) {
    bandColors.push(lerpColor(topHex, bottomHex, i / bands));
  }

  for (let y = 0; y < h; y++) {
    const norm = y / Math.max(1, h - 1);
    const scaled = norm * bands;
    const idx = Math.min(bands - 1, Math.floor(scaled));
    const frac = scaled - idx;
    const cA = bandColors[idx];
    const cB = bandColors[idx + 1];

    // Optimization: draw horizontal spans in 4px chunks using Bayer pattern
    for (let x = 0; x < PIXEL_W; x++) {
      const thresh = bayerThreshold(x, y);
      ctx.fillStyle = frac > thresh ? cB : cA;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

const skyCache = new Map<string, HTMLCanvasElement>();

/**
 * Fast cached Bayer-dithered sky gradient. Renders into an offscreen 320xH canvas
 * once per (topHex, bottomHex, height, bands) tuple and blits via drawImage.
 */
export function drawFastDitheredSky(
  ctx: CanvasRenderingContext2D,
  topHex: string,
  bottomHex: string,
  height: number,
  bands = 7
): void {
  const h = Math.min(PIXEL_H, Math.max(1, Math.round(height)));
  const key = `${topHex}|${bottomHex}|${h}|${bands}`;

  let cached = typeof document !== 'undefined' ? skyCache.get(key) : undefined;
  if (!cached && typeof document !== 'undefined') {
    cached = document.createElement('canvas');
    cached.width = PIXEL_W;
    cached.height = h;
    const cctx = cached.getContext('2d');
    if (cctx) {
      const bandHeight = h / bands;
      for (let i = 0; i < bands; i++) {
        const y0 = Math.round(i * bandHeight);
        const y1 = Math.round((i + 1) * bandHeight);
        const colorA = lerpColor(topHex, bottomHex, i / Math.max(1, bands - 1));
        const colorB = lerpColor(
          topHex,
          bottomHex,
          Math.min(1, (i + 1) / Math.max(1, bands - 1))
        );

        const ditherRows = Math.min(4, Math.max(2, Math.floor((y1 - y0) * 0.35)));
        const solidRows = Math.max(0, y1 - y0 - ditherRows);

        if (solidRows > 0) {
          cctx.fillStyle = colorA;
          cctx.fillRect(0, y0, PIXEL_W, solidRows);
        }

        for (let dy = 0; dy < ditherRows; dy++) {
          const y = y0 + solidRows + dy;
          if (y >= h) break;
          const frac = (dy + 1) / (ditherRows + 1);
          cctx.fillStyle = colorA;
          cctx.fillRect(0, y, PIXEL_W, 1);
          cctx.fillStyle = colorB;
          for (let bx = 0; bx < 4; bx++) {
            if (frac > bayerThreshold(bx, y)) {
              for (let x = bx; x < PIXEL_W; x += 4) {
                cctx.fillRect(x, y, 1, 1);
              }
            }
          }
        }
      }
      if (skyCache.size > 32) {
        const firstKey = skyCache.keys().next().value;
        if (firstKey) skyCache.delete(firstKey);
      }
      skyCache.set(key, cached);
    }
  }

  if (cached) {
    ctx.drawImage(cached, 0, 0);
  } else {
    ctx.fillStyle = topHex;
    ctx.fillRect(0, 0, PIXEL_W, h);
  }
}

export function drawPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  alpha = 1
): void {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.round(r);
  if (ir <= 0) return;
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (let dy = -ir; dy <= ir; dy++) {
    const dxMax = Math.floor(Math.sqrt(ir * ir - dy * dy));
    ctx.fillRect(ix - dxMax, iy + dy, dxMax * 2 + 1, 1);
  }
  if (alpha < 1) ctx.globalAlpha = 1;
}

/**
 * Draws a stepped pixel-art radial light halo with optional additive blending.
 */
export function drawPixelLightHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  intensity: number,
  additive = true
): void {
  if (intensity <= 0.01 || radius <= 1) return;
  const prevComp = ctx.globalCompositeOperation;
  if (additive) {
    ctx.globalCompositeOperation = 'lighter';
  }
  const rings = 4;
  for (let i = rings; i >= 1; i--) {
    const r = (radius * i) / rings;
    const alpha = clamp((intensity * 0.22 * (rings - i + 1)) / rings, 0, 0.45);
    drawPixelCircle(ctx, cx, cy, r, color, alpha);
  }
  ctx.globalCompositeOperation = prevComp;
}

export function seededNoise(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function rgbaFromHex(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}
