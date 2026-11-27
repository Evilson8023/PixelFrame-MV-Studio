import type {
  AudioFrameFeatures,
  PixelPropType,
  SceneProp,
  StoryboardScene,
} from '../types/mv';
import {
  drawPixelCircle,
  drawPixelLightHalo,
  px,
  rect,
} from './pixelPrimitives';

/**
 * Renders concrete visual objects extracted from lyrics onto the 320x180 pixel buffer.
 * Coordinates keep clear of the top-left chapter card and bottom-center lyric band.
 */
export function renderSceneProps(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  t: number,
  localT: number,
  audio: AudioFrameFeatures
): void {
  const props = scene.props;
  if (!props || props.length === 0) return;

  const slotCounters: Record<string, number> = {
    sky: 0,
    midground: 0,
    foreground: 0,
    character: 0,
  };

  for (const prop of props.slice(0, 4)) {
    const slotIdx = slotCounters[prop.placement] ?? 0;
    slotCounters[prop.placement] = slotIdx + 1;
    const pos = resolvePropAnchor(prop, slotIdx);
    drawSinglePixelProp(ctx, prop.type, pos.x, pos.y, scene, t, localT, audio, prop.emphasis);
  }
}

export function resolvePropAnchor(
  prop: SceneProp,
  slotIdx: number
): { x: number; y: number } {
  switch (prop.placement) {
    case 'sky': {
      const xs = [242, 188, 134, 276];
      const ys = [34, 28, 40, 48];
      return { x: xs[slotIdx % xs.length], y: ys[slotIdx % ys.length] };
    }
    case 'midground': {
      const xs = [234, 62, 268, 92];
      const ys = [92, 90, 98, 96];
      return { x: xs[slotIdx % xs.length], y: ys[slotIdx % ys.length] };
    }
    case 'character': {
      const xs = [184, 88, 204, 72];
      const ys = [118, 120, 114, 122];
      return { x: xs[slotIdx % xs.length], y: ys[slotIdx % ys.length] };
    }
    case 'foreground':
    default: {
      const xs = [238, 64, 274, 96];
      const ys = [126, 124, 128, 126];
      return { x: xs[slotIdx % xs.length], y: ys[slotIdx % ys.length] };
    }
  }
}

