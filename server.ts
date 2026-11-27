import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { computeGranularShotCount } from './src/engine/beatDetector.ts';
import { parseGeminiError, runWithBackoff } from './src/engine/geminiError.ts';
import {
  computeRecommendedSceneCount,
  VALID_PROP_PLACEMENTS,
  VALID_PROP_TYPES,
} from './src/engine/propMatcher.ts';
import { sanitizeMVProject } from './src/engine/storyboardSanitizer.ts';
import { parseLyricsToTimeline } from './src/engine/timelineMath.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
  systemInstruction: string,
  responseSchema: unknown,
  routeTag: string
) {
  const callModel = async (
    model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
    thinkingLevel: ThinkingLevel
  ) =>
    ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel },
        responseMimeType: 'application/json',
        responseSchema,
      },
    });

  let response;
  try {
    response = await runWithBackoff(
      () => callModel('gemini-4-hydrogen', ThinkingLevel.LOW),
      { maxAttempts: 3, baseDelayMs: 900 }
    );
  } catch (primaryErr) {
    const parsedPrimary = parseGeminiError(primaryErr);
    if (!parsedPrimary.isTransient) {
      throw primaryErr;
    }
    console.warn(
      `[${routeTag}] Primary model transient failure, trying gemini-3.1-flash-lite:`,
      parsedPrimary.rawMessage
    );
    response = await runWithBackoff(
      () => callModel('gemini-3.1-flash-lite', ThinkingLevel.MINIMAL),
      { maxAttempts: 2, baseDelayMs: 1000 }
    );
  }

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('AI 返回了空内容，请稍后重试。');
  }
  return JSON.parse(rawJson);
}

function sendRouteError(res: express.Response, routeTag: string, err: unknown) {
  const parsedErr = parseGeminiError(err);
  console.error(`[${routeTag} error]`, parsedErr.status, parsedErr.rawMessage);
  const httpStatus =
    parsedErr.status === 503 ||
    parsedErr.status === 429 ||
    parsedErr.status === 403 ||
    parsedErr.status === 404
      ? parsedErr.status
      : 500;
  return res.status(httpStatus).json({ error: parsedErr.userMessage });
}

function buildAudioAndTextParts(
  promptText: string,
  audioBase64?: unknown,
  audioMimeType?: unknown
) {
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (
    typeof audioBase64 === 'string' &&
    audioBase64.length > 0 &&
    typeof audioMimeType === 'string' &&
    audioMimeType.startsWith('audio/')
  ) {
    parts.push({
      inlineData: {
        mimeType: audioMimeType,
        data: audioBase64,
      },
    });
  }
  parts.push({ text: promptText });
  return parts;
}

function mapSpriteEntries(rawSprite: Record<string, unknown>) {
  const entries = Array.isArray(rawSprite.paletteEntries)
    ? (rawSprite.paletteEntries as Array<{ key?: string; hex?: string }>)
    : [];
  const palette: Record<string, string> = {};
  for (const item of entries) {
    if (item && typeof item.key === 'string' && item.key.trim() && typeof item.hex === 'string') {
      palette[item.key.trim()[0]] = item.hex.trim();
    }
  }
  if (Object.keys(palette).length === 0 && rawSprite.palette && typeof rawSprite.palette === 'object') {
    Object.assign(palette, rawSprite.palette);
  }
  return {
    id: rawSprite.id,
    name: rawSprite.name,
    description: rawSprite.description,
    width: Number(rawSprite.width) || 16,
    height: Number(rawSprite.height) || 16,
    grid: rawSprite.grid,
    palette,
    defaultPlacement: rawSprite.defaultPlacement,
    glowColor: rawSprite.glowColor,
  };
}

const CHARACTER_DESIGN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    role: { type: Type.STRING },
    bodyColor: { type: Type.STRING },
    hairColor: { type: Type.STRING },
    hairStyle: { type: Type.STRING },
    scarfColor: { type: Type.STRING },
    accentColor: { type: Type.STRING },
    accessory: { type: Type.STRING },
    description: { type: Type.STRING },
  },
  required: [
    'name',
    'role',
    'bodyColor',
    'hairColor',
    'hairStyle',
    'scarfColor',
    'accentColor',
    'accessory',
    'description',
  ],
};

