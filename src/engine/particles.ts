import type { AudioFrameFeatures, ParticleLightingConfig } from '../types/mv';
import {
  PIXEL_H,
  PIXEL_W,
  drawPixelLightHalo,
  px,
  rect,
  seededNoise,
} from './pixelPrimitives';
import { clamp } from './timelineMath';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  life: number;
  maxLife: number;
  kind: 'main' | 'splash';
}

let scanlineCache: HTMLCanvasElement | null = null;
function getScanlineCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!scanlineCache) {
    scanlineCache = document.createElement('canvas');
    scanlineCache.width = PIXEL_W;
    scanlineCache.height = PIXEL_H;
    const sctx = scanlineCache.getContext('2d');
    if (sctx) {
      sctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      for (let y = 0; y < PIXEL_H; y += 2) {
        sctx.fillRect(0, y, PIXEL_W, 1);
      }
    }
  }
  return scanlineCache;
}

export class PixelParticleSystem {
  private particles: Particle[] = [];
  private lastPreset: string = '';

  private initPool(count: number, preset: ParticleLightingConfig['preset']): void {
    this.particles = [];
    for (let i = 0; i < count; i++) {
      this.particles.push(this.spawnParticle(i, preset, true));
    }
    this.lastPreset = preset;
  }

  private spawnParticle(
    seed: number,
    preset: ParticleLightingConfig['preset'],
    randomY: boolean
  ): Particle {
    const r1 = seededNoise(seed * 1.13 + 7);
    const r2 = seededNoise(seed * 2.71 + 19);
    const r3 = seededNoise(seed * 4.37 + 31);

    switch (preset) {
      case 'rain':
        return {
          x: r1 * (PIXEL_W + 40),
          y: randomY ? r2 * PIXEL_H : -8 - r2 * 24,
          vx: -38 - r3 * 14,
          vy: 155 + r2 * 55,
          size: 4 + Math.floor(r3 * 4),
          phase: r1 * Math.PI * 2,
          life: 0,
          maxLife: 2,
          kind: 'main',
        };
      case 'fireflies':
        return {
          x: r1 * PIXEL_W,
          y: 25 + r2 * (PIXEL_H - 45),
          vx: (r3 - 0.5) * 14,
          vy: (r2 - 0.5) * 10,
          size: r3 > 0.7 ? 2 : 1,
          phase: r1 * Math.PI * 2,
          life: r2 * 4,
          maxLife: 4 + r3 * 3,
          kind: 'main',
        };
      case 'embers':
        return {
          x: r1 * PIXEL_W,
          y: randomY ? r2 * PIXEL_H : PIXEL_H + r2 * 15,
          vx: (r3 - 0.35) * 18,
          vy: -22 - r2 * 30,
          size: r3 > 0.78 ? 2 : 1,
          phase: r1 * Math.PI * 2,
          life: 0,
          maxLife: 3.5 + r2 * 2,
          kind: 'main',
        };
      case 'sakura':
        return {
          x: r1 * (PIXEL_W + 30),
          y: randomY ? r2 * PIXEL_H : -6 - r2 * 20,
          vx: -14 - r3 * 16,
          vy: 16 + r2 * 16,
          size: r3 > 0.65 ? 2 : 1,
          phase: r1 * Math.PI * 2,
          life: 0,
          maxLife: 6,
          kind: 'main',
        };
      case 'snow':
        return {
          x: r1 * PIXEL_W,
          y: randomY ? r2 * PIXEL_H : -4 - r2 * 18,
          vx: (r3 - 0.5) * 12,
          vy: 14 + r2 * 20,
          size: r3 > 0.8 ? 2 : 1,
          phase: r1 * Math.PI * 2,
          life: 0,
          maxLife: 7,
          kind: 'main',
        };
      case 'starlight':
      default:
        return {
          x: r1 * PIXEL_W,
          y: r2 * (PIXEL_H * 0.85),
          vx: (r3 - 0.5) * 6,
          vy: (r1 - 0.5) * 4,
          size: r3 > 0.75 ? 2 : 1,
          phase: r2 * Math.PI * 2,
          life: r1 * 3,
          maxLife: 3 + r3 * 2,
          kind: 'main',
        };
    }
  }