export function drawSinglePixelProp(
  ctx: CanvasRenderingContext2D,
  type: PixelPropType,
  cx: number,
  cy: number,
  scene: StoryboardScene,
  t: number,
  localT: number,
  audio: AudioFrameFeatures,
  emphasis: number
): void {
  const p = scene.palette;
  const beat = audio.beatPulse;
  const wind = scene.windStrength;
  const bob = Math.round(Math.sin(t * 2.4 + cx * 0.1) * 1.5);
  const haloR = Math.round((12 + beat * 5) * emphasis);

  switch (type) {
    case 'letter': {
      const y = cy + bob;
      drawPixelLightHalo(ctx, cx, y, haloR, p.lightGlow, 0.48 + beat * 0.2);
      // Cream envelope body (16x11)
      rect(ctx, cx - 8, y - 5, 16, 11, '#fef3c7');
      rect(ctx, cx - 8, y - 5, 16, 1, '#d97706');
      rect(ctx, cx - 8, y + 5, 16, 1, '#b45309');
      rect(ctx, cx - 8, y - 5, 1, 11, '#b45309');
      rect(ctx, cx + 7, y - 5, 1, 11, '#b45309');
      // Envelope V-flap lines
      for (let i = 0; i < 6; i++) {
        px(ctx, cx - 6 + i, y - 3 + Math.floor(i * 0.7), '#d97706');
        px(ctx, cx + 5 - i, y - 3 + Math.floor(i * 0.7), '#d97706');
      }
      // Red wax seal
      rect(ctx, cx - 1, y, 3, 3, '#ef4444');
      px(ctx, cx, y + 1, '#fecaca');
      break;
    }

    case 'neon_sign': {
      const flicker = Math.sin(t * 15) > -0.78 ? 1 : 0.4;
      drawPixelLightHalo(ctx, cx, cy, haloR + 6, p.accent, 0.55 * flicker);
      rect(ctx, cx - 11, cy - 8, 22, 16, '#0f172a', 0.9);
      rect(ctx, cx - 11, cy - 8, 22, 1, p.accent, flicker);
      rect(ctx, cx - 11, cy + 7, 22, 1, p.accent, flicker);
      rect(ctx, cx - 11, cy - 8, 1, 16, p.accent, flicker);
      rect(ctx, cx + 10, cy - 8, 1, 16, p.accent, flicker);
      // Glowing pixel kanji-like bars inside sign
      rect(ctx, cx - 7, cy - 4, 14, 2, p.lightGlow, flicker);
      rect(ctx, cx - 5, cy, 10, 2, '#38bdf8', flicker);
      rect(ctx, cx - 3, cy + 3, 6, 2, p.accent, flicker);
      break;
    }

    case 'clock': {
      drawPixelLightHalo(ctx, cx, cy, haloR, p.lightGlow, 0.45 + beat * 0.25);
      drawPixelCircle(ctx, cx, cy, 9, '#e2e8f0');
      drawPixelCircle(ctx, cx, cy, 7, '#0f172a');
      // Hour & ticking second hands
      rect(ctx, cx, cy - 4, 1, 4, '#f8fafc');
      const secAngle = Math.floor(t * 2) * (Math.PI / 6);
      const hx = Math.round(Math.cos(secAngle) * 5);
      const hy = Math.round(Math.sin(secAngle) * 5);
      rect(ctx, cx, cy, hx === 0 ? 1 : hx, hy === 0 ? 1 : hy, p.accent);
      // Expanding chime ripple synced to beat
      const chimePhase = (t * 1.4) % 1;
      const ringR = 10 + Math.round(chimePhase * 8);
      rect(ctx, cx - ringR, cy, 2, 1, p.lightGlow, (1 - chimePhase) * 0.55);
      rect(ctx, cx + ringR - 1, cy, 2, 1, p.lightGlow, (1 - chimePhase) * 0.55);
      break;
    }

    case 'scarf': {
      const y = cy - 4;
      drawPixelLightHalo(ctx, cx + 8, y, haloR, p.characterScarf, 0.4);
      // Flowing wind-blown scarf ribbon
      for (let i = 0; i < 22; i++) {
        const wave = Math.round(
          Math.sin(t * (5 + wind * 5) - i * 0.35) * (1.5 + wind * 3.2)
        );
        rect(ctx, cx - 6 + i, y + wave, 2, 3, p.characterScarf);
        if (i % 4 === 0) {
          px(ctx, cx - 6 + i, y + wave + 1, '#fef3c7', 0.55);
        }
      }
      // Scarf knot
      rect(ctx, cx - 7, y - 1, 4, 5, p.characterScarf);
      break;
    }

    case 'train': {
      const slide = ((localT * 24) % 44) - 22;
      const tx = cx - 22 + Math.round(slide * 0.35);
      drawPixelLightHalo(ctx, tx - 4, cy - 3, 18, '#fef08a', 0.55);
      // Pixel carriage silhouette
      rect(ctx, tx, cy - 10, 44, 13, '#334155');
      rect(ctx, tx, cy - 2, 44, 2, p.accent);
      for (let w = 0; w < 4; w++) {
        rect(ctx, tx + 4 + w * 10, cy - 7, 6, 4, p.lightGlow, 0.9);
      }
      // Track rail glint
      rect(ctx, tx - 8, cy + 4, 60, 1, '#64748b');
      break;
    }

    case 'shooting_star': {
      for (let m = 0; m < 2; m++) {
        const phase = (localT * 0.65 + m * 0.48) % 1;
        const sx = cx - 36 + phase * 68;
        const sy = cy - 12 + m * 12 + phase * 22;
        drawPixelLightHalo(ctx, sx, sy, 8, '#fef08a', (1 - phase) * 0.7);
        px(ctx, sx, sy, '#ffffff', 0.95);
        for (let k = 1; k <= 10; k++) {
          px(
            ctx,
            sx - k * 2,
            sy - k * 0.7,
            k < 4 ? '#fef08a' : p.lightGlow,
            Math.max(0, (1 - k / 11) * (1 - phase * 0.5))
          );
        }
      }
      break;
    }

    case 'guitar': {
      const y = cy + Math.round(Math.sin(t * 2) * 0.8);
      drawPixelLightHalo(ctx, cx, y - 2, haloR + 2, p.lightGlow, 0.45 + beat * 0.25);
      // Acoustic guitar body
      drawPixelCircle(ctx, cx, y + 4, 6, '#b45309');
      drawPixelCircle(ctx, cx, y - 2, 4, '#d97706');
      drawPixelCircle(ctx, cx, y + 2, 2, '#1c1917'); // sound hole
      // Neck & headstock
      rect(ctx, cx - 1, y - 16, 2, 14, '#78350f');
      rect(ctx, cx - 2, y - 19, 4, 3, '#451a03');
      // Shimmering vibrating strings
      const vib = beat > 0.25 ? Math.round(Math.sin(t * 40)) : 0;
      rect(ctx, cx + vib, y - 14, 1, 18, '#fef3c7', 0.7 + beat * 0.3);
      // Floating pixel music notes synced to beat
      const noteRise = (t * 14) % 14;
      rect(ctx, cx + 9, y - 8 - noteRise, 2, 2, p.accent, 0.9);
      rect(ctx, cx + 10, y - 12 - noteRise, 1, 5, p.accent, 0.9);
      rect(ctx, cx + 10, y - 12 - noteRise, 3, 1, p.accent, 0.9);
      break;
    }

    case 'waves': {
      drawPixelLightHalo(ctx, cx, cy, haloR, '#38bdf8', 0.35);
      for (let row = 0; row < 3; row++) {
        const wy = cy - 2 + row * 4;
        const shift = Math.round(Math.sin(t * 3.2 + row * 1.1) * 5);
        rect(ctx, cx - 20 + shift, wy, 40, 2, row === 0 ? '#e0f2fe' : '#38bdf8', 0.85 - row * 0.2);
        rect(ctx, cx - 12 + shift, wy - 1, 10, 1, '#ffffff', 0.75);
      }
      break;
    }

    case 'lighthouse': {
      drawPixelLightHalo(ctx, cx, cy - 18, 16 + beat * 4, p.lightGlow, 0.7);
      rect(ctx, cx - 4, cy - 16, 8, 20, '#f8fafc');
      rect(ctx, cx - 4, cy - 10, 8, 3, '#ef4444');
      rect(ctx, cx - 4, cy - 2, 8, 3, '#ef4444');
      rect(ctx, cx - 3, cy - 20, 6, 4, p.lightGlow);
      const dir = Math.sin(t * 1.4) >= 0 ? 1 : -1;
      for (let k = 1; k < 28; k += 2) {
        rect(ctx, cx + dir * k, cy - 19 - Math.floor(k * 0.1), 2, 3, p.lightGlow, 0.28 * (1 - k / 28));
      }
      break;
    }

    case 'window': {
      drawPixelLightHalo(ctx, cx, cy - 4, haloR + 6, p.lightGlow, 0.42);
      rect(ctx, cx - 11, cy - 14, 22, 24, '#0f172a');
      rect(ctx, cx - 9, cy - 12, 18, 20, p.lightGlow, 0.45 + beat * 0.15);
      rect(ctx, cx - 11, cy - 14, 22, 2, '#78350f');
      rect(ctx, cx - 11, cy + 8, 22, 2, '#78350f');
      rect(ctx, cx - 1, cy - 14, 2, 24, '#78350f');
      rect(ctx, cx - 11, cy - 3, 22, 2, '#78350f');
      break;
    }

    case 'umbrella': {
      const y = cy + bob;
      drawPixelLightHalo(ctx, cx, y - 4, haloR, p.accent, 0.35);
      drawPixelCircle(ctx, cx, y - 2, 9, p.accent);
      rect(ctx, cx - 9, y - 1, 18, 9, scene.palette.skyBottom, 0.9); // clip bottom half
      rect(ctx, cx - 9, y - 2, 18, 1, p.lightGlow);
      rect(ctx, cx, y - 11, 1, 18, '#e2e8f0');
      rect(ctx, cx - 2, y + 6, 3, 2, '#d97706');
      break;
    }

    case 'coffee_cup': {
      drawPixelLightHalo(ctx, cx, cy, haloR, '#fde68a', 0.35);
      // Saucer & mug
      rect(ctx, cx - 7, cy + 5, 14, 2, '#94a3b8');
      rect(ctx, cx - 5, cy - 3, 10, 8, '#f8fafc');
      rect(ctx, cx + 5, cy - 1, 3, 4, '#cbd5e1');
      rect(ctx, cx - 4, cy - 3, 8, 2, '#78350f');
      // Rising steam wisps
      for (let s = 0; s < 3; s++) {
        const phase = (t * 1.8 + s * 0.33) % 1;
        const sx = cx - 3 + s * 3 + Math.round(Math.sin(t * 4 + s) * 1.2);
        const sy = cy - 5 - Math.round(phase * 8);
        px(ctx, sx, sy, '#f8fafc', (1 - phase) * 0.7);
      }
      break;
    }

    case 'camera': {
      drawPixelLightHalo(ctx, cx, cy, haloR, '#fde047', beat > 0.4 ? 0.75 : 0.3);
      rect(ctx, cx - 9, cy - 5, 18, 11, '#334155');
      rect(ctx, cx - 4, cy - 8, 8, 3, '#475569');
      drawPixelCircle(ctx, cx, cy, 4, '#0f172a');
      drawPixelCircle(ctx, cx, cy, 2, '#38bdf8');
      px(ctx, cx + 6, cy - 3, beat > 0.35 ? '#ffffff' : '#facc15');
      break;
    }

    case 'lantern': {
      const y = cy + bob * 2;
      const glow = 0.75 + Math.sin(t * 7) * 0.15;
      drawPixelLightHalo(ctx, cx, y, haloR + 4, '#fb923c', 0.65 * glow);
      rect(ctx, cx - 5, y - 7, 10, 13, '#f97316', glow);
      rect(ctx, cx - 3, y - 5, 6, 9, '#fef08a', glow);
      rect(ctx, cx - 3, y + 6, 6, 2, '#78350f');
      break;
    }

    case 'bicycle': {
      drawPixelLightHalo(ctx, cx, cy, haloR, p.lightGlow, 0.25);
      drawPixelCircle(ctx, cx - 8, cy + 4, 5, '#cbd5e1');
      drawPixelCircle(ctx, cx - 8, cy + 4, 3, '#0f172a');
      drawPixelCircle(ctx, cx + 8, cy + 4, 5, '#cbd5e1');
      drawPixelCircle(ctx, cx + 8, cy + 4, 3, '#0f172a');
      rect(ctx, cx - 8, cy + 3, 16, 1, p.accent);
      rect(ctx, cx - 2, cy - 2, 10, 1, p.accent);
      rect(ctx, cx - 3, cy - 4, 3, 2, '#78350f');
      rect(ctx, cx + 6, cy - 5, 3, 2, '#e2e8f0');
      break;
    }

    case 'flower': {
      const sway = Math.round(Math.sin(t * 2.5) * (1 + wind * 2));
      drawPixelLightHalo(ctx, cx + sway, cy - 4, haloR, '#fb7185', 0.4);
      rect(ctx, cx, cy, 1, 9, '#22c55e');
      rect(ctx, cx + 1, cy + 4, 3, 2, '#16a34a');
      const fx = cx + sway;
      const fy = cy - 4;
      rect(ctx, fx - 3, fy - 1, 7, 3, '#f43f5e');
      rect(ctx, fx - 1, fy - 3, 3, 7, '#f43f5e');
      rect(ctx, fx - 1, fy - 1, 3, 3, '#fde047');
      break;
    }

    case 'paper_plane': {
      const glideX = cx - 24 + ((localT * 18) % 48);
      const glideY = cy + Math.round(Math.sin(t * 3) * 3);
      drawPixelLightHalo(ctx, glideX, glideY, 9, '#f8fafc', 0.38);
      rect(ctx, glideX - 6, glideY, 12, 2, '#f8fafc');
      rect(ctx, glideX - 4, glideY - 2, 8, 2, '#e2e8f0');
      rect(ctx, glideX - 2, glideY + 2, 6, 2, '#94a3b8');
      break;
    }

    case 'vinyl_record': {
      drawPixelLightHalo(ctx, cx, cy, haloR + 2, p.accent, 0.42 + beat * 0.2);
      drawPixelCircle(ctx, cx, cy, 8, '#0f172a');
      drawPixelCircle(ctx, cx, cy, 6, '#1e293b');
      drawPixelCircle(ctx, cx, cy, 3, p.accent);
      px(ctx, cx, cy, '#f8fafc');
      // Spinning highlight glint
      const gx = cx + Math.round(Math.cos(t * 5) * 5);
      const gy = cy + Math.round(Math.sin(t * 5) * 5);
      px(ctx, gx, gy, '#e2e8f0', 0.85);
      break;
    }

    case 'moon': {
      drawPixelLightHalo(ctx, cx, cy, haloR + 6, '#fef08a', 0.55);
      drawPixelCircle(ctx, cx, cy, 8, '#fef9c3');
      drawPixelCircle(ctx, cx + 3, cy - 2, 6, p.skyTop);
      break;
    }

    case 'candle': {
      const flicker = Math.sin(t * 18) > 0 ? 1 : 0;
      drawPixelLightHalo(ctx, cx, cy - 6, haloR + 4, '#fbbf24', 0.65);
      rect(ctx, cx - 2, cy - 2, 5, 9, '#fef3c7');
      rect(ctx, cx - 3, cy + 7, 7, 2, '#78350f');
      rect(ctx, cx, cy - 6 - flicker, 2, 4 + flicker, '#f97316');
      px(ctx, cx, cy - 4, '#fef08a');
      break;
    }

    case 'motorcycle': {
      drawPixelMotorcycle(ctx, cx, cy + 8, t, p.accent, beat, 1, true);
      break;
    }

    case 'car': {
      drawPixelCar(ctx, cx, cy + 10, t, p.accent, beat, 1, false);
      break;
    }
  }
}

