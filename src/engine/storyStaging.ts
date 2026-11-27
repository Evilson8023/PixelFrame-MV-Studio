import type {
  AudioFrameFeatures,
  ChoreographyType,
  CustomCharacterDesign,
  SceneLandmarkType,
  StoryboardScene,
} from '../types/mv';
import { drawPixelCharacter } from './characterSprites';
import { drawEmoteBubble } from './emoteBubbles';
import {
  PIXEL_H,
  PIXEL_W,
  drawPixelCircle,
  drawPixelLightHalo,
  px,
  rect,
} from './pixelPrimitives';
import { drawPixelCar, drawPixelMotorcycle } from './pixelProps';

export interface StagedSceneResult {
  charPos: { x: number; y: number; facing: 1 | -1 };
  hidePropTypes: Set<'motorcycle' | 'car'>;
}

/**
 * Draws background/midground narrative landmarks behind characters
 * (village huts + dancing villagers, snack stall, melon patch, guard watchtower,
 * city crosswalk, cliff overlook, mirror frame, disco stage lights).
 */
export function renderSceneLandmark(
  ctx: CanvasRenderingContext2D,
  landmark: SceneLandmarkType | undefined,
  scene: StoryboardScene,
  groundTop: number,
  t: number,
  sceneProgress: number,
  beat: number
): void {
  if (!landmark || landmark === 'none') return;

  const accent = scene.palette.accent || '#f59e0b';
  const glow = scene.palette.lightGlow || '#fde68a';
  const gy = Math.min(PIXEL_H - 18, Math.max(96, Math.round(groundTop)));

  switch (landmark) {
    case 'village_huts': {
      // Bamboo-style stilt huts on left & right + string lanterns
      for (const hx of [24, 242]) {
        rect(ctx, hx, gy - 34, 48, 34, '#451a03');
        rect(ctx, hx + 2, gy - 32, 44, 30, '#78350f');
        // Sloped thatched roof
        for (let r = 0; r < 12; r++) {
          rect(ctx, hx - 6 + r, gy - 46 + r, 60 - r * 2, 1, r % 2 === 0 ? '#92400e' : '#b45309');
        }
        // Warm doorway & window
        rect(ctx, hx + 18, gy - 18, 12, 18, '#fef08a', 0.85);
        rect(ctx, hx + 6, gy - 26, 8, 8, '#fde047', 0.75);
        drawPixelLightHalo(ctx, hx + 24, gy - 10, 14 + beat * 4, glow, 0.45);
      }
      // String festoon lights across sky
      for (let lx = 64; lx <= 246; lx += 16) {
        const sag = Math.round(Math.sin(((lx - 64) / 182) * Math.PI) * 10);
        const ly = gy - 44 + sag;
        px(ctx, lx, ly - 1, '#334155');
        rect(ctx, lx - 1, ly, 3, 3, lx % 32 === 0 ? '#fb7185' : '#fde047', 0.9);
      }
      break;
    }

    case 'snack_stall': {
      // Rustic roadside snack shop (小卖部) with striped awning & hanging red signboard
      const sx = 208;
      rect(ctx, sx, gy - 46, 82, 46, '#334155');
      rect(ctx, sx + 4, gy - 42, 74, 38, '#1e293b');
      // Striped red/cream awning
      for (let ax = 0; ax < 86; ax += 6) {
        rect(ctx, sx - 2 + ax, gy - 50, 6, 8, (ax / 6) % 2 === 0 ? '#ef4444' : '#fef3c7');
      }
      // Lit store counter window with snacks/bottles
      rect(ctx, sx + 8, gy - 36, 48, 20, '#fef3c7', 0.88);
      drawPixelLightHalo(ctx, sx + 32, gy - 26, 22 + beat * 4, '#fde68a', 0.5);
      // Bottles/boxes on counter
      rect(ctx, sx + 10, gy - 22, 4, 6, '#dc2626');
      rect(ctx, sx + 16, gy - 22, 4, 6, '#16a34a');
      rect(ctx, sx + 22, gy - 21, 6, 5, '#f59e0b');
      rect(ctx, sx + 32, gy - 22, 5, 6, '#38bdf8');
      // Wooden counter bottom
      rect(ctx, sx + 6, gy - 16, 52, 16, '#78350f');
      // Hanging red sign lantern
      rect(ctx, sx + 62, gy - 38, 12, 16, '#dc2626');
      rect(ctx, sx + 64, gy - 35, 8, 10, '#fef08a', 0.85);
      break;
    }

    case 'melon_patch': {
      // Lush green melon vines & striped watermelons on soil rows
      rect(ctx, 0, gy - 2, PIXEL_W, 8, '#14532d');
      for (let mx = 28; mx < 292; mx += 44) {
        // Vine leaf
        rect(ctx, mx - 8, gy - 5, 16, 3, '#16a34a');
        rect(ctx, mx - 4, gy - 8, 8, 3, '#22c55e');
        // Striped pixel watermelon
        drawPixelCircle(ctx, mx + 8, gy - 4, 6, '#15803d');
        rect(ctx, mx + 5, gy - 9, 2, 10, '#052e16');
        rect(ctx, mx + 9, gy - 9, 2, 10, '#052e16');
      }
      break;
    }

    case 'watchtower_guard': {
      // Melon patch + wooden lookout shack where angry elder ("大爹") pops out midway!
      renderSceneLandmark(ctx, 'melon_patch', scene, gy, t, sceneProgress, beat);
      const tx = 228;
      rect(ctx, tx, gy - 42, 48, 42, '#451a03');
      rect(ctx, tx + 4, gy - 38, 40, 34, '#78350f');
      // Roof
      for (let r = 0; r < 10; r++) {
        rect(ctx, tx - 4 + r, gy - 52 + r, 56 - r * 2, 1, '#92400e');
      }
      // Doorway where guard bursts out when caught
      const caught = sceneProgress > 0.35;
      rect(ctx, tx + 14, gy - 28, 20, 28, caught ? '#fef08a' : '#0f172a', 0.9);
      if (caught) {
        const bounceX = tx + 14 - Math.round(Math.min(1, (sceneProgress - 0.35) * 2.2) * 16);
        drawPixelCharacter(ctx, {
          x: bounceX,
          y: gy + 8,
          time: t,
          action: 'run',
          emotion: 'angry',
          emoteBubble: 'exclamation',
          windStrength: scene.windStrength,
          beatPulse: beat,
          mainColor: '#78350f',
          scarfColor: '#ef4444',
          facing: -1,
          scale: 2,
          design: {
            name: '看瓜大爹',
            role: 'Guard',
            bodyColor: '#6b4226',
            hairColor: '#e2e8f0',
            hairStyle: 'short',
            scarfColor: '#ef4444',
            accentColor: '#f97316',
            accessory: 'lantern',
            description: '看瓜大爹',
          },
        });
      }
      break;
    }

    case 'city_road_cross': {
      // Urban crosswalk stripes + traffic signal + glowing shopfronts
      rect(ctx, 0, gy - 4, PIXEL_W, 42, '#1e293b');
      // Zebra crosswalk stripes
      for (let zx = 36; zx < 284; zx += 28) {
        rect(ctx, zx, gy + 10, 16, 18, '#cbd5e1', 0.42);
      }
      // Traffic signal post
      rect(ctx, 42, gy - 56, 3, 56, '#475569');
      rect(ctx, 38, gy - 62, 11, 20, '#0f172a');
      drawPixelCircle(ctx, 43, gy - 56, 3, '#ef4444');
      drawPixelLightHalo(ctx, 43, gy - 56, 10, '#ef4444', 0.65);
      drawPixelCircle(ctx, 43, gy - 48, 2, '#334155');
      break;
    }

    case 'cliff_overlook': {
      // Dramatic mountain cliff edge & distant winding valley road
      rect(ctx, 0, gy - 6, 146, 58, '#1e293b');
      rect(ctx, 0, gy - 8, 146, 3, '#334155');
      // Wooden fence guard rail on cliff
      for (let fx = 16; fx <= 136; fx += 24) {
        rect(ctx, fx, gy - 20, 3, 14, '#78350f');
      }
      rect(ctx, 10, gy - 16, 132, 2, '#92400e');
      // Winding valley lights in distance
      for (let i = 0; i < 6; i++) {
        rect(ctx, 186 + i * 18, gy + 8 + (i % 2) * 4, 8, 2, glow, 0.55);
      }
      break;
    }

    case 'mirror_frame': {
      // Ornate standing pixel mirror on left/center where reflection ghost stares back
      const mx = 104;
      const my = gy - 52;
      rect(ctx, mx - 2, my - 2, 34, 54, '#78350f');
      rect(ctx, mx, my, 30, 50, '#0f172a');
      rect(ctx, mx + 2, my + 2, 26, 46, '#1e3a8a', 0.65);
      // Mirror diagonal glass shine
      for (let k = 0; k < 18; k++) {
        rect(ctx, mx + 4 + k, my + 6 + k, 3, 2, '#bae6fd', 0.35);
      }
      break;
    }

    case 'stage_lights': {
      // Retro neon disco / village party spotlights sweeping diagonally
      const sweep = Math.sin(t * 2.4) * 38;
      for (const sx of [72, 160, 248]) {
        rect(ctx, sx - 4, 14, 8, 6, '#334155');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let row = 0; row < 110; row += 3) {
          const w = 6 + Math.floor(row * 0.32);
          const x = Math.round(sx + (sweep * row) / 110 - w / 2);
          rect(ctx, x, 20 + row, w, 3, sx === 160 ? accent : '#38bdf8', 0.08 + beat * 0.04);
        }
        ctx.restore();
      }
      break;
    }
  }
}