  public updateAndRender(
    ctx: CanvasRenderingContext2D,
    dt: number,
    time: number,
    config: ParticleLightingConfig,
    accentColor: string,
    lightGlowColor: string,
    audio: AudioFrameFeatures
  ): void {
    const safeDt = clamp(dt, 0.001, 0.05);
    const maxForPreset =
      config.preset === 'fireflies' || config.preset === 'embers' ? 42 : 95;
    const targetCount =
      config.preset === 'none'
        ? 0
        : Math.round(12 + clamp(config.density, 0, 1) * maxForPreset);

    if (this.lastPreset !== config.preset || Math.abs(this.particles.length - targetCount) > 14) {
      this.initPool(targetCount, config.preset);
    }

    if (config.preset === 'none') {
      this.renderPostLighting(ctx, config, lightGlowColor, audio);
      return;
    }

    const reactBoost = 1 + audio.beatPulse * config.audioReactivity * 0.9;
    const speedMult = clamp(config.speed, 0.2, 2.5) * (1 + audio.energy * config.audioReactivity * 0.45);

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += safeDt;

      if (p.kind === 'splash') {
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.vy += 120 * safeDt;
        if (p.life >= p.maxLife) {
          this.particles[i] = this.spawnParticle(i + Math.floor(time * 30), config.preset, false);
        } else {
          px(ctx, p.x, p.y, '#cbd5e1', 0.65);
        }
        continue;
      }

      if (config.preset === 'rain') {
        p.x += p.vx * safeDt * speedMult;
        p.y += p.vy * safeDt * speedMult;

        // Draw angled pixel rain streak
        const steps = p.size;
        for (let s = 0; s < steps; s++) {
          px(ctx, p.x - s * 0.35, p.y - s * 1.1, '#93c5fd', 0.42);
        }

        if (p.y >= PIXEL_H - 18) {
          // Turn into quick ground splash
          p.kind = 'splash';
          p.vx = (seededNoise(i + time) - 0.5) * 28;
          p.vy = -24 - seededNoise(i * 3 + time) * 18;
          p.life = 0;
          p.maxLife = 0.22;
        } else if (p.x < -12) {
          p.x = PIXEL_W + 10;
        }
      } else if (config.preset === 'fireflies') {
        p.x += (p.vx + Math.sin(time * 1.4 + p.phase) * 8) * safeDt * speedMult;
        p.y += (p.vy + Math.cos(time * 1.1 + p.phase) * 6) * safeDt * speedMult;

        if (p.x < 0) p.x += PIXEL_W;
        if (p.x > PIXEL_W) p.x -= PIXEL_W;
        if (p.y < 12) p.y = PIXEL_H - 32;
        if (p.y > PIXEL_H - 20) p.y = 16;

        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.5 + p.phase));
        const glowAlpha = clamp(pulse * config.glowIntensity * reactBoost, 0.1, 0.85);

