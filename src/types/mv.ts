export type WorkflowStage = 'script' | 'assets' | 'storyboard';

export type SceneArchetype =
  | 'rainy_street'
  | 'train_platform'
  | 'rooftop_dusk'
  | 'starry_hill'
  | 'ocean_pier'
  | 'memory_room';

export type CharacterAction =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'look_up'
  | 'reach_out'
  | 'ride_moto'
  | 'drive_car'
  | 'crouch_sneak'
  | 'kneel_plead'
  | 'fall_down'
  | 'dance'
  | 'turn_away';

export type CharacterEmotion =
  | 'neutral'
  | 'happy'
  | 'love'
  | 'sad_cry'
  | 'shocked'
  | 'angry'
  | 'dizzy'
  | 'singing';

export type EmoteBubbleType =
  | 'none'
  | 'heart'
  | 'broken_heart'
  | 'question'
  | 'exclamation'
  | 'sweat'
  | 'music'
  | 'sparkle'
  | 'raincloud'
  | 'speech';

export type ChoreographyType =
  | 'solo_journey'
  | 'ride_together'
  | 'meet_exchange'
  | 'sneak_and_caught'
  | 'vehicle_conflict'
  | 'chase_pursuit'
  | 'kneel_and_depart'
  | 'group_dance'
  | 'reminisce_ghost'
  | 'linger_together';

export type SceneLandmarkType =
  | 'none'
  | 'village_huts'
  | 'snack_stall'
  | 'watchtower_guard'
  | 'melon_patch'
  | 'city_road_cross'
  | 'cliff_overlook'
  | 'mirror_frame'
  | 'stage_lights';

export type CameraFraming = 'wide' | 'medium' | 'closeup';

export type ParticlePreset =
  | 'rain'
  | 'fireflies'
  | 'embers'
  | 'sakura'
  | 'snow'
  | 'starlight'
  | 'none';

export type WeatherEffectType =
  | 'clear'
  | 'rain'
  | 'storm_lightning'
  | 'snow'
  | 'petals'
  | 'embers'
  | 'fog_mist'
  | 'starfall'
  | 'aurora_glow'
  | 'sunbeams';

export type TransitionEffect =
  | 'dither_dissolve'
  | 'pixel_wipe'
  | 'iris_circle'
  | 'glitch_tear'
  | 'flash_bloom'
  | 'crt_collapse';

export type LyricAnimationStyle =
  | 'typewriter'
  | 'cinematic_fade'
  | 'bounce_beat'
  | 'float_echo';

export type PixelPropType =
  | 'letter'
  | 'neon_sign'
  | 'clock'
  | 'scarf'
  | 'train'
  | 'shooting_star'
  | 'guitar'
  | 'umbrella'
  | 'coffee_cup'
  | 'camera'
  | 'lantern'
  | 'bicycle'
  | 'motorcycle'
  | 'car'
  | 'flower'
  | 'paper_plane'
  | 'vinyl_record'
  | 'moon'
  | 'waves'
  | 'lighthouse'
  | 'window'
  | 'candle'
  | 'custom_sprite';

export type PropPlacement = 'sky' | 'midground' | 'foreground' | 'character';

export type InteractionType =
  | 'carry_or_hold'
  | 'wind_blown'
  | 'weather_react'
  | 'beat_pulse_emit'
  | 'orbit_or_float'
  | 'character_approach'
  | 'environment_cast';

export interface ShotInteraction {
  type: InteractionType;
  subject: string;
  target: string;
  effectDescription: string;
}

export interface SceneProp {
  type: PixelPropType;
  spriteId?: string; // Links to CustomPixelSprite in PixelAssetPack
  label: string;
  placement: PropPlacement;
  emphasis: number; // 0.5 to 1.3
  interaction?: InteractionType;
}

export interface ScenePalette {
  skyTop: string;
  skyBottom: string;
  farLayer: string;
  midLayer: string;
  ground: string;
  accent: string;
  lightGlow: string;
  characterMain: string;
  characterScarf: string;
}

export interface ParticleLightingConfig {
  preset: ParticlePreset;
  density: number; // 0 to 1
  speed: number; // 0.2 to 2.0
  glowIntensity: number; // 0 to 1
  bloomRadius: number; // 0 to 1
  audioReactivity: number; // 0 to 1
  scanlines: boolean;
  vignette: number; // 0 to 1
}

export interface CustomCharacterDesign {
  name: string;
  role: string;
  bodyColor: string;
  hairColor: string;
  hairStyle: 'short' | 'long' | 'bob' | 'spiky' | 'hood';
  scarfColor: string;
  accentColor: string;
  accessory:
    | 'none'
    | 'umbrella'
    | 'guitar'
    | 'camera'
    | 'satchel'
    | 'lantern'
    | 'headphones';
  description: string;
}

