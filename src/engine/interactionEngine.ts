import type {
  AudioFrameFeatures,
  CustomPixelSprite,
  InteractionType,
  PixelAssetPack,
  SceneProp,
  StoryboardScene,
  WeatherEffectType,
} from '../types/mv';
import {
  PIXEL_H,
  PIXEL_W,
  drawPixelLightHalo,
  px,
  rect,
  seededNoise,
} from './pixelPrimitives';
import { drawSinglePixelProp, resolvePropAnchor } from './pixelProps';
import { drawCustomPixelSprite } from './pixelSpriteRenderer';

/**
 * Renders dynamic weather phenomena (lightning, aurora ribbons, mist bands, sunbeams, starfall)
 * layered cleanly over the procedural environment.
 */
export function renderWeatherOverlay(
  ctx: CanvasRenderingContext2D,
  weather: WeatherEffectType | undefined,
  scene: StoryboardScene,
  t: number,
  audio: AudioFrameFeatures
): void {
  if (!weather || weather === 'clear') return;

  const p = scene.palette;
  const beat = audio.beatPulse;
  const wind = scene.windStrength;

  if (weather === 'aurora_glow') {
    for (let x = 0; x < PIXEL_W; x += 3) {
      const wave = Math.sin(x * 0.04 + t * 1.4) * 10 + Math.cos(x * 0.025 - t * 0.9) * 6;
      const bandH = 14 + Math.round(Math.sin(x * 0.07 + t * 2) * 5 + beat * 4);
      const y = 20 + Math.round(wave);
      rect(ctx, x, y, 2, bandH, '#34d399', 0.14);
      rect(ctx, x, y + 4, 2, Math.max(4, bandH - 6), p.accent, 0.1);
    }
  } else if (weather === 'storm_lightning') {
    // Periodic dramatic lightning flash + jagged bolt
    const cycle = (t * 0.65) % 3.2;
    if (cycle < 0.22) {
      const flashAlpha = (1 - cycle / 0.22) * 0.28;
      rect(ctx, 0, 0, PIXEL_W, PIXEL_H, '#e0f2fe', flashAlpha);
      const boltX = 72 + Math.floor(seededNoise(Math.floor(t)) * 180);
      let curX = boltX;
      for (let y = 4; y < 96; y += 6) {
        const step = seededNoise(y * 13 + Math.floor(t * 2)) > 0.5 ? 3 : -3;
        rect(ctx, curX, y, 2, 6, '#f8fafc', 0.9);
        drawPixelLightHalo(ctx, curX, y, 8, '#7dd3fc', 0.35);
        curX += step;
      }
    }
  } else if (weather === 'fog_mist') {
    for (let layer = 0; layer < 3; layer++) {
      const y = 96 + layer * 16;
      const shift = Math.floor((t * (8 + layer * 4) * (0.4 + wind)) % (PIXEL_W + 80));
      for (let b = -1; b < 5; b++) {
        const mx = b * 90 + shift - 60;
        rect(ctx, mx % (PIXEL_W + 90), y, 76, 6, '#cbd5e1', 0.12);
      }
    }
  } else if (weather === 'sunbeams') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const baseX = 48 + i * 84 + Math.round(Math.sin(t * 0.5 + i) * 6);
      for (let row = 0; row < 120; row += 2) {
        rect(
          ctx,
          baseX - Math.floor(row * 0.45),
          12 + row,
          26,
          2,
          p.lightGlow,
          0.05 + beat * 0.02
        );
      }
    }
    ctx.restore();
  } else if (weather === 'starfall') {
    for (let m = 0; m < 3; m++) {
      const phase = (t * 0.55 + m * 0.37) % 1;
      const mx = 40 + m * 75 + phase * 110;
      const my = 12 + m * 8 + phase * 42;
      for (let k = 0; k < 8; k++) {
        px(ctx, mx - k * 2, my - k, '#fef08a', (1 - k / 8) * (1 - phase * 0.3));
      }
    }
  } else if (weather === 'rain') {
    // Subtle ground mist & puddle sparkle reinforcing rain particles
    for (let r = 0; r < 5; r++) {
      const phase = (t * 1.8 + r * 0.29) % 1;
      const rx = (seededNoise(r * 73) * PIXEL_W) | 0;
      const ry = 134 + ((seededNoise(r * 37) * 30) | 0);
      const rad = Math.floor(phase * 5);
      if (rad > 0) {
        rect(ctx, rx - rad, ry, rad * 2, 1, '#93c5fd', (1 - phase) * 0.35);
      }
    }
  }
}

