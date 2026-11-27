import type {
  AudioFrameFeatures,
  CustomEnvironmentBlueprint,
  PixelAssetPack,
  StoryboardScene,
} from '../types/mv';
import { renderInteractiveSceneProps, renderWeatherOverlay } from './interactionEngine';
import {
  PIXEL_H,
  PIXEL_W,
  drawFastDitheredSky,
  drawPixelCircle,
  drawPixelLightHalo,
  px,
  rect,
  seededNoise,
} from './pixelPrimitives';
import { renderSceneLandmark, stageSceneChoreography } from './storyStaging';
import { lerpColor } from './timelineMath';

/**
 * Renders an entire narrative pixel-art scene onto a 320x180 buffer:
 * 1) Custom/Archetype sky + horizon + ground plane
 * 2) Story landmark (village huts, snack stall, melon patch, guard tower, crosswalk, mirror)
 * 3) Dynamic character/vehicle/companion choreography with facial expressions & comic emote bubbles
 * 4) Weather phenomena + Beat-coupled interactive pixel props
 */
export function renderPixelScene(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  globalTime: number,
  localTime: number,
  sceneProgress: number,
  audio: AudioFrameFeatures,
  assetPack?: PixelAssetPack
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, PIXEL_W, PIXEL_H);

  const p = scene.palette;
  const beat = audio.beatPulse;
  const energy = audio.energy;
  const drift = scene.cameraDrift * localTime * 8;

  const customEnv = scene.environmentId
    ? assetPack?.environments?.find((env) => env.id === scene.environmentId)
    : undefined;

  let groundY = 142;

  if (customEnv) {
    groundY = renderCustomEnvironmentBackdrop(
      ctx,
      customEnv,
      scene,
      globalTime,
      drift,
      beat,
      energy
    );
  } else {
    switch (scene.archetype) {
      case 'rainy_street':
        groundY = renderRainyStreetBackdrop(ctx, scene, globalTime, drift, beat, energy);
        break;
      case 'train_platform':
        groundY = renderTrainPlatformBackdrop(ctx, scene, globalTime, localTime, drift, beat, energy);
        break;
      case 'rooftop_dusk':
        groundY = renderRooftopDuskBackdrop(ctx, scene, globalTime, localTime, drift, beat);
        break;
      case 'starry_hill':
        groundY = renderStarryHillBackdrop(ctx, scene, globalTime, localTime, drift, beat, energy);
        break;
      case 'ocean_pier':
        groundY = renderOceanPierBackdrop(ctx, scene, globalTime, drift, beat);
        break;
      case 'memory_room':
        groundY = renderMemoryRoomBackdrop(ctx, scene, globalTime, beat, energy);
        break;
      default:
        drawFastDitheredSky(ctx, p.skyTop, p.skyBottom, PIXEL_H);
    }
  }

  // Narrative landmark stage layer (behind characters)
  renderSceneLandmark(ctx, scene.sceneLandmark, scene, groundY - 12, globalTime, sceneProgress, beat);

  // Expressive scale=2 characters, companions, vehicles & emote bubbles
  const staged = stageSceneChoreography(
    ctx,
    scene,
    groundY,
    globalTime,
    localTime,
    sceneProgress,
    beat,
    assetPack?.protagonist,
    assetPack?.companion
  );

  // Dynamic weather coupling layer
  renderWeatherOverlay(ctx, scene.weatherEffect, scene, globalTime, audio);

  // Render concrete props & custom 16x16 pixel sprites with interactive coupling
  renderInteractiveSceneProps(
    ctx,
    scene,
    assetPack,
    staged.charPos,
    globalTime,
    localTime,
    sceneProgress,
    audio,
    staged.hidePropTypes
  );
}