/**
 * Renders a crisp pixel motorcycle with spinning spoke glints, headlight beam, and exhaust smoke.
 * (cx, groundY) is centered under the bike at ground baseline.
 */
export function drawPixelMotorcycle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  t: number,
  bodyColor = '#ef4444',
  beat = 0,
  facing: 1 | -1 = 1,
  moving = true,
  tipped = false
): void {
  const bx = Math.round(cx);
  const by = Math.round(groundY);
  const vib = moving ? Math.round(Math.sin(t * 28) * 0.6) : 0;

  if (tipped) {
    // Knocked-over motorcycle lying on the road
    rect(ctx, bx - 16, by - 5, 32, 2, '#000000', 0.35);
    drawPixelCircle(ctx, bx - 11, by - 5, 6, '#1e293b');
    drawPixelCircle(ctx, bx - 11, by - 5, 3, '#94a3b8');
    drawPixelCircle(ctx, bx + 11, by - 6, 6, '#1e293b');
    drawPixelCircle(ctx, bx + 11, by - 6, 3, '#94a3b8');
    rect(ctx, bx - 12, by - 12, 22, 6, bodyColor);
    rect(ctx, bx - 6, by - 14, 10, 3, '#0f172a');
    return;
  }

  // Ground shadow
  rect(ctx, bx - 18, by, 36, 2, '#000000', 0.35);

  // Rear & Front wheels
  const wheelY = by - 6;
  const rx = bx - facing * 12;
  const fx = bx + facing * 13;
  for (const wx of [rx, fx]) {
    drawPixelCircle(ctx, wx, wheelY, 6, '#0f172a');
    drawPixelCircle(ctx, wx, wheelY, 3, '#94a3b8');
    if (moving) {
      const ang = t * 18;
      px(ctx, wx + Math.round(Math.cos(ang) * 2), wheelY + Math.round(Math.sin(ang) * 2), '#f8fafc');
    }
  }

  // Exhaust pipe + smoke puffs
  const exX = bx - facing * 17;
  rect(ctx, Math.min(exX, bx - facing * 6), by - 9 + vib, 12, 3, '#64748b');
  if (moving) {
    for (let s = 0; s < 3; s++) {
      const ph = (t * 2.4 + s * 0.33) % 1;
      const sx = exX - facing * Math.round(ph * 18);
      const sy = by - 10 - Math.round(ph * 7);
      drawPixelCircle(ctx, sx, sy, Math.max(1, 3 - Math.floor(ph * 2)), '#cbd5e1', (1 - ph) * 0.65);
    }
  }

  // Engine & Frame + Red Fuel Tank & Saddle
  rect(ctx, bx - 7, by - 13 + vib, 14, 6, '#334155');
  rect(ctx, bx - 11, by - 16 + vib, 11, 4, '#1e293b'); // seat
  rect(ctx, bx + (facing === 1 ? -1 : -10), by - 18 + vib, 11, 5, bodyColor); // fuel tank
  // Front fork + handlebars + glowing headlight
  rect(ctx, bx + facing * 8, by - 22 + vib, 3, 15, '#94a3b8');
  rect(ctx, bx + facing * 6, by - 23 + vib, 6, 2, '#0f172a');
  const headX = bx + facing * 12;
  const headY = by - 18 + vib;
  rect(ctx, headX, headY, 3, 4, '#fef08a');
  drawPixelLightHalo(ctx, headX + facing * 2, headY + 2, 12 + beat * 4, '#fef08a', 0.55);
}