        if (config.glowIntensity > 0.2) {
          drawPixelLightHalo(
            ctx,
            p.x,
            p.y,
            2 + config.bloomRadius * 3.2 * reactBoost,
            lightGlowColor,
            glowAlpha * 0.28
          );
        }
        rect(ctx, p.x, p.y, p.size, p.size, lightGlowColor, glowAlpha);
      } else if (config.preset === 'embers') {
        p.x += (p.vx + Math.sin(time * 3 + p.phase) * 12) * safeDt * speedMult;
        p.y += p.vy * safeDt * speedMult;

        if (p.y < -6 || p.x < -10 || p.x > PIXEL_W + 10) {
          this.particles[i] = this.spawnParticle(i + Math.floor(time * 20), 'embers', false);
          continue;
        }
        const emberColor = p.size > 1 ? lightGlowColor : accentColor;
        if (config.glowIntensity > 0.25) {
          drawPixelLightHalo(
            ctx,
            p.x,
            p.y,
            2 + config.bloomRadius * 2.8 * reactBoost,
            emberColor,
            config.glowIntensity * 0.28
          );
        }
        rect(ctx, p.x, p.y, p.size, p.size, emberColor, 0.9);
      } else if (config.preset === 'sakura') {
        p.x += (p.vx + Math.sin(time * 2 + p.phase) * 14) * safeDt * speedMult;
        p.y += p.vy * safeDt * speedMult;
        if (p.y > PIXEL_H + 4 || p.x < -12) {
          this.particles[i] = this.spawnParticle(i + Math.floor(time * 15), 'sakura', false);
          continue;
        }
        const petalCol = i % 3 === 0 ? '#fbcfe8' : '#fda4af';
        rect(ctx, p.x, p.y, p.size, 1, petalCol, 0.88);
        if (p.size > 1) px(ctx, p.x + 1, p.y + 1, '#fecdd3', 0.7);
      } else if (config.preset === 'snow') {
        p.x += (p.vx + Math.sin(time * 1.6 + p.phase) * 9) * safeDt * speedMult;
        p.y += p.vy * safeDt * speedMult;
        if (p.y > PIXEL_H + 4) {
          this.particles[i] = this.spawnParticle(i + Math.floor(time * 12), 'snow', false);
          continue;
        }
        if (p.x < 0) p.x += PIXEL_W;
        if (p.x > PIXEL_W) p.x -= PIXEL_W;
        rect(ctx, p.x, p.y, p.size, p.size, '#f8fafc', 0.82);
      } else if (config.preset === 'starlight') {
        p.x += p.vx * safeDt * speedMult;
        p.y += p.vy * safeDt * speedMult;
        if (p.x < 0) p.x += PIXEL_W;
        if (p.x > PIXEL_W) p.x -= PIXEL_W;
        const twinkle = 0.25 + 0.75 * Math.abs(Math.sin(time * 3.1 + p.phase));
        const a = clamp(twinkle * (0.6 + audio.treble * config.audioReactivity), 0.15, 1);
        px(ctx, p.x, p.y, lightGlowColor, a);
        if (twinkle > 0.72 && config.glowIntensity > 0.2) {
          px(ctx, p.x - 1, p.y, '#ffffff', a * 0.5);
          px(ctx, p.x + 1, p.y, '#ffffff', a * 0.5);
          px(ctx, p.x, p.y - 1, '#ffffff', a * 0.5);
          px(ctx, p.x, p.y + 1, '#ffffff', a * 0.5);
          drawPixelLightHalo(
            ctx,
            p.x,
            p.y,
            3 + config.bloomRadius * 6 * reactBoost,
            lightGlowColor,
            config.glowIntensity * 0.35
          );
        }
      }
    }

    this.renderPostLighting(ctx, config, lightGlowColor, audio);
  }

  private renderPostLighting(
    ctx: CanvasRenderingContext2D,
    config: ParticleLightingConfig,
    lightGlowColor: string,
    audio: AudioFrameFeatures
  ): void {
    // Beat-reactive ambient light bloom wash
    const bloomAmt =
      config.glowIntensity *
      (0.06 + audio.beatPulse * config.audioReactivity * 0.14);
    if (bloomAmt > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = lightGlowColor;
      ctx.globalAlpha = clamp(bloomAmt, 0, 0.24);
      ctx.fillRect(0, 0, PIXEL_W, PIXEL_H);
      ctx.restore();
    }

    // Crisp retro scanline overlay
    if (config.scanlines) {
      const sc = getScanlineCanvas();
      if (sc) {
        ctx.drawImage(sc, 0, 0);
      }
    }

    // Edge vignette for cinematic framing
    if (config.vignette > 0.05) {
      const v = clamp(config.vignette, 0, 1);
      const grad = ctx.createRadialGradient(
        PIXEL_W / 2,
        PIXEL_H / 2,
        PIXEL_H * 0.32,
        PIXEL_W / 2,
        PIXEL_H / 2,
        PIXEL_W * 0.65
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(2, 6, 23, ${v * 0.72})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, PIXEL_W, PIXEL_H);
    }
  }
}
