import type { EmoteBubbleType } from '../types/mv';
import { drawPixelCircle, drawPixelLightHalo, px, rect } from './pixelPrimitives';

/**
 * Renders crisp comic-inspired pixel emote bubbles above a character's head
 * (hearts, question marks, exclamation alerts, sweat drops, musical notes, personal rainclouds).
 */
export function drawEmoteBubble(
  ctx: CanvasRenderingContext2D,
  type: EmoteBubbleType | undefined,
  headX: number,
  headY: number,
  time: number,
  beatPulse: number,
  accentColor = '#fb7185'
): void {
  if (!type || type === 'none') return;

  const bob = Math.round(Math.sin(time * 4.5) * 1.5);
  const bx = Math.round(headX);
  const by = Math.round(headY - 12 + bob);

  if (type === 'sweat') {
    // Classic anime/comic sliding sweat drop beside temple
    const slide = Math.floor((time * 6) % 4);
    const sx = bx + 9;
    const sy = headY - 2 + slide;
    px(ctx, sx + 1, sy - 2, '#bae6fd');
    rect(ctx, sx, sy, 3, 3, '#38bdf8');
    px(ctx, sx + 1, sy + 1, '#e0f2fe');
    return;
  }

  if (type === 'music') {
    // Bouncing pixel eighth notes
    for (let i = 0; i < 2; i++) {
      const ny = by - 2 - Math.round(Math.abs(Math.sin(time * 5 + i * 1.6)) * (4 + beatPulse * 3));
      const nx = bx - 6 + i * 11;
      const col = i === 0 ? '#fde047' : '#38bdf8';
      rect(ctx, nx, ny + 3, 3, 2, col);
      rect(ctx, nx + 2, ny - 2, 1, 6, col);
      rect(ctx, nx + 2, ny - 2, 3, 1, col);
    }
    return;
  }

  if (type === 'raincloud') {
    // Personal storm cloud raining ONLY over the lonely character
    const cx = bx;
    const cy = by - 8;
    rect(ctx, cx - 10, cy, 20, 6, '#475569');
    rect(ctx, cx - 7, cy - 3, 14, 4, '#64748b');
    rect(ctx, cx - 4, cy - 5, 8, 2, '#94a3b8');
    for (let r = 0; r < 4; r++) {
      const dropY = cy + 7 + Math.floor((time * 24 + r * 5) % 14);
      const dropX = cx - 7 + r * 4;
      rect(ctx, dropX, dropY, 1, 3, '#60a5fa', 0.9);
    }
    return;
  }

  if (type === 'sparkle') {
    for (let i = 0; i < 2; i++) {
      const sx = bx - 8 + i * 16;
      const sy = by - i * 4;
      const pulse = Math.sin(time * 6 + i * 2) > 0 ? 3 : 2;
      rect(ctx, sx - pulse, sy, pulse * 2 + 1, 1, '#fef08a');
      rect(ctx, sx, sy - pulse, 1, pulse * 2 + 1, '#fef08a');
      px(ctx, sx, sy, '#ffffff');
    }
    return;
  }

  // Speech balloon container for heart, broken_heart, question, exclamation, speech
  const bw = 16;
  const bh = 13;
  const x0 = bx - Math.floor(bw / 2);
  const y0 = by - bh;

  rect(ctx, x0, y0, bw, bh, '#f8fafc');
  rect(ctx, x0 - 1, y0 + 1, 1, bh - 2, '#0f172a');
  rect(ctx, x0 + bw, y0 + 1, 1, bh - 2, '#0f172a');
  rect(ctx, x0, y0 - 1, bw, 1, '#0f172a');
  rect(ctx, x0, y0 + bh, bw, 1, '#0f172a');
  // Little tail pointer
  rect(ctx, bx - 1, y0 + bh, 3, 2, '#f8fafc');
  px(ctx, bx, y0 + bh + 2, '#0f172a');

  if (type === 'heart') {
    const pulse = beatPulse > 0.35 ? 1 : 0;
    drawPixelLightHalo(ctx, bx, y0 + 6, 9 + pulse * 3, '#fb7185', 0.35);
    rect(ctx, bx - 3, y0 + 3, 2, 2, '#ef4444');
    rect(ctx, bx + 1, y0 + 3, 2, 2, '#ef4444');
    rect(ctx, bx - 4, y0 + 4, 8, 3, '#ef4444');
    rect(ctx, bx - 3, y0 + 7, 6, 1, '#ef4444');
    rect(ctx, bx - 2, y0 + 8, 4, 1, '#ef4444');
    rect(ctx, bx - 1, y0 + 9, 2, 1, '#ef4444');
  } else if (type === 'broken_heart') {
    rect(ctx, bx - 4, y0 + 3, 3, 4, '#64748b');
    rect(ctx, bx + 1, y0 + 4, 3, 4, '#94a3b8');
    rect(ctx, bx - 3, y0 + 7, 2, 2, '#64748b');
    rect(ctx, bx + 1, y0 + 8, 2, 1, '#94a3b8');
    px(ctx, bx, y0 + 5, '#0f172a');
    px(ctx, bx - 1, y0 + 7, '#0f172a');
  } else if (type === 'question') {
    // Bold pixel '?'
    rect(ctx, bx - 2, y0 + 2, 5, 2, '#0284c7');
    rect(ctx, bx + 2, y0 + 3, 2, 3, '#0284c7');
    rect(ctx, bx, y0 + 5, 2, 2, '#0284c7');
    rect(ctx, bx, y0 + 9, 2, 2, '#0284c7');
  } else if (type === 'exclamation') {
    const col = Math.sin(time * 12) > 0 ? '#ef4444' : '#f97316';
    rect(ctx, bx - 1, y0 + 2, 3, 5, col);
    rect(ctx, bx - 1, y0 + 8, 3, 2, col);
  } else if (type === 'speech') {
    const step = Math.floor(time * 4) % 4;
    for (let d = 0; d < 3; d++) {
      rect(
        ctx,
        bx - 4 + d * 4,
        y0 + 6,
        2,
        2,
        d <= step ? accentColor : '#94a3b8'
      );
    }
  }
}

/**
 * Draws spinning dizzy pixel stars orbiting above a stunned character.
 */
export function drawDizzyStars(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  time: number
): void {
  for (let i = 0; i < 3; i++) {
    const ang = time * 5.2 + (i * Math.PI * 2) / 3;
    const sx = Math.round(headX + Math.cos(ang) * 9);
    const sy = Math.round(headY - 4 + Math.sin(ang) * 2.5);
    px(ctx, sx, sy, '#fde047');
    px(ctx, sx - 1, sy, '#fef9c3', 0.7);
    px(ctx, sx + 1, sy, '#fef9c3', 0.7);
  }
  drawPixelCircle(ctx, headX, headY - 4, 1, '#fef08a', 0.25);
}
