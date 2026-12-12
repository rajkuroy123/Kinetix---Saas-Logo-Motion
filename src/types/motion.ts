export type MotionTemplateId =
  | 'apple-spring'
  | 'brand-presentation'
  | 'linear-beam'
  | 'stripe-glass'
  | 'vercel-pulse'
  | 'stroke-draw'
  | 'raycast-orbit'
  | 'loom-cascade'
  | 'framer-glide'
  | 'saas-loop';

export type AspectRatioId = '16:9' | '1:1' | '9:16' | '21:9';

export type BackgroundPresetId =
  | 'obsidian'
  | 'apple-light'
  | 'silver-glass'
  | 'aurora'
  | 'midnight-blue'
  | 'transparent'
  | 'custom';

export interface LogoAsset {
  id: string;
  name: string;
  kind: 'svg' | 'png';
  url: string;
  rawSvg?: string;
  preparedSvg?: string;
  svgLayerCount: number;
  width: number;
  height: number;
  hasTransparency: boolean;
  dominantColors: string[];
  fileSizeBytes: number;
  isSample?: boolean;
}

export interface MotionSettings {
  templateId: MotionTemplateId;
  duration: number; // seconds for active animation cycle
  loopPause: number; // seconds pause before looping
  speed: number; // playback multiplier
  intensity: number; // 0.3 - 1.6
  stiffness: number; // spring stiffness 80 - 400
  damping: number; // spring damping 8 - 40
  staggerSvgLayers: boolean;
  loop: boolean;
  logoScale: number; // 0.5 - 1.4
}

export interface StageSettings {
  aspectRatio: AspectRatioId;
  backgroundPreset: BackgroundPresetId;
  customBgColor: string;
  showGrid: boolean;
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number;
  reflectionEnabled: boolean;
  specularSweep: boolean;
  lockupEnabled: boolean;
  brandTitle: string;
  brandSubtitle: string;
  lockupLayout: 'horizontal' | 'stacked';
  textColor: 'auto' | 'light' | 'dark';
}

export interface MotionTemplateMeta {
  id: MotionTemplateId;
  name: string;
  subtitle: string;
  badge: string;
  category: 'Entrance' | 'Presentation' | 'SaaS Hero' | 'Vector & Ink' | 'Continuous';
  accent: string;
  recommendedDuration: number;
  recommendedStiffness: number;
  recommendedDamping: number;
  bestFor: string;
}

export interface EvaluatedFrame {
  /** Normalized progress 0..1 of the active motion */
  progress: number;
  /** Logo transform state */
  translateX: number; // px
  translateY: number; // px
  scaleX: number;
  scaleY: number;
  rotateZ: number; // deg
  rotateX: number; // deg (3D)
  rotateY: number; // deg (3D)
  skewX: number; // deg
  opacity: number;
  blurPx: number;
  /** Wipe / mask reveal 0..1 (1 = fully visible) */
  revealProgress: number;
  revealAngleDeg: number;
  /** SVG stroke draw progress 0..1 */
  strokeProgress: number;
  /** SVG fill opacity 0..1 */
  fillOpacity: number;
  /** Specular sheen position -0.5..1.5 */
  sheenPosition: number;
  sheenOpacity: number;
  /** Ambient glow multiplier */
  glowScale: number;
  glowOpacity: number;
  /** Pulse rings (0..1 progress, up to 2 rings) */
  pulseRings: Array<{ progress: number; opacity: number }>;
  /** Light beam sweep x (-1..2) */
  beamPosition: number;
  beamOpacity: number;
  /** Optional brand wordmark lockup state */
  textOpacity: number;
  textTranslateY: number;
  textTranslateX: number;
  textBlurPx: number;
  subtitleOpacity: number;
  subtitleTranslateY: number;
  /** Optional multi-chapter 15s brand presentation state */
  presentation?: PresentationFrameState;
}

export interface FrostShardState {
  x: number; // -1..1 normalized stage offset
  y: number; // -1..1 normalized stage offset
  size: number; // px
  rot: number; // deg
  opacity: number;
  blur: number; // depth-of-field px
  tint: 'ice' | 'brand' | 'warm';
}

export interface PresentationFrameState {
  chapterIndex: number;
  chapterLabel: string;
  glassCardOpacity: number;
  glassCardScale: number;
  guidelinesOpacity: number;
  guidelinesDraw: number;
  paletteOpacity: number;
  paletteProgress: number;
  useCasesOpacity: number;
  useCasesProgress: number;
  cameraYawDeg: number;
  cameraPitchDeg: number;
  cameraZoom: number;
  frostShimmer: number;
  shards: FrostShardState[];
}