/**
 * Renders a detailed dark metallic pixel sedan (e.g. BMW) with windows,
 * gold emblem, glowing headlights/taillights, and optional tire brake dust.
 */
export function drawPixelCar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  t: number,
  accentColor = '#38bdf8',
  beat = 0,
  facing: 1 | -1 = -1,
  brakingDust = true
): void {
  const bx = Math.round(cx);
  const by = Math.round(groundY);
  const vib = Math.round(Math.sin(t * 20) * 0.4);

  // Road shadow
  rect(ctx, bx - 38, by, 76, 2, '#000000', 0.45);

  // Roof & Cabin + Tinted Windows
  rect(ctx, bx - 19, by - 31 + vib, 38, 12, '#1e293b');
  rect(ctx, bx - 15, by - 29 + vib, 14, 9, '#0f172a');
  rect(ctx, bx + 2, by - 29 + vib, 14, 9, '#0f172a');
  // Window highlight reflection
  rect(ctx, bx - 13, by - 28 + vib, 2, 7, '#64748b', 0.55);
  rect(ctx, bx + 4, by - 28 + vib, 2, 7, '#64748b', 0.55);

  // Long Sedan Body
  rect(ctx, bx - 36, by - 19 + vib, 72, 13, '#0f172a');
  rect(ctx, bx - 36, by - 19 + vib, 72, 2, '#475569'); // metallic highlight trim
  rect(ctx, bx - 34, by - 14 + vib, 68, 1, accentColor, 0.55);

  // Hood ornament & Headlight / Taillight
  const frontX = facing === 1 ? bx + 33 : bx - 36;
  const rearX = facing === 1 ? bx - 36 : bx + 33;
  rect(ctx, frontX, by - 17 + vib, 3, 4, '#fef08a');
  drawPixelLightHalo(ctx, frontX + 1, by - 15 + vib, 15 + beat * 5, '#fef08a', 0.65);
  rect(ctx, frontX - facing * 4, by - 22 + vib, 2, 3, '#facc15'); // golden hood ornament
  rect(ctx, rearX, by - 17 + vib, 3, 4, '#ef4444');
  drawPixelLightHalo(ctx, rearX + 1, by - 15 + vib, 8, '#ef4444', 0.45);

  // Wheels
  for (const wx of [bx - 21, bx + 21]) {
    drawPixelCircle(ctx, wx, by - 6, 7, '#090d16');
    drawPixelCircle(ctx, wx, by - 6, 4, '#94a3b8');
    drawPixelCircle(ctx, wx, by - 6, 2, '#334155');
  }

  // Screeching dust clouds behind tires
  if (brakingDust) {
    for (let d = 0; d < 4; d++) {
      const ph = (t * 2 + d * 0.25) % 1;
      const dx = bx - facing * (26 + Math.round(ph * 22));
      const dy = by - 3 - Math.round(ph * 6);
      drawPixelCircle(ctx, dx, dy, 4 - Math.floor(ph * 2), '#d6d3d1', (1 - ph) * 0.55);
    }
  }
}