const ENVIRONMENT_BLUEPRINT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    name: { type: Type.STRING },
    description: { type: Type.STRING },
    archetypeFallback: { type: Type.STRING },
    skyTop: { type: Type.STRING },
    skyBottom: { type: Type.STRING },
    celestial: { type: Type.STRING },
    horizonStyle: { type: Type.STRING },
    farColor: { type: Type.STRING },
    midColor: { type: Type.STRING },
    groundColor: { type: Type.STRING },
    accentColor: { type: Type.STRING },
    glowColor: { type: Type.STRING },
    reflectiveGround: { type: Type.BOOLEAN },
  },
  required: [
    'id',
    'name',
    'description',
    'archetypeFallback',
    'skyTop',
    'skyBottom',
    'celestial',
    'horizonStyle',
    'farColor',
    'midColor',
    'groundColor',
    'accentColor',
    'glowColor',
    'reflectiveGround',
  ],
};

const SPRITE_ASSET_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    name: { type: Type.STRING },
    description: { type: Type.STRING },
    width: { type: Type.INTEGER },
    height: { type: Type.INTEGER },
    paletteEntries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          key: { type: Type.STRING },
          hex: { type: Type.STRING },
        },
        required: ['key', 'hex'],
      },
    },
    grid: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    defaultPlacement: { type: Type.STRING },
    glowColor: { type: Type.STRING },
  },
  required: [
    'id',
    'name',
    'description',
    'width',
    'height',
    'paletteEntries',
    'grid',
    'defaultPlacement',
  ],
};