/**
 * Renders every prop in the scene (custom LLM pixel sprite or built-in procedural prop)
 * with active physical/visual interaction behaviors tying character, prop, weather, and audio beats together.
 */
export function renderInteractiveSceneProps(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  assetPack: PixelAssetPack | undefined,
  charPos: { x: number; y: number; facing: 1 | -1 },
  t: number,
  localT: number,
  sceneProgress: number,
  audio: AudioFrameFeatures,
  hidePropTypes?: Set<'motorcycle' | 'car'>
): void {
  const props = scene.props;
  if (!props || props.length === 0) return;

  const spriteMap = new Map<string, CustomPixelSprite>();
  if (assetPack?.sprites) {
    for (const sp of assetPack.sprites) {
      spriteMap.set(sp.id, sp);
    }
  }

  const slotCounters: Record<string, number> = {
    sky: 0,
    midground: 0,
    foreground: 0,
    character: 0,
  };

  const wornAccessory =
    scene.characterAction !== 'drive_car' ? assetPack?.protagonist?.accessory : undefined;

  for (let idx = 0; idx < Math.min(4, props.length); idx++) {
    const prop = props[idx];
    if (hidePropTypes && (prop.type === 'motorcycle' || prop.type === 'car') && hidePropTypes.has(prop.type)) {
      continue;
    }
    if (
      wornAccessory &&
      wornAccessory !== 'none' &&
      prop.type === wornAccessory &&
      prop.placement === 'character'
    ) {
      continue;
    }
    const slotIdx = slotCounters[prop.placement] ?? 0;
    slotCounters[prop.placement] = slotIdx + 1;

    const anchor = resolvePropAnchor(prop, slotIdx);
    const interaction: InteractionType =
      prop.interaction ??
      scene.interactions?.[idx]?.type ??
      scene.interactions?.[0]?.type ??
      'beat_pulse_emit';

    const dynamicPos = applyInteractionTransform(
      anchor,
      interaction,
      charPos,
      scene,
      t,
      sceneProgress,
      idx
    );

    // Pre-draw interaction cues (ground reflection or wind trail)
    renderPreInteractionFX(ctx, interaction, dynamicPos, charPos, scene, t, audio);

    // Render custom pixel matrix sprite if matched, else procedural prop
    const customSprite = prop.spriteId ? spriteMap.get(prop.spriteId) : undefined;
    if (customSprite) {
      drawCustomPixelSprite(
        ctx,
        customSprite,
        dynamicPos.x,
        dynamicPos.y,
        1,
        1,
        Math.round((10 + audio.beatPulse * 5) * (prop.emphasis || 1))
      );
    } else if (prop.type !== 'custom_sprite') {
      drawSinglePixelProp(
        ctx,
        prop.type,
        dynamicPos.x,
        dynamicPos.y,
        scene,
        t,
        localT,
        audio,
        prop.emphasis || 1
      );
    }

    // Post-draw interaction cues (beat energy sparks, weather splash on prop, orbit dust)
    renderPostInteractionFX(ctx, interaction, dynamicPos, charPos, scene, t, audio);
  }
}