/**
 * Stages character-to-character, character-to-vehicle, and character-to-prop choreography
 * across the 320x180 viewport so every scene tells a clear, animated visual story.
 */
export function stageSceneChoreography(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  groundY: number,
  t: number,
  localT: number,
  sceneProgress: number,
  beat: number,
  protagonist?: CustomCharacterDesign,
  companion?: CustomCharacterDesign
): StagedSceneResult {
  const hidePropTypes = new Set<'motorcycle' | 'car'>();
  const p = scene.palette;
  const choreography: ChoreographyType =
    scene.choreography ??
    (scene.characterAction === 'ride_moto'
      ? 'ride_together'
      : scene.characterAction === 'fall_down'
        ? 'vehicle_conflict'
        : scene.characterAction === 'crouch_sneak'
          ? 'sneak_and_caught'
          : scene.characterAction === 'kneel_plead'
            ? 'kneel_and_depart'
            : scene.characterAction === 'dance'
              ? 'group_dance'
              : 'solo_journey');

  const protoEmotion = scene.characterEmotion ?? 'singing';
  const compEmotion = scene.companionEmotion ?? 'happy';
  const protoBubble = scene.emoteBubble;
  const baseGroundY = Math.min(PIXEL_H - 12, Math.max(126, Math.round(groundY)));

  const drawCompanion = (
    cx: number,
    cy: number,
    action: StoryboardScene['characterAction'],
    facing: 1 | -1,
    emotion = compEmotion,
    bubble?: StoryboardScene['emoteBubble'],
    alpha = 1
  ) => {
    drawPixelCharacter(ctx, {
      x: cx,
      y: cy,
      time: t + 0.45,
      action,
      emotion,
      emoteBubble: bubble,
      windStrength: scene.windStrength,
      beatPulse: beat,
      mainColor: '#f1f5f9',
      scarfColor: p.accent,
      facing,
      scale: 2,
      alpha,
      design: companion,
    });
  };

  switch (choreography) {
    case 'ride_together': {
      hidePropTypes.add('motorcycle');
      const rideX = Math.round(78 + sceneProgress * 156);
      const rideY = baseGroundY + 2;
      // Companion behind rider if present
      if (scene.companionPresent) {
        drawCompanion(rideX - 11, rideY - 12, 'ride_moto', 1, compEmotion, 'heart');
      }
      drawPixelCharacter(ctx, {
        x: rideX + 2,
        y: rideY - 13,
        time: t,
        action: 'ride_moto',
        emotion: protoEmotion === 'neutral' ? 'happy' : protoEmotion,
        emoteBubble: protoBubble && protoBubble !== 'none' ? protoBubble : 'music',
        windStrength: Math.max(0.7, scene.windStrength),
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: 1,
        scale: 2,
        design: protagonist,
      });
      // Draw motorcycle in foreground layer overlapping legs cleanly
      drawPixelMotorcycle(ctx, rideX, rideY, t, p.accent || '#ef4444', beat, 1, true, false);
      return { charPos: { x: rideX, y: rideY, facing: 1 }, hidePropTypes };
    }

    case 'meet_exchange': {
      const approach = Math.min(1, sceneProgress * 1.4);
      const heroX = Math.round(108 + approach * 22);
      const compX = Math.round(212 - approach * 22);
      drawPixelCharacter(ctx, {
        x: heroX,
        y: baseGroundY,
        time: t,
        action: approach > 0.5 ? 'reach_out' : 'walk',
        emotion: protoEmotion === 'neutral' ? 'love' : protoEmotion,
        emoteBubble: protoBubble && protoBubble !== 'none' ? protoBubble : 'heart',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: 1,
        scale: 2,
        design: protagonist,
      });
      if (scene.companionPresent) {
        drawCompanion(
          compX,
          baseGroundY,
          approach > 0.5 ? 'reach_out' : 'idle',
          -1,
          'happy',
          approach > 0.6 ? 'heart' : 'sparkle'
        );
      }
      // Animated flying gift / snack packet handed between hero & companion
      const giftPhase = (localT * 0.9) % 1;
      const gx = Math.round(heroX + 18 + (compX - heroX - 36) * giftPhase);
      const gy = Math.round(baseGroundY - 24 - Math.sin(giftPhase * Math.PI) * 12);
      rect(ctx, gx - 4, gy - 4, 8, 8, '#ef4444');
      rect(ctx, gx - 2, gy - 2, 4, 4, '#fde047');
      drawPixelLightHalo(ctx, gx, gy, 8 + beat * 3, '#fde047', 0.55);
      return { charPos: { x: heroX, y: baseGroundY, facing: 1 }, hidePropTypes };
    }

    case 'sneak_and_caught': {
      const sneakX = Math.round(68 + Math.min(0.65, sceneProgress) * 110);
      const startled = sceneProgress > 0.42;
      const heroPosX = startled
        ? Math.max(48, Math.round(sneakX - (sceneProgress - 0.42) * 130))
        : sneakX;
      drawPixelCharacter(ctx, {
        x: heroPosX,
        y: baseGroundY,
        time: t,
        action: startled ? 'run' : 'crouch_sneak',
        emotion: startled ? 'shocked' : protoEmotion,
        emoteBubble: startled ? 'exclamation' : 'sweat',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: startled ? -1 : 1,
        scale: 2,
        design: protagonist,
      });
      if (scene.companionPresent) {
        drawCompanion(
          Math.max(26, heroPosX - 34),
          baseGroundY,
          startled ? 'run' : 'crouch_sneak',
          startled ? -1 : 1,
          startled ? 'shocked' : 'happy',
          startled ? 'sweat' : 'none'
        );
      }
      return {
        charPos: { x: heroPosX, y: baseGroundY, facing: startled ? -1 : 1 },
        hidePropTypes,
      };
    }

    case 'vehicle_conflict': {
      // Dramatic screeching luxury sedan pulls up, tipping motorcycle & knocking hero down!
      hidePropTypes.add('car');
      hidePropTypes.add('motorcycle');
      const arrive = Math.min(1, sceneProgress * 1.9);
      const carX = Math.round(310 - arrive * 102); // stops around x=208
      const carY = baseGroundY + 2;

      // Tipped motorcycle + hero knocked down on the left
      drawPixelMotorcycle(ctx, 88, baseGroundY + 2, t, '#ef4444', beat, 1, false, true);
      drawPixelCharacter(ctx, {
        x: 68,
        y: baseGroundY + 2,
        time: t,
        action: 'fall_down',
        emotion: 'dizzy',
        emoteBubble: 'question',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: 1,
        scale: 2,
        design: protagonist,
      });

      // Companion waves calmly / enters sedan window
      if (scene.companionPresent) {
        drawCompanion(carX - 6, carY - 12, 'drive_car', -1, 'neutral', 'speech');
      }
      drawPixelCar(ctx, carX, carY, t, p.accent || '#38bdf8', beat, -1, arrive < 0.92);
      return { charPos: { x: 68, y: baseGroundY, facing: 1 }, hidePropTypes };
    }

    case 'chase_pursuit': {
      hidePropTypes.add('car');
      const chaseCarX = Math.round(212 + ((sceneProgress * 92) % 90));
      const runnerX = Math.round(82 + Math.sin(localT * 3) * 14);
      if (scene.companionPresent) {
        drawCompanion(chaseCarX - 4, baseGroundY - 10, 'drive_car', 1, 'neutral');
      }
      drawPixelCar(ctx, chaseCarX, baseGroundY + 2, t, p.accent || '#38bdf8', beat, 1, false);
      drawPixelCharacter(ctx, {
        x: runnerX,
        y: baseGroundY,
        time: t,
        action: 'run',
        emotion: 'sad_cry',
        emoteBubble: protoBubble && protoBubble !== 'none' ? protoBubble : 'exclamation',
        windStrength: Math.max(0.7, scene.windStrength),
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: 1,
        scale: 2,
        design: protagonist,
      });
      return { charPos: { x: runnerX, y: baseGroundY, facing: 1 }, hidePropTypes };
    }

    case 'kneel_and_depart': {
      const heroX = 118;
      const departX = Math.round(190 + sceneProgress * 66);
      drawPixelCharacter(ctx, {
        x: heroX,
        y: baseGroundY,
        time: t,
        action: scene.characterAction === 'turn_away' ? 'turn_away' : 'kneel_plead',
        emotion: 'sad_cry',
        emoteBubble: protoBubble && protoBubble !== 'none' ? protoBubble : 'broken_heart',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: 1,
        scale: 2,
        design: protagonist,
      });
      if (scene.companionPresent) {
        drawCompanion(departX, baseGroundY, 'walk', 1, 'neutral', 'speech');
      }
      return { charPos: { x: heroX, y: baseGroundY, facing: 1 }, hidePropTypes };
    }

    case 'group_dance': {
      const centerX = 160;
      const jump = Math.round(Math.abs(Math.sin(t * 7)) * -2);
      // Two lively background dancers flanking hero + companion
      drawPixelCharacter(ctx, {
        x: 78,
        y: baseGroundY - 2 + jump,
        time: t + 0.3,
        action: 'dance',
        emotion: 'happy',
        emoteBubble: 'music',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: '#fb7185',
        scarfColor: '#fde047',
        facing: 1,
        scale: 2,
      });
      drawPixelCharacter(ctx, {
        x: 242,
        y: baseGroundY - 2 - jump,
        time: t + 0.7,
        action: 'dance',
        emotion: 'happy',
        emoteBubble: 'sparkle',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: '#38bdf8',
        scarfColor: '#f472b6',
        facing: -1,
        scale: 2,
      });
      drawPixelCharacter(ctx, {
        x: scene.companionPresent ? centerX - 24 : centerX,
        y: baseGroundY,
        time: t,
        action: 'dance',
        emotion: 'happy',
        emoteBubble: protoBubble && protoBubble !== 'none' ? protoBubble : 'music',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: 1,
        scale: 2,
        design: protagonist,
      });
      if (scene.companionPresent) {
        drawCompanion(centerX + 24, baseGroundY, 'dance', -1, 'happy', 'heart');
      }
      return { charPos: { x: centerX, y: baseGroundY, facing: 1 }, hidePropTypes };
    }

    case 'reminisce_ghost': {
      // Hero sits/stands alone crying under personal raincloud while semi-transparent memory ghost lingers nearby
      const heroX = scene.sceneLandmark === 'mirror_frame' ? 118 : 136;
      drawPixelCharacter(ctx, {
        x: heroX,
        y: baseGroundY,
        time: t,
        action: scene.characterAction === 'look_up' ? 'look_up' : 'sit',
        emotion: 'sad_cry',
        emoteBubble: protoBubble && protoBubble !== 'none' ? protoBubble : 'raincloud',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: 1,
        scale: 2,
        design: protagonist,
      });
      // Translucent memory phantom of companion slowly shimmering
      const ghostAlpha = 0.35 + 0.2 * Math.sin(t * 2.5);
      drawCompanion(heroX + 64, baseGroundY - 2, 'idle', -1, 'happy', 'sparkle', ghostAlpha);
      return { charPos: { x: heroX, y: baseGroundY, facing: 1 }, hidePropTypes };
    }

    case 'linger_together': {
      const heroX = 136;
      drawPixelCharacter(ctx, {
        x: heroX,
        y: baseGroundY,
        time: t,
        action: scene.characterAction,
        emotion: protoEmotion,
        emoteBubble: protoBubble && protoBubble !== 'none' ? protoBubble : 'sparkle',
        windStrength: scene.windStrength,
        beatPulse: beat,
        mainColor: p.characterMain,
        scarfColor: p.characterScarf,
        facing: 1,
        scale: 2,
        design: protagonist,
      });
      if (scene.companionPresent) {
        drawCompanion(heroX + 36, baseGroundY, 'look_up', -1, compEmotion, 'heart');
      }
      return { charPos: { x: heroX, y: baseGroundY, facing: 1 }, hidePropTypes };
    }

    case 'solo_journey':
    default: {
      const moveX =
        scene.characterAction === 'walk' || scene.characterAction === 'run'
          ? Math.round(92 + sceneProgress * 92)
          : 146;
      if (scene.characterAction === 'ride_moto') {
        hidePropTypes.add('motorcycle');
        drawPixelCharacter(ctx, {
          x: moveX + 2,
          y: baseGroundY - 12,
          time: t,
          action: 'ride_moto',
          emotion: protoEmotion,
          emoteBubble: protoBubble,
          windStrength: scene.windStrength,
          beatPulse: beat,
          mainColor: p.characterMain,
          scarfColor: p.characterScarf,
          facing: 1,
          scale: 2,
          design: protagonist,
        });
        drawPixelMotorcycle(ctx, moveX, baseGroundY + 2, t, p.accent || '#ef4444', beat, 1, true);
      } else {
        drawPixelCharacter(ctx, {
          x: moveX,
          y: baseGroundY,
          time: t,
          action: scene.characterAction,
          emotion: protoEmotion,
          emoteBubble: protoBubble,
          windStrength: scene.windStrength,
          beatPulse: beat,
          mainColor: p.characterMain,
          scarfColor: p.characterScarf,
          facing: 1,
          umbrella: scene.archetype === 'rainy_street' && !scene.props.some((pr) => pr.type === 'letter'),
          scale: 2,
          design: protagonist,
        });
        if (scene.companionPresent) {
          drawCompanion(moveX - 38, baseGroundY, 'walk', 1, compEmotion);
        }
      }
      // Subtle ambient music note if emotional singing without explicit bubble
      if ((!protoBubble || protoBubble === 'none') && beat > 0.55) {
        drawEmoteBubble(ctx, 'music', moveX, baseGroundY - 46, t, beat, p.accent);
      }
      return { charPos: { x: moveX, y: baseGroundY, facing: 1 }, hidePropTypes };
    }
  }
}
