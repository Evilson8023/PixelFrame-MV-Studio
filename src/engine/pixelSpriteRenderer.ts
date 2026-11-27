import type { CustomPixelSprite } from '../types/mv';
import { drawPixelLightHalo } from './pixelPrimitives';

function validHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

/**
 * Validates and normalizes an LLM-generated or hand-crafted pixel sprite grid
 * into an exact width x height grid with valid hex colors.
 */
export function normalizeCustomPixelSprite(
  raw: Partial<CustomPixelSprite>,
  fallbackId = 'sprite-1'
): CustomPixelSprite {
  const width = Math.max(8, Math.min(24, Math.round(Number(raw.width) || 16)));
  const height = Math.max(8, Math.min(24, Math.round(Number(raw.height) || 16)));

  const palette: Record<string, string> = {};
  if (raw.palette && typeof raw.palette === 'object') {
    for (const [key, hex] of Object.entries(raw.palette)) {
      if (key && key !== '.' && key !== ' ') {
        palette[key[0]] = validHex(hex, '#fbbf24');
      }
    }
  }
  if (Object.keys(palette).length === 0) {
    palette['A'] = '#fbbf24';
    palette['B'] = '#f8fafc';
  }

  const rawRows = Array.isArray(raw.grid) ? raw.grid : [];
  const grid: string[] = [];
  for (let r = 0; r < height; r++) {
    const srcRow = typeof rawRows[r] === 'string' ? rawRows[r] : '';
    let row = '';
    for (let c = 0; c < width; c++) {
      const ch = srcRow[c] ?? '.';
      row += ch !== '.' && ch !== ' ' && palette[ch] ? ch : '.';
    }
    grid.push(row);
  }

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : fallbackId,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '自定义像素道具',
    description:
      typeof raw.description === 'string' && raw.description.trim()
        ? raw.description.trim()
        : '根据歌词与故事生成的像素素材',
    width,
    height,
    grid,
    palette,
    defaultPlacement:
      raw.defaultPlacement === 'sky' ||
      raw.defaultPlacement === 'midground' ||
      raw.defaultPlacement === 'foreground' ||
      raw.defaultPlacement === 'character'
        ? raw.defaultPlacement
        : 'foreground',
    glowColor: raw.glowColor ? validHex(raw.glowColor, '#fde68a') : undefined,
  };
}

/**
 * Draws a CustomPixelSprite matrix centered at (cx, cy) onto a Canvas2D context.
 */
export function drawCustomPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: CustomPixelSprite,
  cx: number,
  cy: number,
  scale = 1,
  alpha = 1,
  glowRadius = 0
): void {
  const s = Math.max(1, Math.round(scale));
  const w = sprite.width;
  const h = sprite.height;
  const originX = Math.round(cx - (w * s) / 2);
  const originY = Math.round(cy - (h * s) / 2);

  if (glowRadius > 0 && sprite.glowColor) {
    drawPixelLightHalo(ctx, Math.round(cx), Math.round(cy), glowRadius, sprite.glowColor, 0.45 * alpha);
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  for (let r = 0; r < sprite.grid.length; r++) {
    const row = sprite.grid[r];
    for (let c = 0; c < row.length; c++) {
      const key = row[c];
      if (key === '.' || key === ' ') continue;
      const color = sprite.palette[key];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(originX + c * s, originY + r * s, s, s);
    }
  }
  ctx.restore();
}