function applyInteractionTransform(
  base: { x: number; y: number },
  interaction: InteractionType,
  charPos: { x: number; y: number; facing: 1 | -1 },
  scene: StoryboardScene,
  t: number,
  sceneProgress: number,
  idx: number
): { x: number; y: number } {
  const wind = scene.windStrength;
  switch (interaction) {
    case 'carry_or_hold':
      return {
        x: Math.round(charPos.x + charPos.facing * (18 + idx * 10)),
        y: Math.round(charPos.y - 22 + Math.sin(t * 3) * 1.4),
      };
    case 'wind_blown':
      return {
        x: Math.round(base.x + Math.sin(t * 1.7 + idx) * (6 + wind * 14)),
        y: Math.round(base.y + Math.cos(t * 2.3 + idx) * (2 + wind * 4)),
      };
    case 'orbit_or_float': {
      const ang = t * 1.4 + idx * 1.9;
      return {
        x: Math.round(charPos.x + Math.cos(ang) * 28),
        y: Math.round(charPos.y - 18 + Math.sin(ang * 1.5) * 7),
      };
    }
    case 'character_approach': {
      const targetX = charPos.x + charPos.facing * 18;
      return {
        x: Math.round(base.x + (targetX - base.x) * Math.min(0.85, sceneProgress * 0.9)),
        y: base.y,
      };
    }
    default:
      return base;
  }
}

function renderPreInteractionFX(
  ctx: CanvasRenderingContext2D,
  interaction: InteractionType,
  pos: { x: number; y: number },
  charPos: { x: number; y: number; facing: 1 | -1 },
  scene: StoryboardScene,
  t: number,
  audio: AudioFrameFeatures
): void {
  const p = scene.palette;
  if (interaction === 'environment_cast') {
    for (let r = 1; r <= 4; r++) {
      const shimmer = Math.round(Math.sin(t * 5 + r) * 2);
      rect(ctx, pos.x - 6 + shimmer, pos.y + 8 + r * 3, 12, 1, p.lightGlow, 0.32 - r * 0.05);
    }
  } else if (interaction === 'wind_blown') {
    for (let w = 1; w <= 4; w++) {
      px(
        ctx,
        pos.x - w * 4,
        pos.y + Math.round(Math.sin(t * 6 + w) * 2),
        p.lightGlow,
        0.55 - w * 0.1
      );
    }
  } else if (interaction === 'carry_or_hold') {
    // Soft golden connection highlight between character hand and held prop
    drawPixelLightHalo(ctx, pos.x, pos.y, 10 + audio.beatPulse * 4, p.lightGlow, 0.35);
    px(ctx, Math.round((charPos.x + pos.x) / 2), pos.y, p.lightGlow, 0.5);
  }
}

function renderPostInteractionFX(
  ctx: CanvasRenderingContext2D,
  interaction: InteractionType,
  pos: { x: number; y: number },
  charPos: { x: number; y: number; facing: 1 | -1 },
  scene: StoryboardScene,
  t: number,
  audio: AudioFrameFeatures
): void {
  const p = scene.palette;
  const beat = audio.beatPulse;

  if (interaction === 'beat_pulse_emit') {
    // Concentric beat-reactive pulse pixel ring + rising note/spark traveling toward character
    const ringPhase = (t * 1.8) % 1;
    const rad = 7 + Math.round(ringPhase * (7 + beat * 6));
    const alpha = (1 - ringPhase) * (0.4 + beat * 0.45);
    rect(ctx, pos.x - rad, pos.y - 1, 2, 2, p.accent, alpha);
    rect(ctx, pos.x + rad - 1, pos.y - 1, 2, 2, p.accent, alpha);
    // Spark drifting from prop toward character
    const travel = (t * 1.2) % 1;
    const sx = Math.round(pos.x + (charPos.x - pos.x) * travel);
    const sy = Math.round(pos.y - Math.sin(travel * Math.PI) * 14);
    px(ctx, sx, sy, p.lightGlow, 0.85 * (1 - travel * 0.5));
  } else if (interaction === 'weather_react') {
    // Raindrops / weather sparks bouncing off prop surface
    for (let i = 0; i < 3; i++) {
      const ph = (t * 2.4 + i * 0.33) % 1;
      const sx = pos.x - 5 + i * 5 + Math.round((ph - 0.5) * 4);
      const sy = pos.y - 7 - Math.round(Math.sin(ph * Math.PI) * 5);
      px(ctx, sx, sy, '#e0f2fe', (1 - ph) * 0.8);
    }
  } else if (interaction === 'orbit_or_float') {
    const ph = (t * 2.2) % 1;
    px(ctx, pos.x + Math.round(Math.cos(t * 5) * 8), pos.y - Math.round(ph * 6), p.lightGlow, 0.7);
  }
}