function renderCustomEnvironmentBackdrop(
  ctx: CanvasRenderingContext2D,
  env: CustomEnvironmentBlueprint,
  scene: StoryboardScene,
  t: number,
  drift: number,
  beat: number,
  energy: number
): number {
  const skyTop = env.skyTop || scene.palette.skyTop;
  const skyBottom = env.skyBottom || scene.palette.skyBottom;
  const farCol = env.farColor || scene.palette.farLayer;
  const midCol = env.midColor || scene.palette.midLayer;
  const groundCol = env.groundColor || scene.palette.ground;
  const accent = env.accentColor || scene.palette.accent;
  const glow = env.glowColor || scene.palette.lightGlow;

  const horizonY =
    env.horizonStyle === 'ocean_horizon'
      ? 106
      : env.horizonStyle === 'station_canopy'
        ? 122
        : 126;

  if (env.horizonStyle === 'warm_window') {
    // Interior sanctuary with custom framed sky window
    rect(ctx, 0, 0, PIXEL_W, PIXEL_H, farCol);
    for (let x = 0; x < PIXEL_W; x += 16) {
      rect(ctx, x, 0, 1, 134, midCol, 0.45);
    }
    const wx = 128;
    const wy = 22;
    const ww = 98;
    const wh = 78;
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, wy, ww, wh);
    ctx.clip();
    drawFastDitheredSky(ctx, skyTop, skyBottom, wy + wh, 6);
    renderCelestialElement(ctx, env.celestial, t, beat, skyTop, glow, accent, wx + 66, wy + 26);
    ctx.restore();
    rect(ctx, wx - 2, wy - 2, ww + 4, 2, '#44403c');
    rect(ctx, wx - 2, wy + wh, ww + 4, 3, '#57534e');
    rect(ctx, wx - 2, wy, 2, wh, '#44403c');
    rect(ctx, wx + ww, wy, 2, wh, '#44403c');
    rect(ctx, wx + ww / 2, wy, 2, wh, '#44403c');
    rect(ctx, wx, wy + wh / 2, ww, 2, '#44403c');

    rect(ctx, 0, 134, PIXEL_W, PIXEL_H - 134, groundCol);
    rect(ctx, 0, 134, PIXEL_W, 2, '#44403c');
    // Warm side lamp
    rect(ctx, 64, 114, 52, 4, '#57534e');
    rect(ctx, 88, 100, 2, 14, '#78716c');
    rect(ctx, 84, 96, 10, 4, accent);
    drawPixelLightHalo(ctx, 89, 100, 22 + beat * 6, glow, 0.72 + energy * 0.2);

    return 140;
  }

  // Exterior Sky & Celestial
  drawFastDitheredSky(ctx, skyTop, skyBottom, horizonY, 7);
  renderCelestialElement(ctx, env.celestial, t, beat, skyTop, glow, accent, 242, 44);

  // Custom Horizon Architecture / Nature Layers
  if (env.horizonStyle === 'city_neon') {
    const farShift = Math.floor(drift * 0.25);
    for (let i = -1; i < 12; i++) {
      const bw = 26 + Math.floor(seededNoise(i * 11) * 18);
      const bh = 36 + Math.floor(seededNoise(i * 7 + 3) * 44);
      const bx = ((i * 34 - farShift) % (PIXEL_W + 64)) - 32;
      rect(ctx, bx, horizonY - bh, bw, bh, farCol);
      for (let wy = horizonY - bh + 5; wy < horizonY - 8; wy += 7) {
        for (let wx = bx + 4; wx < bx + bw - 4; wx += 6) {
          if (seededNoise(wx * 3 + wy * 7) > 0.58) {
            rect(ctx, wx, wy, 2, 3, glow, 0.45);
          }
        }
      }
    }
    const midShift = Math.floor(drift * 0.6);
    for (let i = -1; i < 8; i++) {
      const bx = ((i * 54 - midShift) % (PIXEL_W + 108)) - 54;
      const bh = 58 + Math.floor(seededNoise(i * 17) * 28);
      rect(ctx, bx, horizonY - bh, 44, bh, midCol);
      if (i % 2 === 0) {
        const flicker = Math.sin(t * 12 + i) > -0.8 ? 1 : 0.35;
        rect(ctx, bx + 36, horizonY - 46, 5, 16, accent, flicker);
        drawPixelLightHalo(ctx, bx + 38, horizonY - 38, 12, accent, 0.45 * flicker);
      }
    }
  } else if (env.horizonStyle === 'pine_mountains' || env.horizonStyle === 'forest_ruins') {
    for (let x = 0; x < PIXEL_W; x++) {
      const ridge1 = 18 * Math.sin((x + drift * 0.15) * 0.022) + 24;
      rect(ctx, x, horizonY - ridge1, 1, ridge1 + 10, farCol);
      const ridge2 = 12 * Math.cos((x + drift * 0.35) * 0.036) + 14;
      rect(ctx, x, horizonY + 8 - ridge2, 1, ridge2 + 16, midCol);
    }
    if (env.horizonStyle === 'forest_ruins') {
      // Ancient stone arches & lantern pillars
      for (let i = 0; i < 3; i++) {
        const rx = 56 + i * 98 - Math.floor(drift * 0.25);
        rect(ctx, rx, horizonY - 40, 6, 40, midCol);
        rect(ctx, rx + 20, horizonY - 36, 6, 36, midCol);
        rect(ctx, rx - 2, horizonY - 42, 30, 4, farCol);
        drawPixelLightHalo(ctx, rx + 13, horizonY - 26, 12 + beat * 4, glow, 0.4);
      }
    }
  } else if (env.horizonStyle === 'ocean_horizon') {
    rect(ctx, 0, horizonY, PIXEL_W, PIXEL_H - horizonY, farCol);
    for (let y = horizonY; y < PIXEL_H; y += 2) {
      const depth = (y - horizonY) / (PIXEL_H - horizonY);
      const waveCol = lerpColor(midCol, glow, 0.2);
      const shift = Math.sin(t * 2.5 + y * 0.35) * (3 + depth * 4);
      for (let x = ((y * 13) % 24) + shift; x < PIXEL_W; x += 26) {
        rect(ctx, x, y, 8 + depth * 6, 1, waveCol, 0.45);
      }
    }
  } else if (env.horizonStyle === 'rooftop_wires') {
    const skyShift = Math.floor(drift * 0.12);
    for (let i = 0; i < 18; i++) {
      const bx = i * 20 - (skyShift % 20);
      const bh = 22 + Math.floor(seededNoise(i * 13) * 46);
      rect(ctx, bx, horizonY - bh, 18, bh, farCol);
      if (bh > 50 && Math.sin(t * 4 + i) > 0) {
        px(ctx, bx + 9, horizonY - bh - 2, '#ef4444');
      }
    }
    rect(ctx, 0, horizonY - 12, PIXEL_W, 2, '#52525b');
    for (let rx = 10; rx < PIXEL_W; rx += 22) {
      rect(ctx, rx, horizonY - 12, 2, 12, '#3f3f46');
    }
    for (let x = 0; x < PIXEL_W; x += 2) {
      const sag =
        Math.sin((x / PIXEL_W) * Math.PI) * 11 +
        Math.sin(t * 2 + x * 0.05) * scene.windStrength * 1.5;
      px(ctx, x, 16 + sag, '#18181b', 0.75);
    }
  } else if (env.horizonStyle === 'station_canopy') {
    rect(ctx, 0, 26, PIXEL_W, 8, '#1e293b');
    rect(ctx, 0, 34, PIXEL_W, 2, accent, 0.65);
    for (let i = 0; i < 4; i++) {
      const pxPos = 48 + i * 78 - Math.floor(drift * 0.15);
      rect(ctx, pxPos, 34, 4, horizonY - 34, midCol);
      rect(ctx, pxPos - 4, 43, 12, 2, glow);
      drawPixelLightHalo(ctx, pxPos + 2, 46, 22 + beat * 5, glow, 0.65 + energy * 0.2);
    }
  }

  // Ground Plane
  const groundTop = env.horizonStyle === 'ocean_horizon' ? 142 : horizonY;
  if (env.horizonStyle === 'ocean_horizon') {
    rect(ctx, 0, groundTop, 184, 6, groundCol);
    for (let pX = 16; pX < 180; pX += 28) {
      rect(ctx, pX, groundTop + 6, 4, PIXEL_H - groundTop - 6, '#1c1917');
    }
  } else {
    rect(ctx, 0, groundTop, PIXEL_W, PIXEL_H - groundTop, groundCol);
    rect(ctx, 0, groundTop, PIXEL_W, 2, accent, 0.45);
  }

  // Reflective Wet/Ice Ground Sheen
  if (env.reflectiveGround && env.horizonStyle !== 'ocean_horizon') {
    for (let i = 0; i < 4; i++) {
      const lx = 44 + i * 78;
      for (let ry = groundTop + 4; ry < PIXEL_H - 4; ry += 3) {
        const shimmer = Math.sin(t * 5 + ry * 0.7 + i) * 2;
        rect(ctx, lx - 3 + shimmer, ry, 8, 1, glow, 0.22);
      }
    }
  }

  return env.horizonStyle === 'ocean_horizon' ? 142 : groundTop + 16;
}