const STORYBOARD_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    artist: { type: Type.STRING },
    bpm: { type: Type.NUMBER },
    overallMood: { type: Type.STRING },
    storySummary: { type: Type.STRING },
    scenes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          chapterLabel: { type: Type.STRING },
          sectionTag: { type: Type.STRING },
          environmentId: { type: Type.STRING },
          startTime: { type: Type.NUMBER },
          endTime: { type: Type.NUMBER },
          emotion: { type: Type.STRING },
          narrativeBeat: { type: Type.STRING },
          interactionSummary: { type: Type.STRING },
          weatherEffect: { type: Type.STRING },
          archetype: { type: Type.STRING },
          characterAction: { type: Type.STRING },
          companionPresent: { type: Type.BOOLEAN },
          choreography: { type: Type.STRING },
          characterEmotion: { type: Type.STRING },
          companionEmotion: { type: Type.STRING },
          emoteBubble: { type: Type.STRING },
          sceneLandmark: { type: Type.STRING },
          cameraFraming: { type: Type.STRING },
          cameraDrift: { type: Type.NUMBER },
          windStrength: { type: Type.NUMBER },
          lyricStyle: { type: Type.STRING },
          palette: {
            type: Type.OBJECT,
            properties: {
              skyTop: { type: Type.STRING },
              skyBottom: { type: Type.STRING },
              farLayer: { type: Type.STRING },
              midLayer: { type: Type.STRING },
              ground: { type: Type.STRING },
              accent: { type: Type.STRING },
              lightGlow: { type: Type.STRING },
              characterMain: { type: Type.STRING },
              characterScarf: { type: Type.STRING },
            },
            required: [
              'skyTop',
              'skyBottom',
              'farLayer',
              'midLayer',
              'ground',
              'accent',
              'lightGlow',
              'characterMain',
              'characterScarf',
            ],
          },
          particleConfig: {
            type: Type.OBJECT,
            properties: {
              preset: { type: Type.STRING },
              density: { type: Type.NUMBER },
              speed: { type: Type.NUMBER },
              glowIntensity: { type: Type.NUMBER },
              bloomRadius: { type: Type.NUMBER },
              audioReactivity: { type: Type.NUMBER },
              scanlines: { type: Type.BOOLEAN },
              vignette: { type: Type.NUMBER },
            },
            required: [
              'preset',
              'density',
              'speed',
              'glowIntensity',
              'bloomRadius',
              'audioReactivity',
              'scanlines',
              'vignette',
            ],
          },
          props: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                spriteId: { type: Type.STRING },
                label: { type: Type.STRING },
                placement: { type: Type.STRING },
                emphasis: { type: Type.NUMBER },
                interaction: { type: Type.STRING },
              },
              required: ['type', 'label', 'placement', 'emphasis', 'interaction'],
            },
          },
          interactions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                subject: { type: Type.STRING },
                target: { type: Type.STRING },
                effectDescription: { type: Type.STRING },
              },
              required: ['type', 'subject', 'target', 'effectDescription'],
            },
          },
        },
        required: [
          'id',
          'title',
          'chapterLabel',
          'sectionTag',
          'startTime',
          'endTime',
          'emotion',
          'narrativeBeat',
          'interactionSummary',
          'weatherEffect',
          'archetype',
          'characterAction',
          'companionPresent',
          'choreography',
          'characterEmotion',
          'companionEmotion',
          'emoteBubble',
          'sceneLandmark',
          'cameraFraming',
          'cameraDrift',
          'windStrength',
          'lyricStyle',
          'palette',
          'particleConfig',
          'props',
        ],
      },
    },
    keyframes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          time: { type: Type.NUMBER },
          duration: { type: Type.NUMBER },
          effect: { type: Type.STRING },
          intensity: { type: Type.NUMBER },
          label: { type: Type.STRING },
          tintColor: { type: Type.STRING },
        },
        required: ['id', 'time', 'duration', 'effect', 'intensity', 'label', 'tintColor'],
      },
    },
    lyrics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          startTime: { type: Type.NUMBER },
          endTime: { type: Type.NUMBER },
          text: { type: Type.STRING },
          subtext: { type: Type.STRING },
          emotionWeight: { type: Type.NUMBER },
        },
        required: ['id', 'startTime', 'endTime', 'text', 'emotionWeight'],
      },
    },
  },
  required: [
    'title',
    'artist',
    'bpm',
    'overallMood',
    'storySummary',
    'scenes',
    'keyframes',
    'lyrics',
  ],
};

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // STAGE 1: Audio + Lyrics -> Editable Granular MVScript
  app.post('/api/generate-script', async (req, res) => {
    try {
      const {
        title = 'Untitled Song',
        artist = 'Independent Artist',
        lyrics = '',
        duration = 44,
        bpm = 96,
        beatMarkers = [],
        audioBase64,
        audioMimeType,
        refinementNote,
        currentScript,
      } = req.body ?? {};

      if (!lyrics || typeof lyrics !== 'string' || lyrics.trim().length < 4) {
        return res.status(400).json({
          error: '请提供歌词文本（支持 LRC 时间轴或纯文本分段）以生成分镜脚本。',
        });
      }

      const safeDuration = Math.max(10, Math.min(600, Number(duration) || 44));
      const lyricLines = lyrics
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      const safeBeats = Array.isArray(beatMarkers)
        ? beatMarkers.filter((n) => typeof n === 'number' && Number.isFinite(n))
        : [];
      const rec = computeGranularShotCount(safeDuration, lyricLines.length, safeBeats.length);

      const ai = getGeminiClient();

      const systemInstruction = `You are a visionary music video screenwriter and pixel-art director.
Start ONLY from the uploaded song's audio and lyrics—do NOT rely on generic cliché templates. Invent an original story world, character identity, concrete props, dynamic weather, VFX, and animated character-to-character acting!

Rules:
- Split the song evenly and continuously across the ENTIRE [0, ${safeDuration.toFixed(1)}] timeline into ${rec.min} to ${rec.max} (aim for ${rec.target}) fine-grained dramatic shots ("beats") without gaps or any overlong frozen ending.
- Stage concrete lyric nouns/verbs physically rather than static walking:
  - Riding bikes/motorcycles together -> choreography="ride_together", characterAction="ride_moto", propsNeeded includes "motorcycle".
  - Meeting/giving gifts/buying snacks at a shop -> choreography="meet_exchange", sceneLandmark="snack_stall", emoteBubble="heart".
  - Sneaking/stealing/pranking and getting caught -> choreography="sneak_and_caught", sceneLandmark="watchtower_guard" or "melon_patch", characterAction="crouch_sneak", emoteBubble="sweat".
  - Sudden car arrival/breakup conflict -> choreography="vehicle_conflict", sceneLandmark="city_road_cross", characterAction="fall_down", characterEmotion="dizzy", emoteBubble="question", propsNeeded includes "car".
  - Chasing departing vehicle or lover -> choreography="chase_pursuit", characterAction="run", characterEmotion="sad_cry", emoteBubble="exclamation".
  - Kneeling/pleading/heartbreak -> choreography="kneel_and_depart", characterAction="kneel_plead", characterEmotion="sad_cry", emoteBubble="broken_heart".
  - Joyful village/crowd dance -> choreography="group_dance", sceneLandmark="village_huts" or "stage_lights", characterAction="dance", emoteBubble="music".
  - Lonely crying or mirror reminiscence -> choreography="reminisce_ghost", sceneLandmark="mirror_frame" or "none", characterEmotion="sad_cry", emoteBubble="raincloud".
- Every beat MUST specify valid enum values strictly from:
  - "beatType": "lyric_line", "beat_drop", "bridge_pause", "climax_surge"
  - "characterAction": "idle", "walk", "run", "sit", "look_up", "reach_out", "ride_moto", "drive_car", "crouch_sneak", "kneel_plead", "fall_down", "dance", "turn_away"
  - "choreography": "solo_journey", "ride_together", "meet_exchange", "sneak_and_caught", "vehicle_conflict", "chase_pursuit", "kneel_and_depart", "group_dance", "reminisce_ghost", "linger_together"
  - "characterEmotion": "neutral", "happy", "love", "sad_cry", "shocked", "angry", "dizzy", "singing"
  - "emoteBubble": "none", "heart", "broken_heart", "question", "exclamation", "sweat", "music", "sparkle", "raincloud", "speech"
  - "sceneLandmark": "none", "village_huts", "snack_stall", "watchtower_guard", "melon_patch", "city_road_cross", "cliff_overlook", "mirror_frame", "stage_lights"
  - "cameraFraming": "wide", "medium", "closeup"
  - "propsNeeded": 1-3 specific concrete items drawn from this song's lyrics or story world
  - "interactionScript": concrete description of how character, companion, props, landmark, and weather act together physically in this shot.`;

      const promptText = `Song Title: ${title}
Artist: ${artist}
Duration: ${safeDuration.toFixed(1)}s | Estimated BPM: ${bpm}
Detected Audio Beat Drops (seconds): ${safeBeats.length > 0 ? safeBeats.join(', ') : 'infer from lyrics & phrasing'}
Lyrics:
${lyrics}
${currentScript && refinementNote ? `\nExisting Script JSON:\n${JSON.stringify(currentScript)}\n\nUser Refinement Request (apply carefully):\n${refinementNote}` : ''}

Produce the granular MVScript JSON in Chinese (with bilingual section tags if helpful), ensuring the final beat reaches endTime=${safeDuration.toFixed(1)}.`;

      const scriptSchema = {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          artist: { type: Type.STRING },
          bpm: { type: Type.NUMBER },
          worldSetting: { type: Type.STRING },
          overallMood: { type: Type.STRING },
          storyArc: { type: Type.STRING },
          protagonistSpec: { type: Type.STRING },
          companionSpec: { type: Type.STRING },
          beats: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                index: { type: Type.INTEGER },
                startTime: { type: Type.NUMBER },
                endTime: { type: Type.NUMBER },
                sectionTag: { type: Type.STRING },
                beatType: { type: Type.STRING },
                lyricLine: { type: Type.STRING },
                storyBeat: { type: Type.STRING },
                environmentIdea: { type: Type.STRING },
                characterAction: { type: Type.STRING },
                companionPresent: { type: Type.BOOLEAN },
                choreography: { type: Type.STRING },
                characterEmotion: { type: Type.STRING },
                emoteBubble: { type: Type.STRING },
                sceneLandmark: { type: Type.STRING },
                cameraFraming: { type: Type.STRING },
                propsNeeded: { type: Type.ARRAY, items: { type: Type.STRING } },
                weatherIdea: { type: Type.STRING },
                vfxIdea: { type: Type.STRING },
                interactionScript: { type: Type.STRING },
              },
              required: [
                'id',
                'index',
                'startTime',
                'endTime',
                'sectionTag',
                'beatType',
                'lyricLine',
                'storyBeat',
                'environmentIdea',
                'characterAction',
                'companionPresent',
                'choreography',
                'characterEmotion',
                'emoteBubble',
                'sceneLandmark',
                'cameraFraming',
                'propsNeeded',
                'weatherIdea',
                'vfxIdea',
                'interactionScript',
              ],
            },
          },
        },
        required: [
          'title',
          'artist',
          'bpm',
          'worldSetting',
          'overallMood',
          'storyArc',
          'protagonistSpec',
          'beats',
        ],
      };

      const parts = buildAudioAndTextParts(promptText, audioBase64, audioMimeType);
      const parsed = await generateStructuredJson(
        ai,
        parts,
        systemInstruction,
        scriptSchema,
        'api/generate-script'
      );
      parsed.duration = safeDuration;
      if (Array.isArray(parsed.beats) && parsed.beats.length > 0) {
        const lastIdx = parsed.beats.length - 1;
        parsed.beats[0].startTime = 0;
        parsed.beats[lastIdx].endTime = safeDuration;
      }
      return res.json(parsed);
    } catch (err) {
      return sendRouteError(res, 'api/generate-script', err);
    }
  });

  // STAGE 2: Confirmed MVScript -> Bespoke PixelAssetPack (Characters, Environments, 16x16 Pixel Sprites)
  app.post('/api/generate-assets', async (req, res) => {
    try {
      const { script, targetAsset, currentAssetPack } = req.body ?? {};
      if (!script || !Array.isArray(script.beats) || script.beats.length === 0) {
        return res.status(400).json({
          error: '请先确认分镜脚本，再根据脚本生成专属像素资产。',
        });
      }

      const ai = getGeminiClient();

      if (targetAsset && currentAssetPack && targetAsset.kind === 'sprite') {
        const singleSpriteSystem = `You are a pixel-art sprite smith. Design ONE crisp 16x16 pixel-art sprite matching the user's description.
Output a 16-row "grid" where each row has exactly 16 characters. Use "." for transparent pixels and single uppercase letters (e.g. A, B, C, D) mapped in "paletteEntries" with valid #RRGGBB hex codes. Make the silhouette clearly recognizable!
Choose "defaultPlacement" strictly from: "sky", "midground", "foreground", "character".`;

        const singlePrompt = `Song World: ${script.worldSetting}
Sprite ID: ${targetAsset.id}
User Edit / Redraw Request: ${targetAsset.instruction}
Existing Sprite Context: ${JSON.stringify(
          (currentAssetPack.sprites ?? []).find((s: { id: string }) => s.id === targetAsset.id) ?? {}
        )}`;

        const rawSp = await generateStructuredJson(
          ai,
          [{ text: singlePrompt }],
          singleSpriteSystem,
          SPRITE_ASSET_SCHEMA,
          'api/generate-assets:sprite'
        );
        return res.json({ sprite: mapSpriteEntries(rawSp) });
      }

      const systemInstruction = `You are a master 16-bit pixel-art concept designer and sprite artist.
Given the confirmed MVScript, synthesize an original, cohesive PixelAssetPack tailored specifically to this song's world, story, characters, environments, and props. Do NOT reuse unrelated boilerplate.

Rules:
- Design "protagonist" (and "companion" if any beat has companionPresent=true):
  - "hairStyle" strictly from: "short", "long", "bob", "spiky", "hood"
  - "accessory" strictly from: "none", "umbrella", "guitar", "camera", "satchel", "lantern", "headphones"
  - All colors in valid #RRGGBB hex.
- Design 3 to 6 distinct "environments" covering all environmentIdea settings in the script:
  - "archetypeFallback" strictly from: "rainy_street", "train_platform", "rooftop_dusk", "starry_hill", "ocean_pier", "memory_room"
  - "celestial" strictly from: "none", "sun", "crescent_moon", "full_moon", "aurora", "stars", "storm_cloud"
  - "horizonStyle" strictly from: "city_neon", "pine_mountains", "ocean_horizon", "rooftop_wires", "station_canopy", "warm_window", "forest_ruins"
- Design 5 to 8 unique 16x16 "sprites" covering every key prop mentioned in script.beats[].propsNeeded:
  - Each sprite has width=16, height=16, exactly 16 grid strings of length 16 using "." for transparent and palette keys (single uppercase letters A-Z) defined in "paletteEntries" with #RRGGBB hex values. Draw recognizable, charming pixel silhouettes!
  - "defaultPlacement" strictly from: "sky", "midground", "foreground", "character".`;

      const promptText = `Confirmed MVScript:
${JSON.stringify(script)}
${targetAsset?.instruction ? `\nAdditional User Asset Instruction:\n${targetAsset.instruction}` : ''}

Generate the bespoke PixelAssetPack JSON.`;

      const assetPackSchema = {
        type: Type.OBJECT,
        properties: {
          scriptTitle: { type: Type.STRING },
          styleNotes: { type: Type.STRING },
          protagonist: CHARACTER_DESIGN_SCHEMA,
          companion: CHARACTER_DESIGN_SCHEMA,
          environments: {
            type: Type.ARRAY,
            items: ENVIRONMENT_BLUEPRINT_SCHEMA,
          },
          sprites: {
            type: Type.ARRAY,
            items: SPRITE_ASSET_SCHEMA,
          },
          weatherSummary: { type: Type.STRING },
          vfxSummary: { type: Type.STRING },
        },
        required: [
          'scriptTitle',
          'styleNotes',
          'protagonist',
          'environments',
          'sprites',
          'weatherSummary',
          'vfxSummary',
        ],
      };

      const parsed = await generateStructuredJson(
        ai,
        [{ text: promptText }],
        systemInstruction,
        assetPackSchema,
        'api/generate-assets'
      );

      if (Array.isArray(parsed.sprites)) {
        parsed.sprites = parsed.sprites.map(mapSpriteEntries);
      }
      return res.json(parsed);
    } catch (err) {
      return sendRouteError(res, 'api/generate-assets', err);
    }
  });

  // STAGE 3: Confirmed MVScript + Confirmed PixelAssetPack -> Granular Interactive Storyboard MVProject
  app.post('/api/generate-storyboard', async (req, res) => {
    try {
      const {
        script,
        assetPack,
        lyrics = '',
        duration = 44,
        beatMarkers = [],
        audioBase64,
        audioMimeType,
      } = req.body ?? {};

      if (!script || !assetPack) {
        return res.status(400).json({
          error: '缺少已确认的分镜脚本或像素资产库，请按步骤确认后再生成分镜。',
        });
      }

      const safeDuration = Math.max(10, Math.min(600, Number(duration) || script.duration || 44));
      const safeBeats = Array.isArray(beatMarkers)
        ? beatMarkers.filter((n: unknown) => typeof n === 'number' && Number.isFinite(n))
        : [];
      const shotRec = computeGranularShotCount(
        safeDuration,
        Math.max(script.beats?.length || 8, 8),
        safeBeats.length
      );
      const ai = getGeminiClient();

      const envIds = (assetPack.environments ?? []).map((e: { id: string }) => e.id);
      const spriteList = (assetPack.sprites ?? []).map((s: { id: string; name: string }) => `${s.id} (${s.name})`);

      const systemInstruction = `You are a pixel-art MV director assembling the executable storyboard from the confirmed MVScript and PixelAssetPack.
CRITICAL TIMELINE COVERAGE RULE:
- Produce AT LEAST ${Math.max(script.beats?.length || 10, shotRec.min)} scenes (1 scene per script beat, up to ${shotRec.max}) covering the FULL timeline [0, ${safeDuration.toFixed(1)}] continuously without gaps.
- NEVER collapse multiple verses or chorus sections into a single long trailing scene! Keep each scene crisp (typically 3-10 seconds) all the way to ${safeDuration.toFixed(1)}s.

CRITICAL ACTING & BINDING RULES:
- For every scene, set "environmentId" strictly to one of the confirmed assetPack environment IDs: ${envIds.join(', ')}.
- Set "archetype" from: "rainy_street", "train_platform", "rooftop_dusk", "starry_hill", "ocean_pier", "memory_room".
- Set "choreography" strictly from: "solo_journey", "ride_together", "meet_exchange", "sneak_and_caught", "vehicle_conflict", "chase_pursuit", "kneel_and_depart", "group_dance", "reminisce_ghost", "linger_together".
- Set "characterAction" strictly from: "idle", "walk", "run", "sit", "look_up", "reach_out", "ride_moto", "drive_car", "crouch_sneak", "kneel_plead", "fall_down", "dance", "turn_away".
- Set "characterEmotion" and "companionEmotion" strictly from: "neutral", "happy", "love", "sad_cry", "shocked", "angry", "dizzy", "singing".
- Set "emoteBubble" strictly from: "none", "heart", "broken_heart", "question", "exclamation", "sweat", "music", "sparkle", "raincloud", "speech".
- Set "sceneLandmark" strictly from: "none", "village_huts", "snack_stall", "watchtower_guard", "melon_patch", "city_road_cross", "cliff_overlook", "mirror_frame", "stage_lights".
- Set "cameraFraming" strictly from: "wide", "medium", "closeup".
- For every scene's "props" (1-3 items), prioritize using confirmed custom sprites ("type": "custom_sprite", "spriteId" from [${spriteList.join(', ')}]) or built-in types from [${VALID_PROP_TYPES.join(', ')}] (including "motorcycle" and "car" when lyrics mention riding or luxury cars!).
- Set "weatherEffect" strictly from: "clear", "rain", "storm_lightning", "snow", "petals", "embers", "fog_mist", "starfall", "aurora_glow", "sunbeams".
- Set each prop's "interaction" AND "interactions[].type" strictly from: "carry_or_hold", "wind_blown", "weather_react", "beat_pulse_emit", "orbit_or_float", "character_approach", "environment_cast".
- Write a vivid Chinese "interactionSummary" for EVERY scene describing character, props, landmark, and weather acting together!
- Set particleConfig.preset from: "rain", "fireflies", "embers", "sakura", "snow", "starlight", "none".
- Set lyricStyle from: "typewriter", "cinematic_fade", "bounce_beat", "float_echo".
- Place transition keyframes on major scene cuts & beat drops (${safeBeats.join(', ')}) with effects from: "dither_dissolve", "pixel_wipe", "iris_circle", "glitch_tear", "flash_bloom", "crt_collapse".`;

      const promptText = `Duration: ${safeDuration.toFixed(1)}s
Confirmed MVScript:
${JSON.stringify(script)}

Confirmed PixelAssetPack (environment IDs and sprites—omit large grids here, reference by ID):
Protagonist: ${JSON.stringify(assetPack.protagonist)}
Companion: ${JSON.stringify(assetPack.companion ?? null)}
Environments: ${JSON.stringify(assetPack.environments)}
Sprites: ${JSON.stringify((assetPack.sprites ?? []).map((s: { id: string; name: string; defaultPlacement: string; description: string }) => ({ id: s.id, name: s.name, defaultPlacement: s.defaultPlacement, description: s.description })))}

Raw Lyrics:
${lyrics}

Generate the complete, full-duration (${safeDuration.toFixed(1)}s), kinetic MVProject storyboard JSON with expressive acting and choreography.`;

      const parts = buildAudioAndTextParts(promptText, audioBase64, audioMimeType);
      const parsed = await generateStructuredJson(
        ai,
        parts,
        systemInstruction,
        STORYBOARD_SCHEMA,
        'api/generate-storyboard'
      );
      const fallbackLyrics =
        Array.isArray(parsed.lyrics) && parsed.lyrics.length > 0
          ? parsed.lyrics
          : parseLyricsToTimeline(String(lyrics || ''), safeDuration);
      const normalized = sanitizeMVProject(
        {
          ...parsed,
          lyrics: fallbackLyrics,
          assetPack,
          duration: safeDuration,
        },
        safeDuration
      );
      return res.json(normalized);
    } catch (err) {
      return sendRouteError(res, 'api/generate-storyboard', err);
    }
  });

  // STAGE 3 -> Targeted Storyboard Revision by Natural Language Request
  app.post('/api/revise-storyboard', async (req, res) => {
    try {
      const { project, instruction, selectedSceneId } = req.body ?? {};
      if (!project || !Array.isArray(project.scenes) || !instruction || typeof instruction !== 'string') {
        return res.status(400).json({
          error: '请输入针对分镜的具体修改意见后再重新生成。',
        });
      }

      const safeDuration = Math.max(10, Number(project.duration) || 44);
      const ai = getGeminiClient();

      const compactProject = {
        ...project,
        assetPack: project.assetPack
          ? {
              ...project.assetPack,
              sprites: (project.assetPack.sprites ?? []).map((s: { id: string; name: string; defaultPlacement: string }) => ({
                id: s.id,
                name: s.name,
                defaultPlacement: s.defaultPlacement,
              })),
            }
          : undefined,
      };

      const systemInstruction = `You are a pixel-art MV director performing a targeted revision on an existing MVProject storyboard based on the user's critique.
Preserve untouched parts cleanly while applying every requested change across full duration [0, ${safeDuration.toFixed(1)}]s without collapsing scenes.
Keep valid enum values:
- choreography: "solo_journey", "ride_together", "meet_exchange", "sneak_and_caught", "vehicle_conflict", "chase_pursuit", "kneel_and_depart", "group_dance", "reminisce_ghost", "linger_together"
- characterAction: "idle", "walk", "run", "sit", "look_up", "reach_out", "ride_moto", "drive_car", "crouch_sneak", "kneel_plead", "fall_down", "dance", "turn_away"
- characterEmotion / companionEmotion: "neutral", "happy", "love", "sad_cry", "shocked", "angry", "dizzy", "singing"
- emoteBubble: "none", "heart", "broken_heart", "question", "exclamation", "sweat", "music", "sparkle", "raincloud", "speech"
- sceneLandmark: "none", "village_huts", "snack_stall", "watchtower_guard", "melon_patch", "city_road_cross", "cliff_overlook", "mirror_frame", "stage_lights"
- cameraFraming: "wide", "medium", "closeup"
- weatherEffect: "clear", "rain", "storm_lightning", "snow", "petals", "embers", "fog_mist", "starfall", "aurora_glow", "sunbeams"
- interaction: "carry_or_hold", "wind_blown", "weather_react", "beat_pulse_emit", "orbit_or_float", "character_approach", "environment_cast"
- archetype: "rainy_street", "train_platform", "rooftop_dusk", "starry_hill", "ocean_pier", "memory_room"
- particleConfig.preset: "rain", "fireflies", "embers", "sakura", "snow", "starlight", "none"
- keyframe effect: "dither_dissolve", "pixel_wipe", "iris_circle", "glitch_tear", "flash_bloom", "crt_collapse".`;

      const promptText = `Current Storyboard JSON:
${JSON.stringify(compactProject)}

Currently Focused Scene ID: ${selectedSceneId || 'none'}
User Revision Instruction:
${instruction}

Return the complete revised MVProject JSON (without dropping assetPack references).`;

      const parsed = await generateStructuredJson(
        ai,
        [{ text: promptText }],
        systemInstruction,
        STORYBOARD_SCHEMA,
        'api/revise-storyboard'
      );
      const normalized = sanitizeMVProject(
        {
          ...parsed,
          assetPack: project.assetPack,
          duration: safeDuration,
        },
        safeDuration
      );
      return res.json(normalized);
    } catch (err) {
      return sendRouteError(res, 'api/revise-storyboard', err);
    }
  });

  // Legacy one-shot endpoint retained for compatibility
  app.post('/api/analyze-mv', async (req, res) => {
    try {
      const {
        title = 'Untitled Song',
        artist = 'Independent Artist',
        lyrics = '',
        duration = 45,
        audioBase64,
        audioMimeType,
      } = req.body ?? {};

      if (!lyrics || typeof lyrics !== 'string' || lyrics.trim().length < 4) {
        return res.status(400).json({
          error: '请提供歌词文本（支持 LRC 时间轴或纯文本分句）以生成情感故事分镜。',
        });
      }

      const safeDuration = Math.max(10, Math.min(600, Number(duration) || 45));
      const lyricLines = lyrics
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      const sceneRec = computeRecommendedSceneCount(safeDuration, lyricLines.length);
      const ai = getGeminiClient();

      const systemInstruction = `You are an acclaimed pixel-art music video director and narrative storyboard architect.
Analyze the user's song lyrics (and uploaded audio track if provided) and produce a richly paced procedural pixel-art MV storyboard spanning exact duration ${safeDuration.toFixed(1)} seconds (${sceneRec.min}-${sceneRec.max} scenes, target ${sceneRec.target}).
Include "weatherEffect" and "interactionSummary" for every scene.
Valid prop types: ${VALID_PROP_TYPES.map((t) => `"${t}"`).join(', ')}.
Valid prop placements: ${VALID_PROP_PLACEMENTS.map((p) => `"${p}"`).join(', ')}.`;

      const promptText = `Song Title: ${title}
Artist: ${artist}
Total Duration: ${safeDuration.toFixed(1)}s
Lyrics:
${lyrics}`;

      const parts = buildAudioAndTextParts(promptText, audioBase64, audioMimeType);
      const parsed = await generateStructuredJson(
        ai,
        parts,
        systemInstruction,
        STORYBOARD_SCHEMA,
        'api/analyze-mv'
      );
      parsed.duration = safeDuration;
      return res.json(parsed);
    } catch (err) {
      return sendRouteError(res, 'api/analyze-mv', err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`PixelFrame MV Studio server running at http://localhost:${PORT}`);
  });
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

startServer().catch((err) => {
  console.error('[server startup error]', err);
  process.exit(1);
});
