import type {
  CharacterAction,
  CharacterEmotion,
  CustomCharacterDesign,
  EmoteBubbleType,
} from '../types/mv';
import { drawDizzyStars, drawEmoteBubble } from './emoteBubbles';
import { drawPixelLightHalo, px, rect } from './pixelPrimitives';

export interface CharacterRenderOptions {
  x: number;
  y: number; // feet baseline y
  time: number;
  action: CharacterAction;
  emotion?: CharacterEmotion;
  emoteBubble?: EmoteBubbleType;
  windStrength: number;
  beatPulse: number;
  mainColor: string;
  scarfColor: string;
  facing?: 1 | -1;
  umbrella?: boolean;
  scale?: number;
  alpha?: number;
  design?: CustomCharacterDesign;
}

/**
 * Renders an expressive articulated pixel character with customizable hairstyle,
 * outfit palette, comic facial expressions, story poses (ride, crouch, kneel, fall, dance),
 * wind-driven scarf, accessories, and floating emote bubbles.
 */
export function drawPixelCharacter(
  ctx: CanvasRenderingContext2D,
  opts: CharacterRenderOptions
): void {
  const {
    x,
    y,
    time,
    action,
    emotion = 'neutral',
    emoteBubble,
    windStrength,
    beatPulse,
    mainColor,
    scarfColor,
    facing = 1,
    umbrella = false,
    scale = 2,
    alpha = 1,
    design,
  } = opts;

  if (alpha <= 0.02) return;

  const s = Math.max(1, Math.round(scale));
  const bx = Math.round(x);
  const by = Math.round(y);

  const coatColor = design?.bodyColor || mainColor;
  const hairColor = design?.hairColor || '#0f172a';
  const activeScarfColor = design?.scarfColor || scarfColor;
  const accentColor = design?.accentColor || activeScarfColor;
  const hairStyle = design?.hairStyle || 'short';
  const accessory = umbrella ? 'umbrella' : design?.accessory || 'none';

  // Special horizontal fallen pose (knocked down by sudden stop / impact)
  if (action === 'fall_down') {
    ctx.save();
    ctx.globalAlpha = alpha;
    rect(ctx, bx - 11 * s, by - 1 * s, 22 * s, 1 * s, '#000000', 0.35);
    // Legs kicked out
    rect(ctx, bx - 10 * s, by - 5 * s, 6 * s, 3 * s, '#1e293b');
    // Body lying sideways
    rect(ctx, bx - 5 * s, by - 7 * s, 9 * s, 6 * s, coatColor);
    rect(ctx, bx - 4 * s, by - 8 * s, 3 * s, 5 * s, activeScarfColor);
    // Head + dizzy/shocked expression
    rect(ctx, bx + 4 * s, by - 8 * s, 7 * s, 7 * s, '#fde68a');
    rect(ctx, bx + 5 * s, by - 9 * s, 6 * s, 3 * s, hairColor);
    // X / dizzy eye
    px(ctx, bx + 8 * s, by - 5 * s, '#0f172a');
    px(ctx, bx + 9 * s, by - 4 * s, '#0f172a');
    px(ctx, bx + 9 * s, by - 5 * s, '#0f172a');
    drawDizzyStars(ctx, bx + 7 * s, by - 11 * s, time);
    if (emoteBubble && emoteBubble !== 'none') {
      drawEmoteBubble(ctx, emoteBubble, bx + 7 * s, by - 11 * s, time, beatPulse, accentColor);
    }
    ctx.restore();
    return;
  }

  const bob =
    action === 'walk'
      ? Math.round(Math.abs(Math.sin(time * 7)) * -1.2)
      : action === 'run'
        ? Math.round(Math.abs(Math.sin(time * 12)) * -2)
        : action === 'dance'
          ? Math.round(-Math.abs(Math.sin(time * 8 + beatPulse * 2)) * 2.4)
          : action === 'sit'
            ? 4
            : action === 'kneel_plead'
              ? 4
              : action === 'crouch_sneak'
                ? 3
                : action === 'ride_moto'
                  ? Math.round(Math.sin(time * 24) * 0.6)
                  : Math.round(Math.sin(time * 2.4 + beatPulse * 1.5) * 0.6);

  const headTiltY =
    action === 'look_up' ? -1 : action === 'kneel_plead' ? 1 : 0;
  const blink = time % 3.8 > 3.68;
  const effectiveFacing: 1 | -1 = action === 'turn_away' ? (facing === 1 ? -1 : 1) : facing;

  const drawUnit = (
    dx: number,
    dy: number,
    w: number,
    h: number,
    color: string,
    unitAlpha = 1
  ) => {
    const rx = effectiveFacing === 1 ? bx + dx * s : bx - (dx + w) * s;
    const ry = by + (dy + bob) * s;
    rect(ctx, rx, ry, w * s, h * s, color, unitAlpha * alpha);
  };

  // Ground shadow
  if (action !== 'drive_car') {
    rect(ctx, bx - 5 * s, by, 10 * s, 1 * s, '#000000', 0.32 * alpha);
  }

  // Legs per pose
  if (action === 'sit') {
    drawUnit(-2, -5, 2, 5, '#1e293b');
    drawUnit(0, -3, 5, 2, '#334155');
  } else if (action === 'kneel_plead') {
    // Kneeling legs tucked back
    drawUnit(-5, -3, 6, 3, '#1e293b');
    drawUnit(-1, -6, 3, 4, '#334155');
  } else if (action === 'crouch_sneak') {
    const sneakStep = Math.round(Math.sin(time * 9) * 1.5);
    drawUnit(-3 + sneakStep, -5, 2, 5, '#1e293b');
    drawUnit(1 - sneakStep, -5, 2, 5, '#334155');
  } else if (action === 'ride_moto') {
    // Straddling seat
    drawUnit(-1, -7, 3, 6, '#1e293b');
  } else if (action === 'drive_car') {
    // Lower body hidden inside vehicle cabin
  } else if (action === 'walk' || action === 'run') {
    const freq = action === 'run' ? 12 : 7;
    const stride = Math.round(Math.sin(time * freq) * 2.4);
    drawUnit(-2 + stride, -7, 2, 7, '#1e293b');
    drawUnit(1 - stride, -7, 2, 7, '#334155');
  } else if (action === 'dance') {
    const hop = Math.round(Math.sin(time * 8) * 1.6);
    drawUnit(-2, -7 + Math.max(0, hop), 2, 7 - Math.max(0, hop), '#1e293b');
    drawUnit(1, -7 + Math.max(0, -hop), 2, 7 - Math.max(0, -hop), '#334155');
  } else {
    drawUnit(-2, -7, 2, 7, '#1e293b');
    drawUnit(1, -7, 2, 7, '#334155');
  }

  // Torso (leaned forward slightly on crouch/moto/kneel)
  const torsoShiftX = action === 'crouch_sneak' || action === 'ride_moto' ? 1 : 0;
  const torsoShiftY = action === 'crouch_sneak' ? 1 : 0;
  drawUnit(-3 + torsoShiftX, -14 + torsoShiftY, 7, 8, coatColor);
  drawUnit(-3 + torsoShiftX, -14 + torsoShiftY, 2, 8, '#0f172a', 0.22);

  // Accessories
  if (accessory === 'satchel') {
    drawUnit(-1 + torsoShiftX, -13 + torsoShiftY, 2, 6, '#78350f');
    drawUnit(-4 + torsoShiftX, -10 + torsoShiftY, 3, 4, '#92400e');
  }
  if (accessory === 'guitar') {
    drawUnit(-5 + torsoShiftX, -13 + torsoShiftY, 3, 7, '#b45309');
    drawUnit(-4 + torsoShiftX, -18 + torsoShiftY, 1, 6, '#78350f');
  }

  // Arms per action
  if (action === 'reach_out' || action === 'kneel_plead') {
    drawUnit(3, -13 + torsoShiftY, 5, 2, coatColor);
    drawUnit(8, -14 + torsoShiftY, 2, 2, '#fde68a');
  } else if (action === 'ride_moto') {
    drawUnit(2, -13, 5, 2, coatColor);
    drawUnit(6, -13, 2, 2, '#fde68a');
  } else if (action === 'dance') {
    const waveL = Math.sin(time * 8) > 0 ? -4 : 0;
    const waveR = Math.sin(time * 8) > 0 ? 0 : -4;
    drawUnit(-4, -14 + waveL, 2, 4, coatColor);
    drawUnit(4, -14 + waveR, 2, 4, coatColor);
  } else if (action === 'walk' || action === 'run' || action === 'crouch_sneak') {
    const armSwing = Math.round(Math.sin(time * (action === 'run' ? 12 : 7)) * 2);
    drawUnit(1 - armSwing + torsoShiftX, -12 + torsoShiftY, 2, 5, coatColor);
  } else if (action !== 'drive_car') {
    drawUnit(2, -12, 2, 5, coatColor);
  }

  if (accessory === 'lantern' && action !== 'drive_car') {
    const lx = bx + effectiveFacing * 6 * s;
    const ly = by + (-10 + bob) * s;
    drawPixelLightHalo(ctx, lx, ly, 12 * s, '#fbbf24', (0.5 + beatPulse * 0.2) * alpha);
    rect(ctx, lx - 1 * s, ly - 3 * s, 3 * s, 4 * s, '#f97316', alpha);
    rect(ctx, lx, ly - 2 * s, 1 * s, 2 * s, '#fef08a', alpha);
  }

  if (accessory === 'camera') {
    drawUnit(1 + torsoShiftX, -12 + torsoShiftY, 4, 3, '#334155');
    drawUnit(2 + torsoShiftX, -11 + torsoShiftY, 2, 2, '#38bdf8');
  }

  // Head & Expressive Face
  const headXOffset = torsoShiftX;
  const headYOffset = headTiltY + torsoShiftY;
  drawUnit(-2 + headXOffset, -21 + headYOffset, 6, 7, '#fde68a');

  // Hair
  if (hairStyle === 'long') {
    const sway = Math.round(Math.sin(time * 3.5) * windStrength * 1.4);
    drawUnit(-3 + headXOffset, -22 + headYOffset, 7, 3, hairColor);
    drawUnit(-4 + headXOffset + sway, -20 + headYOffset, 3, 9, hairColor);
    drawUnit(3 + headXOffset, -21 + headYOffset, 1, 3, hairColor);
  } else if (hairStyle === 'bob') {
    drawUnit(-3 + headXOffset, -22 + headYOffset, 7, 3, hairColor);
    drawUnit(-3 + headXOffset, -20 + headYOffset, 2, 6, hairColor);
    drawUnit(3 + headXOffset, -21 + headYOffset, 1, 3, hairColor);
  } else if (hairStyle === 'spiky') {
    drawUnit(-3 + headXOffset, -22 + headYOffset, 7, 3, hairColor);
    drawUnit(-3 + headXOffset, -24 + headYOffset, 2, 2, hairColor);
    drawUnit(0 + headXOffset, -24 + headYOffset, 2, 2, hairColor);
    drawUnit(3 + headXOffset, -23 + headYOffset, 2, 2, hairColor);
    drawUnit(-3 + headXOffset, -20 + headYOffset, 2, 4, hairColor);
  } else if (hairStyle === 'hood') {
    drawUnit(-4 + headXOffset, -23 + headYOffset, 8, 4, coatColor);
    drawUnit(-4 + headXOffset, -20 + headYOffset, 3, 6, coatColor);
    drawUnit(-2 + headXOffset, -21 + headYOffset, 5, 1, hairColor);
  } else {
    drawUnit(-3 + headXOffset, -22 + headYOffset, 7, 3, hairColor);
    drawUnit(-3 + headXOffset, -20 + headYOffset, 2, 4, hairColor);
    drawUnit(3 + headXOffset, -21 + headYOffset, 1, 2, hairColor);
  }

  if (accessory === 'headphones') {
    drawUnit(-1 + headXOffset, -23 + headYOffset, 4, 1, accentColor);
    drawUnit(-2 + headXOffset, -20 + headYOffset, 2, 3, accentColor);
  }

  // Facial Expressions (clearly readable at scale=2)
  const eyeY = (action === 'look_up' ? -19 : -18) + headYOffset;
  if (emotion === 'love' || emotion === 'happy') {
    // Rosy blush cheek + bright happy eyes
    drawUnit(0 + headXOffset, -16 + headYOffset, 2, 1, '#fb7185', 0.85);
    drawUnit(2 + headXOffset, eyeY, 1, 1, '#0f172a');
    drawUnit(1 + headXOffset, eyeY - 1, 1, 1, '#0f172a');
    drawUnit(2 + headXOffset, -16 + headYOffset, 2, 1, '#9f1239');
  } else if (emotion === 'sad_cry') {
    // Drooping brow + animated streaming pixel tears!
    drawUnit(1 + headXOffset, eyeY - 1, 2, 1, '#0f172a');
    drawUnit(2 + headXOffset, eyeY, 1, 1, '#0f172a');
    const tearPhase = Math.floor((time * 8) % 5);
    drawUnit(2 + headXOffset, eyeY + 1 + (tearPhase % 3), 1, 2, '#38bdf8');
    drawUnit(3 + headXOffset, eyeY + 2 + ((tearPhase + 1) % 4), 1, 2, '#bae6fd');
    drawUnit(1 + headXOffset, -15 + headYOffset, 2, 1, '#78350f');
  } else if (emotion === 'shocked') {
    // Wide white eye + open O mouth
    drawUnit(1 + headXOffset, eyeY - 1, 2, 2, '#ffffff');
    drawUnit(2 + headXOffset, eyeY, 1, 1, '#0f172a');
    drawUnit(2 + headXOffset, -16 + headYOffset, 2, 2, '#991b1b');
  } else if (emotion === 'angry') {
    drawUnit(1 + headXOffset, eyeY - 1, 2, 1, '#7f1d1d');
    drawUnit(2 + headXOffset, eyeY, 1, 1, '#0f172a');
    drawUnit(1 + headXOffset, -15 + headYOffset, 3, 1, '#ffffff');
  } else if (emotion === 'dizzy') {
    drawUnit(1 + headXOffset, eyeY - 1, 1, 1, '#0f172a');
    drawUnit(3 + headXOffset, eyeY - 1, 1, 1, '#0f172a');
    drawUnit(2 + headXOffset, eyeY, 1, 1, '#0f172a');
    drawDizzyStars(ctx, bx + headXOffset * s, by + (-23 + bob + headYOffset) * s, time);
  } else if (emotion === 'singing') {
    if (!blink) {
      drawUnit(2 + headXOffset, eyeY, 1, 1, '#0f172a');
    }
    const mouthOpen = Math.sin(time * 12 + beatPulse * 3) > -0.2 ? 2 : 1;
    drawUnit(2 + headXOffset, -16 + headYOffset, 2, mouthOpen, '#be123c');
  } else {
    if (!blink) {
      drawUnit(2 + headXOffset, eyeY, 1, 1, '#0f172a');
    }
  }

  // Scarf collar & flowing multi-segment scarf tail
  if (action !== 'drive_car') {
    drawUnit(-3 + torsoShiftX, -15 + torsoShiftY, 7, 2, activeScarfColor);
    const tailLen = 6;
    const windDir = -effectiveFacing;
    for (let i = 1; i <= tailLen; i++) {
      const wave = Math.round(
        Math.sin(time * (4.5 + windStrength * 5) - i * 0.7) *
          (0.6 + windStrength * 1.4 + beatPulse * 0.8)
      );
      const sx = bx + effectiveFacing * ((-3 + torsoShiftX) * s) + windDir * i * s;
      const sy = by + (-15 + bob + torsoShiftY) * s + wave * s + Math.floor(i * 0.35) * s;
      rect(ctx, sx, sy, s, s * (i < 4 ? 2 : 1), activeScarfColor, alpha);
    }
  }

  // Umbrella accessory
  if (accessory === 'umbrella' && action !== 'drive_car') {
    const ux = bx + effectiveFacing * 3 * s;
    const uy = by + (-28 + bob) * s;
    rect(ctx, ux, uy + 2 * s, s, 14 * s, '#94a3b8', alpha);
    rect(ctx, ux - 8 * s, uy + 2 * s, 17 * s, 2 * s, accentColor, alpha);
    rect(ctx, ux - 6 * s, uy, 13 * s, 2 * s, accentColor, alpha);
    rect(ctx, ux - 3 * s, uy - 1 * s, 7 * s, 1 * s, '#ffffff', 0.35 * alpha);
    px(ctx, ux, uy - 2 * s, '#cbd5e1', alpha);
  }

  // Comic emote bubble above character head (lift above umbrella canopy when open)
  if (emoteBubble && emoteBubble !== 'none') {
    const umbrellaClearance = accessory === 'umbrella' && action !== 'drive_car' ? -11 * s : 0;
    const bubbleY = by + (-23 + bob + headYOffset) * s + umbrellaClearance;
    drawEmoteBubble(ctx, emoteBubble, bx, bubbleY, time, beatPulse, accentColor);
  }
}