function renderCelestialElement(
  ctx: CanvasRenderingContext2D,
  celestial: CustomEnvironmentBlueprint['celestial'],
  t: number,
  beat: number,
  skyTop: string,
  glow: string,
  accent: string,
  cx: number,
  cy: number
): void {
  if (celestial === 'none') return;

  if (celestial === 'stars' || celestial === 'aurora' || celestial === 'crescent_moon') {
    for (let i = 0; i < 42; i++) {
      const sx = (seededNoise(i * 19 + 3) * PIXEL_W) | 0;
      const sy = (seededNoise(i * 23 + 7) * 86) | 0;
      const tw = 0.25 + 0.75 * Math.abs(Math.sin(t * 2.5 + i));
      px(ctx, sx, sy, i % 4 === 0 ? glow : '#f8fafc', tw);
    }
  }

  if (celestial === 'sun') {
    drawPixelLightHalo(ctx, cx, cy + 20, 30 + beat * 8, glow, 0.75);
    drawPixelCircle(ctx, cx, cy + 20, 13, glow);
    rect(ctx, cx - 14, cy + 24, 28, 1, skyTop);
    rect(ctx, cx - 14, cy + 28, 28, 2, skyTop);
  } else if (celestial === 'full_moon') {
    drawPixelLightHalo(ctx, cx, cy, 24 + beat * 5, glow, 0.6);
    drawPixelCircle(ctx, cx, cy, 10, '#fef9c3');
  } else if (celestial === 'crescent_moon') {
    drawPixelLightHalo(ctx, cx, cy, 22, glow, 0.55);
    drawPixelCircle(ctx, cx, cy, 9, '#fef9c3');
    drawPixelCircle(ctx, cx + 3, cy - 2, 7, skyTop);
  } else if (celestial === 'aurora') {
    for (let x = 0; x < PIXEL_W; x += 3) {
      const wave = Math.sin(x * 0.04 + t * 1.2) * 8;
      rect(ctx, x, 18 + Math.round(wave), 2, 12, '#34d399', 0.22);
      rect(ctx, x, 22 + Math.round(wave), 2, 6, accent, 0.16);
    }
  } else if (celestial === 'storm_cloud') {
    for (let c = 0; c < 4; c++) {
      const cloudX = ((c * 88 + t * 8) % (PIXEL_W + 70)) - 35;
      const cloudY = 16 + (c % 2) * 10;
      rect(ctx, cloudX, cloudY, 44, 10, '#1e293b', 0.85);
      rect(ctx, cloudX + 8, cloudY - 4, 28, 5, '#334155', 0.85);
    }
  }
}

function renderRainyStreetBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  t: number,
  drift: number,
  beat: number,
  energy: number
): number {
  const p = scene.palette;
  const horizonY = 128;

  drawFastDitheredSky(ctx, p.skyTop, p.skyBottom, horizonY, 6);

  const farOffset = Math.floor(drift * 0.25);
  for (let i = -1; i < 12; i++) {
    const bw = 28 + Math.floor(seededNoise(i * 11) * 18);
    const bh = 38 + Math.floor(seededNoise(i * 7 + 3) * 44);
    const bx = ((i * 34 - farOffset) % (PIXEL_W + 64)) - 32;
    rect(ctx, bx, horizonY - bh, bw, bh, p.farLayer);
    for (let wy = horizonY - bh + 5; wy < horizonY - 8; wy += 7) {
      for (let wx = bx + 4; wx < bx + bw - 4; wx += 6) {
        if (seededNoise(wx * 3 + wy * 7) > 0.58) {
          rect(ctx, wx, wy, 2, 3, p.lightGlow, 0.45);
        }
      }
    }
  }

  const midOffset = Math.floor(drift * 0.65);
  for (let i = -1; i < 8; i++) {
    const bx = ((i * 54 - midOffset) % (PIXEL_W + 108)) - 54;
    const bh = 68 + Math.floor(seededNoise(i * 17) * 28);
    rect(ctx, bx, horizonY - bh, 46, bh, p.midLayer);
    rect(ctx, bx + 2, horizonY - 26, 42, 4, p.accent, 0.8);
    rect(ctx, bx + 6, horizonY - 20, 34, 16, '#090d16');
    rect(ctx, bx + 8, horizonY - 18, 30, 12, p.lightGlow, 0.25 + beat * 0.15);

    if (i % 2 === 0) {
      const flicker = Math.sin(t * 14 + i) > -0.82 ? 1 : 0.35;
      rect(ctx, bx + 38, horizonY - 52, 6, 18, p.accent, flicker);
      drawPixelLightHalo(ctx, bx + 41, horizonY - 43, 14, p.accent, 0.45 * flicker);
    }
  }

  rect(ctx, 0, horizonY, PIXEL_W, PIXEL_H - horizonY, p.ground);
  rect(ctx, 0, horizonY, PIXEL_W, 2, '#334155');

  const lampSpan = 96;
  const lampOffset = Math.floor(drift * 0.9);
  for (let i = -1; i < 5; i++) {
    const lx = ((i * lampSpan - lampOffset) % (PIXEL_W + lampSpan)) - 20;
    rect(ctx, lx, horizonY - 56, 2, 56, '#475569');
    rect(ctx, lx - 2, horizonY - 56, 6, 2, '#64748b');
    rect(ctx, lx - 1, horizonY - 54, 4, 2, p.lightGlow);
    drawPixelLightHalo(
      ctx,
      lx + 1,
      horizonY - 52,
      20 + beat * 6,
      p.lightGlow,
      0.7 + energy * 0.25
    );
    for (let ry = horizonY + 4; ry < PIXEL_H - 4; ry += 3) {
      const shimmer = Math.sin(t * 5 + ry * 0.7 + i) * 2;
      rect(ctx, lx - 3 + shimmer, ry, 8, 1, p.lightGlow, 0.22);
    }
  }

  for (let r = 0; r < 6; r++) {
    const phase = (t * 1.3 + r * 0.37) % 1;
    const rx = (seededNoise(r * 41) * PIXEL_W) | 0;
    const ry = horizonY + 8 + ((seededNoise(r * 59) * (PIXEL_H - horizonY - 14)) | 0);
    const rad = Math.floor(phase * 7);
    if (rad > 0) {
      const alpha = (1 - phase) * 0.45;
      rect(ctx, rx - rad, ry, rad * 2, 1, '#93c5fd', alpha);
    }
  }

  return horizonY + 14;
}

function renderTrainPlatformBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  t: number,
  localT: number,
  drift: number,
  beat: number,
  energy: number
): number {
  const p = scene.palette;
  const trackY = 122;
  const platformY = 136;

  drawFastDitheredSky(ctx, p.skyTop, p.skyBottom, trackY, 6);

  rect(ctx, 0, trackY - 22, PIXEL_W, 22, p.farLayer);
  for (let x = 6; x < PIXEL_W; x += 9) {
    const h = 4 + Math.floor(seededNoise(x * 3) * 14);
    rect(ctx, x, trackY - h, 6, h, p.midLayer);
    if (seededNoise(x * 7) > 0.5) {
      px(ctx, x + 2, trackY - h + 2, p.lightGlow, 0.55);
    }
  }

  rect(ctx, 0, 26, PIXEL_W, 8, '#1e293b');
  rect(ctx, 0, 34, PIXEL_W, 2, p.accent, 0.65);

  const trainCycle = (localT * 0.22) % 1.4;
  const trainX = PIXEL_W + 40 - trainCycle * (PIXEL_W + 260);
  if (trainX > -220 && trainX < PIXEL_W + 40) {
    drawPixelLightHalo(ctx, trainX - 6, trackY - 12, 34, '#fef08a', 0.65);
    for (let c = 0; c < 3; c++) {
      const cx = trainX + c * 74;
      rect(ctx, cx, trackY - 24, 70, 22, '#334155');
      rect(ctx, cx, trackY - 8, 70, 2, p.accent);
      for (let w = 0; w < 5; w++) {
        rect(ctx, cx + 6 + w * 12, trackY - 19, 8, 7, p.lightGlow, 0.9);
      }
      drawPixelLightHalo(ctx, cx + 35, trackY - 15, 22, p.lightGlow, 0.3);
    }
  }

  rect(ctx, 0, trackY, PIXEL_W, 14, '#0f172a');
  rect(ctx, 0, platformY, PIXEL_W, PIXEL_H - platformY, p.ground);
  rect(ctx, 0, platformY, PIXEL_W, 2, '#facc15', 0.85);

  for (let i = 0; i < 4; i++) {
    const pxPos = 48 + i * 78 - Math.floor(drift * 0.15);
    rect(ctx, pxPos, 34, 4, platformY - 34, '#334155');
    rect(ctx, pxPos - 6, 42, 16, 3, '#475569');
    rect(ctx, pxPos - 4, 45, 12, 2, p.lightGlow);
    drawPixelLightHalo(ctx, pxPos + 2, 47, 24 + beat * 6, p.lightGlow, 0.65 + energy * 0.2);
  }

  const clockX = 160;
  const clockY = 48;
  drawPixelCircle(ctx, clockX, clockY, 7, '#f8fafc');
  drawPixelCircle(ctx, clockX, clockY, 5, '#0f172a');
  px(ctx, clockX, clockY, p.accent);
  rect(ctx, clockX, clockY - 3, 1, 3, '#f8fafc');
  rect(ctx, clockX, clockY, Math.round(Math.cos(t * 2) * 3), 1, p.accent);

  rect(ctx, 88, platformY + 6, 34, 3, '#78350f');
  rect(ctx, 92, platformY + 9, 2, 5, '#451a03');
  rect(ctx, 116, platformY + 9, 2, 5, '#451a03');

  return platformY + 15;
}

function renderRooftopDuskBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  t: number,
  localT: number,
  drift: number,
  beat: number
): number {
  const p = scene.palette;
  const horizonY = 112;

  drawFastDitheredSky(ctx, p.skyTop, p.skyBottom, horizonY, 8);

  const sunX = 216;
  const sunY = 88 + Math.sin(localT * 0.2) * 3;
  drawPixelLightHalo(ctx, sunX, sunY, 34 + beat * 8, p.lightGlow, 0.75);
  drawPixelCircle(ctx, sunX, sunY, 14, p.lightGlow);
  rect(ctx, sunX - 15, sunY + 4, 30, 1, p.skyBottom);
  rect(ctx, sunX - 15, sunY + 8, 30, 2, p.skyBottom);

  for (let i = 0; i < 24; i++) {
    const sx = (seededNoise(i * 19) * PIXEL_W) | 0;
    const sy = (seededNoise(i * 29) * 52) | 0;
    const blink = Math.sin(t * 3 + i) > 0.1 ? 0.85 : 0.25;
    px(ctx, sx, sy, '#fef3c7', blink);
  }

  const skyShift = Math.floor(drift * 0.12);
  for (let i = 0; i < 18; i++) {
    const bx = i * 20 - (skyShift % 20);
    const bh = 22 + Math.floor(seededNoise(i * 13) * 48);
    rect(ctx, bx, horizonY - bh, 18, bh, p.farLayer);
    if (bh > 52 && Math.sin(t * 4 + i) > 0) {
      px(ctx, bx + 9, horizonY - bh - 2, '#ef4444');
      drawPixelLightHalo(ctx, bx + 9, horizonY - bh - 2, 4, '#ef4444', 0.6);
    }
    for (let wy = horizonY - bh + 4; wy < horizonY - 4; wy += 5) {
      for (let wx = bx + 3; wx < bx + 15; wx += 4) {
        if (seededNoise(wx * 5 + wy * 9) > 0.65) {
          rect(ctx, wx, wy, 2, 2, p.lightGlow, 0.6);
        }
      }
    }
  }

  const roofY = 128;
  rect(ctx, 0, roofY, PIXEL_W, PIXEL_H - roofY, p.ground);
  rect(ctx, 0, roofY, PIXEL_W, 4, '#27272a');

  rect(ctx, 0, roofY - 14, PIXEL_W, 2, '#52525b');
  for (let rx = 10; rx < PIXEL_W; rx += 22) {
    rect(ctx, rx, roofY - 14, 2, 14, '#3f3f46');
  }

  rect(ctx, 22, roofY - 46, 26, 22, p.midLayer);
  rect(ctx, 26, roofY - 24, 3, 24, '#3f3f46');
  rect(ctx, 41, roofY - 24, 3, 24, '#3f3f46');
  rect(ctx, 34, roofY - 62, 1, 16, '#71717a');
  if (Math.sin(t * 5) > 0) {
    px(ctx, 34, roofY - 63, p.accent);
  }

  for (let x = 0; x < PIXEL_W; x += 2) {
    const sag =
      Math.sin((x / PIXEL_W) * Math.PI) * 12 +
      Math.sin(t * 2 + x * 0.05) * scene.windStrength * 1.5;
    px(ctx, x, 16 + sag, '#18181b', 0.75);
  }

  return roofY + 18;
}

function renderStarryHillBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  t: number,
  localT: number,
  drift: number,
  beat: number,
  energy: number
): number {
  const p = scene.palette;
  const hillBaseY = 122;

  drawFastDitheredSky(ctx, p.skyTop, p.skyBottom, hillBaseY, 7);

  for (let i = 0; i < 65; i++) {
    const sx = (seededNoise(i * 17 + 3) * PIXEL_W) | 0;
    const sy = (seededNoise(i * 23 + 9) * (hillBaseY - 14)) | 0;
    const tw = 0.25 + 0.75 * Math.abs(Math.sin(t * 2.4 + i));
    px(ctx, sx, sy, i % 5 === 0 ? p.lightGlow : '#f8fafc', tw);
  }

  const meteorPhase = (localT * 0.35) % 1;
  if (meteorPhase < 0.35) {
    const mp = meteorPhase / 0.35;
    const mx = 60 + mp * 140;
    const my = 18 + mp * 44;
    for (let k = 0; k < 10; k++) {
      px(ctx, mx - k * 2, my - k * 0.7, '#fef08a', (1 - k / 10) * (1 - mp));
    }
  }

  drawPixelLightHalo(ctx, 250, 38, 22, '#fef08a', 0.6);
  drawPixelCircle(ctx, 250, 38, 9, '#fef9c3');
  drawPixelCircle(ctx, 253, 36, 7, p.skyTop);

  for (let x = 0; x < PIXEL_W; x++) {
    const hFar = 16 * Math.sin((x + drift * 0.2) * 0.02) + 18;
    rect(ctx, x, hillBaseY - hFar, 1, hFar + 20, p.farLayer);

    const hMid = 12 * Math.cos((x + drift * 0.4) * 0.03) + 12;
    rect(ctx, x, hillBaseY + 10 - hMid, 1, hMid + 50, p.midLayer);
  }

  rect(ctx, 0, 140, PIXEL_W, PIXEL_H - 140, p.ground);

  const fireX = 192;
  const fireY = 148;
  drawPixelLightHalo(ctx, fireX, fireY - 4, 24 + beat * 8, p.accent, 0.75 + energy * 0.2);
  rect(ctx, fireX - 4, fireY, 8, 2, '#78350f');
  const flameH = 4 + Math.round(Math.sin(t * 14) * 2);
  rect(ctx, fireX - 2, fireY - flameH, 4, flameH, p.accent);
  rect(ctx, fireX - 1, fireY - flameH + 2, 2, Math.max(1, flameH - 2), '#fef08a');

  return 148;
}

function renderOceanPierBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  t: number,
  drift: number,
  beat: number
): number {
  const p = scene.palette;
  const seaY = 104;

  drawFastDitheredSky(ctx, p.skyTop, p.skyBottom, seaY, 7);

  for (let c = 0; c < 4; c++) {
    const cx = ((c * 95 + t * 5) % (PIXEL_W + 60)) - 30;
    const cy = 22 + (c % 2) * 14;
    rect(ctx, cx, cy, 28, 4, '#e0f2fe', 0.35);
    rect(ctx, cx + 6, cy - 3, 16, 3, '#e0f2fe', 0.35);
  }

  const lhX = 258;
  rect(ctx, lhX - 8, seaY - 8, 20, 8, '#1e293b');
  rect(ctx, lhX - 3, seaY - 32, 7, 24, '#f8fafc');
  rect(ctx, lhX - 3, seaY - 22, 7, 4, p.characterScarf);
  rect(ctx, lhX - 2, seaY - 36, 5, 4, p.lightGlow);
  const beamSweep = Math.sin(t * 1.1);
  if (beamSweep > -0.3) {
    const beamLen = 90;
    const dir = beamSweep > 0 ? -1 : 1;
    for (let k = 1; k < beamLen; k += 2) {
      const spread = Math.floor(k * 0.14);
      rect(
        ctx,
        lhX + dir * k,
        seaY - 34 - spread / 2,
        2,
        Math.max(1, spread),
        p.lightGlow,
        0.16 * (1 - k / beamLen)
      );
    }
  }
  drawPixelLightHalo(ctx, lhX, seaY - 34, 16 + beat * 5, p.lightGlow, 0.75);

  rect(ctx, 0, seaY, PIXEL_W, PIXEL_H - seaY, p.farLayer);
  for (let y = seaY; y < PIXEL_H; y += 2) {
    const depth = (y - seaY) / (PIXEL_H - seaY);
    const waveCol = lerpColor(p.midLayer, p.skyBottom, 0.25);
    const shift = Math.sin(t * 2.5 + y * 0.35) * (3 + depth * 4);
    for (let x = ((y * 13) % 24) + shift; x < PIXEL_W; x += 26) {
      rect(ctx, x, y, 8 + depth * 6, 1, waveCol, 0.45);
    }
    if (y > seaY + 2) {
      const reflX = lhX + Math.sin(t * 4 + y * 0.6) * 4;
      rect(ctx, reflX - 3, y, 6, 1, p.lightGlow, 0.28 * (1 - depth * 0.5));
    }
  }

  const pierY = 142;
  rect(ctx, 0, pierY, 178, 5, p.ground);
  rect(ctx, 0, pierY - 1, 178, 1, '#78350f');
  for (let pxPos = 14; pxPos < 174; pxPos += 28) {
    rect(ctx, pxPos - (Math.floor(drift * 0.1) % 28), pierY + 5, 4, PIXEL_H - pierY - 5, '#1c1917');
    rect(ctx, pxPos - (Math.floor(drift * 0.1) % 28), pierY - 10, 2, 10, '#451a03');
  }
  rect(ctx, 0, pierY - 10, 176, 1, '#57534e');

  return pierY;
}

function renderMemoryRoomBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  t: number,
  beat: number,
  energy: number
): number {
  const p = scene.palette;

  rect(ctx, 0, 0, PIXEL_W, PIXEL_H, '#161311');
  for (let x = 0; x < PIXEL_W; x += 16) {
    rect(ctx, x, 0, 1, 134, '#241e1a');
  }

  const wx = 132;
  const wy = 24;
  const ww = 92;
  const wh = 76;
  ctx.save();
  ctx.beginPath();
  ctx.rect(wx, wy, ww, wh);
  ctx.clip();
  drawFastDitheredSky(ctx, p.skyTop, p.skyBottom, wy + wh, 6);
  for (let i = 0; i < 14; i++) {
    const sx = wx + ((seededNoise(i * 19) * ww) | 0);
    const sy = wy + ((seededNoise(i * 31) * (wh - 20)) | 0);
    px(ctx, sx, sy, p.lightGlow, 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i)));
  }
  ctx.restore();

  rect(ctx, wx - 2, wy - 2, ww + 4, 2, '#44403c');
  rect(ctx, wx - 2, wy + wh, ww + 4, 3, '#57534e');
  rect(ctx, wx - 2, wy, 2, wh, '#44403c');
  rect(ctx, wx + ww, wy, 2, wh, '#44403c');
  rect(ctx, wx + ww / 2, wy, 2, wh, '#44403c');
  rect(ctx, wx, wy + wh / 2, ww, 2, '#44403c');

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let row = 0; row < 56; row++) {
    const shift = Math.floor(row * 0.65);
    rect(ctx, wx - shift, wy + 20 + row, ww, 1, p.lightGlow, 0.08 + beat * 0.03);
  }
  ctx.restore();

  rect(ctx, 0, 134, PIXEL_W, PIXEL_H - 134, '#1c1917');
  rect(ctx, 0, 134, PIXEL_W, 2, '#44403c');

  rect(ctx, 56, 114, 58, 4, '#57534e');
  rect(ctx, 60, 118, 3, 22, '#292524');
  rect(ctx, 106, 118, 3, 22, '#292524');
  rect(ctx, 64, 109, 20, 5, '#334155');
  const spinOffset = Math.floor((t * 6) % 4);
  rect(ctx, 67 + spinOffset, 108, 3, 1, p.accent);
  rect(ctx, 96, 102, 2, 12, '#78716c');
  rect(ctx, 92, 98, 10, 5, p.accent);
  drawPixelLightHalo(ctx, 97, 102, 24 + beat * 6, p.lightGlow, 0.72 + energy * 0.2);

  return 138;
}
