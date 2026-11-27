import React, { useEffect, useRef } from 'react';
import { drawPixelCharacter } from '../engine/characterSprites';
import { drawFastDitheredSky, drawPixelCircle, drawPixelLightHalo, px, rect, seededNoise } from '../engine/pixelPrimitives';
import { drawCustomPixelSprite } from '../engine/pixelSpriteRenderer';
import type {
  CustomCharacterDesign,
  CustomEnvironmentBlueprint,
  CustomPixelSprite,
} from '../types/mv';

type PixelPreviewProps =
  | {
      mode: 'sprite';
      sprite: CustomPixelSprite;
      className?: string;
    }
  | {
      mode: 'character';
      character: CustomCharacterDesign;
      className?: string;
    }
  | {
      mode: 'environment';
      environment: CustomEnvironmentBlueprint;
      className?: string;
    };

export const PixelPreviewCanvas: React.FC<PixelPreviewProps> = (props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const width = props.mode === 'environment' ? 160 : 64;
  const height = props.mode === 'environment' ? 90 : props.mode === 'character' ? 72 : 64;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);

    if (props.mode === 'sprite') {
      // Subtle 4px pixel checkerboard backdrop
      for (let y = 0; y < height; y += 8) {
        for (let x = 0; x < width; x += 8) {
          const dark = ((x / 8 + y / 8) | 0) % 2 === 0;
          ctx.fillStyle = dark ? '#0b0e14' : '#131926';
          ctx.fillRect(x, y, 8, 8);
        }
      }
      drawCustomPixelSprite(ctx, props.sprite, width / 2, height / 2, 3, 1, 14);
      return;
    }

    if (props.mode === 'character') {
      ctx.fillStyle = '#0b0e14';
      ctx.fillRect(0, 0, width, height);
      rect(ctx, 0, 56, width, 16, '#161f30');
      drawPixelCharacter(ctx, {
        x: 32,
        y: 58,
        time: 0.4,
        action: 'idle',
        windStrength: 0.65,
        beatPulse: 0.35,
        mainColor: props.character.bodyColor,
        scarfColor: props.character.scarfColor,
        facing: 1,
        scale: 2,
        design: props.character,
      });
      return;
    }

    // Mini 160x90 environment preview
    const env = props.environment;
    const horizonY = env.horizonStyle === 'ocean_horizon' ? 52 : 62;

    if (env.horizonStyle === 'warm_window') {
      rect(ctx, 0, 0, width, height, env.farColor);
      rect(ctx, 48, 12, 64, 44, env.skyBottom);
      rect(ctx, 50, 14, 60, 22, env.skyTop);
      drawPixelCircle(ctx, 88, 28, 7, env.glowColor);
      rect(ctx, 46, 10, 68, 2, '#57534e');
      rect(ctx, 46, 56, 68, 2, '#57534e');
      rect(ctx, 79, 10, 2, 48, '#57534e');
      rect(ctx, 0, 66, width, 24, env.groundColor);
      drawPixelLightHalo(ctx, 30, 54, 14, env.glowColor, 0.7);
      return;
    }

    // Scaled gradient sky
    for (let y = 0; y < horizonY; y++) {
      const ratio = y / Math.max(1, horizonY);
      ctx.fillStyle = ratio < 0.45 ? env.skyTop : env.skyBottom;
      ctx.fillRect(0, y, width, 1);
    }

    if (env.celestial === 'stars' || env.celestial === 'aurora') {
      for (let i = 0; i < 18; i++) {
        px(
          ctx,
          (seededNoise(i * 13) * width) | 0,
          (seededNoise(i * 29) * (horizonY - 8)) | 0,
          '#fef9c3',
          0.8
        );
      }
    }
    if (env.celestial === 'aurora') {
      for (let x = 0; x < width; x += 2) {
        rect(ctx, x, 12 + Math.round(Math.sin(x * 0.08) * 5), 2, 8, '#34d399', 0.3);
      }
    } else if (env.celestial === 'sun') {
      drawPixelLightHalo(ctx, 120, 26, 16, env.glowColor, 0.7);
      drawPixelCircle(ctx, 120, 26, 8, env.glowColor);
    } else if (env.celestial === 'crescent_moon' || env.celestial === 'full_moon') {
      drawPixelLightHalo(ctx, 124, 20, 14, env.glowColor, 0.55);
      drawPixelCircle(ctx, 124, 20, 6, '#fef9c3');
    }

    if (env.horizonStyle === 'city_neon' || env.horizonStyle === 'rooftop_wires') {
      for (let i = 0; i < 8; i++) {
        const bh = 14 + Math.floor(seededNoise(i * 17) * 24);
        rect(ctx, i * 21, horizonY - bh, 18, bh, env.farColor);
        if (i % 2 === 0) {
          rect(ctx, i * 21 + 5, horizonY - bh + 5, 4, 8, env.accentColor, 0.85);
        }
      }
    } else if (env.horizonStyle === 'pine_mountains' || env.horizonStyle === 'forest_ruins') {
      for (let x = 0; x < width; x++) {
        const h = 10 * Math.sin(x * 0.05) + 14;
        rect(ctx, x, horizonY - h, 1, h, env.farColor);
      }
    } else if (env.horizonStyle === 'ocean_horizon') {
      rect(ctx, 0, horizonY, width, height - horizonY, env.farColor);
      for (let y = horizonY + 4; y < height; y += 4) {
        rect(ctx, 20 + ((y * 7) % 60), y, 18, 1, env.glowColor, 0.45);
      }
    } else if (env.horizonStyle === 'station_canopy') {
      rect(ctx, 0, 14, width, 5, '#1e293b');
      rect(ctx, 0, 19, width, 1, env.accentColor);
      for (let i = 0; i < 3; i++) {
        rect(ctx, 24 + i * 50, 20, 2, horizonY - 20, env.midColor);
        drawPixelLightHalo(ctx, 25 + i * 50, 24, 10, env.glowColor, 0.65);
      }
    }

    if (env.horizonStyle !== 'ocean_horizon') {
      rect(ctx, 0, horizonY, width, height - horizonY, env.groundColor);
      rect(ctx, 0, horizonY, width, 1, env.accentColor, 0.6);
    } else {
      rect(ctx, 0, 72, 92, 4, env.groundColor);
    }
    void drawFastDitheredSky;
  }, [props, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={`pixelated block rounded border border-slate-800 bg-[#0b0e14] ${props.className ?? ''}`}
    />
  );
};