export type CelestialType =
  | 'none'
  | 'sun'
  | 'crescent_moon'
  | 'full_moon'
  | 'aurora'
  | 'stars'
  | 'storm_cloud';

export type HorizonStyle =
  | 'city_neon'
  | 'pine_mountains'
  | 'ocean_horizon'
  | 'rooftop_wires'
  | 'station_canopy'
  | 'warm_window'
  | 'forest_ruins';

export interface CustomEnvironmentBlueprint {
  id: string;
  name: string;
  description: string;
  archetypeFallback: SceneArchetype;
  skyTop: string;
  skyBottom: string;
  celestial: CelestialType;
  horizonStyle: HorizonStyle;
  farColor: string;
  midColor: string;
  groundColor: string;
  accentColor: string;
  glowColor: string;
  reflectiveGround: boolean;
}

export interface CustomPixelSprite {
  id: string;
  name: string;
  description: string;
  width: number; // typically 16
  height: number; // typically 16
  grid: string[]; // rows of palette keys, '.' = transparent
  palette: Record<string, string>; // key -> #RRGGBB
  defaultPlacement: PropPlacement;
  glowColor?: string;
}

export interface PixelAssetPack {
  scriptTitle: string;
  styleNotes: string;
  protagonist: CustomCharacterDesign;
  companion?: CustomCharacterDesign;
  environments: CustomEnvironmentBlueprint[];
  sprites: CustomPixelSprite[];
  weatherSummary: string;
  vfxSummary: string;
}

export type BeatCutType =
  | 'lyric_line'
  | 'beat_drop'
  | 'bridge_pause'
  | 'climax_surge';

export interface ScriptBeat {
  id: string;
  index: number;
  startTime: number;
  endTime: number;
  sectionTag: string;
  beatType: BeatCutType;
  lyricLine: string;
  storyBeat: string;
  environmentIdea: string;
  characterAction: CharacterAction;
  companionPresent: boolean;
  choreography?: ChoreographyType;
  characterEmotion?: CharacterEmotion;
  emoteBubble?: EmoteBubbleType;
  sceneLandmark?: SceneLandmarkType;
  cameraFraming?: CameraFraming;
  propsNeeded: string[];
  weatherIdea: string;
  vfxIdea: string;
  interactionScript: string;
}

export interface MVScript {
  title: string;
  artist: string;
  duration: number;
  bpm: number;
  worldSetting: string;
  overallMood: string;
  storyArc: string;
  protagonistSpec: string;
  companionSpec?: string;
  beats: ScriptBeat[];
}

export interface StoryboardScene {
  id: string;
  title: string;
  chapterLabel: string;
  sectionTag?: string;
  environmentId?: string;
  startTime: number; // seconds
  endTime: number; // seconds
  emotion: string;
  narrativeBeat: string;
  interactionSummary?: string;
  interactions?: ShotInteraction[];
  weatherEffect?: WeatherEffectType;
  archetype: SceneArchetype;
  characterAction: CharacterAction;
  companionPresent: boolean;
  choreography?: ChoreographyType;
  characterEmotion?: CharacterEmotion;
  companionEmotion?: CharacterEmotion;
  emoteBubble?: EmoteBubbleType;
  sceneLandmark?: SceneLandmarkType;
  cameraFraming?: CameraFraming;
  cameraDrift: number; // -1 to 1
  windStrength: number; // 0 to 1
  lyricStyle: LyricAnimationStyle;
  palette: ScenePalette;
  particleConfig: ParticleLightingConfig;
  props: SceneProp[];
}

export interface TransitionKeyframe {
  id: string;
  time: number; // seconds
  duration: number; // seconds (0.3 to 2.5)
  effect: TransitionEffect;
  intensity: number; // 0.2 to 1.5
  label: string;
  tintColor: string;
}

export interface SyncedLyric {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
  subtext?: string;
  emotionWeight: number; // 0 to 1
}

export interface MVProject {
  title: string;
  artist: string;
  duration: number; // seconds
  bpm: number;
  overallMood: string;
  storySummary: string;
  assetPack?: PixelAssetPack;
  scenes: StoryboardScene[];
  keyframes: TransitionKeyframe[];
  lyrics: SyncedLyric[];
}

export interface AudioFrameFeatures {
  bass: number; // 0..1
  mid: number; // 0..1
  treble: number; // 0..1
  energy: number; // 0..1
  beatPulse: number; // 0..1 decaying pulse on onset
  waveform: number[]; // normalized -1..1 samples for mini visualizer
}
