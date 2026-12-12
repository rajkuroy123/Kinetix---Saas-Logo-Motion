import { EvaluatedFrame, FrostShardState, MotionSettings } from '../types/motion';
import {
  clamp01,
  easeInOutCubic,
  easeOutExpo,
  easeOutQuint,
  evaluateSpring,
  lerp,
  subProgress,
} from './springPhysics';

/** Deterministic seeded PRNG (0..1) — seek-safe for closed-form frame evaluation */
function seededUnit(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Deterministic motion evaluator: given elapsed time (seconds within active cycle)
 * and MotionSettings, produces exact hardware-friendly transform, optical, and
 * shader-like values at 60fps+ with zero frame drift and full timeline scrubbing.
 */
export function evaluateMotionFrame(
  activeTimeSec: number,
  settings: MotionSettings
): EvaluatedFrame {
  const duration = Math.max(0.4, settings.duration);
  const p = clamp01(activeTimeSec / duration);
  const intensity = settings.intensity;
  const stiffness = settings.stiffness;
  const damping = settings.damping;

  // Base spring time scaled so spring completes nicely inside ~65-75% of duration
  const springTime = (p * duration) / Math.max(0.75, duration * 0.55);
  const springVal = evaluateSpring(springTime, stiffness, damping, 1);

  // Default neutral frame
  const frame: EvaluatedFrame = {
    progress: p,
    translateX: 0,
    translateY: 0,
    scaleX: 1,
    scaleY: 1,
    rotateZ: 0,
    rotateX: 0,
    rotateY: 0,
    skewX: 0,
    opacity: 1,
    blurPx: 0,
    revealProgress: 1,
    revealAngleDeg: 115,
    strokeProgress: 1,
    fillOpacity: 1,
    sheenPosition: -0.6,
    sheenOpacity: 0,
    glowScale: 1,
    glowOpacity: 0.75,
    pulseRings: [],
    beamPosition: -0.5,
    beamOpacity: 0,
    textOpacity: 1,
    textTranslateY: 0,
    textTranslateX: 0,
    textBlurPx: 0,
    subtitleOpacity: 1,
    subtitleTranslateY: 0,
  };

  // Wordmark lockup entrance helper (starts slightly after logo begins)
  const applyStandardLockup = (startAt = 0.24, horizontalOffset = 18) => {
    const tp = subProgress(p, startAt, Math.min(0.92, startAt + 0.48));
    const tSpring = evaluateSpring(tp * 1.35, stiffness * 0.95, Math.max(16, damping + 2));
    frame.textOpacity = easeOutQuint(subProgress(tp, 0, 0.55));
    frame.textTranslateY = lerp(16 * intensity, 0, tSpring);
    frame.textTranslateX = lerp(horizontalOffset * 0.35 * intensity, 0, tSpring);
    frame.textBlurPx = lerp(8 * intensity, 0, easeOutQuint(subProgress(tp, 0, 0.65)));

    const sp = subProgress(p, startAt + 0.1, Math.min(0.98, startAt + 0.58));
    const sEase = easeOutQuint(sp);
    frame.subtitleOpacity = easeOutQuint(subProgress(sp, 0, 0.65));
    frame.subtitleTranslateY = lerp(10 * intensity, 0, sEase);
  };

  switch (settings.templateId) {
    case 'apple-spring': {
      const fade = easeOutQuint(subProgress(p, 0, 0.24));
      frame.opacity = fade;
      const scale = lerp(1 - 0.36 * intensity, 1, springVal);
      frame.scaleX = scale;
      frame.scaleY = scale;
      frame.translateY = lerp(28 * intensity, 0, springVal);
      frame.rotateX = lerp(16 * intensity, 0, springVal);
      frame.blurPx = lerp(12 * intensity, 0, easeOutQuint(subProgress(p, 0, 0.35)));

      // Specular sweep after spring lands
      const sheenP = subProgress(p, 0.36, 0.88);
      if (sheenP > 0 && sheenP < 1) {
        frame.sheenPosition = lerp(-0.35, 1.35, easeInOutCubic(sheenP));
        frame.sheenOpacity = Math.sin(sheenP * Math.PI) * 0.72;
      }

      frame.glowOpacity = lerp(0.1, 0.85, easeOutQuint(subProgress(p, 0.08, 0.6)));
      frame.glowScale = lerp(0.75, 1.05, springVal);
      applyStandardLockup(0.24, 14);
      break;
    }

    case 'linear-beam': {
      const reveal = easeOutExpo(subProgress(p, 0.06, 0.62));
      frame.revealProgress = reveal;
      frame.revealAngleDeg = 112;
      frame.opacity = easeOutQuint(subProgress(p, 0.02, 0.22));
      const scale = lerp(1 - 0.1 * intensity, 1, easeOutQuint(subProgress(p, 0.05, 0.75)));
      frame.scaleX = scale;
      frame.scaleY = scale;
      frame.blurPx = lerp(10 * intensity, 0, easeOutQuint(subProgress(p, 0.08, 0.52)));

      // Sweeping laser beam
      const beamP = subProgress(p, 0.04, 0.64);
      if (beamP > 0 && beamP < 1) {
        frame.beamPosition = lerp(-0.25, 1.25, easeInOutCubic(beamP));
        frame.beamOpacity = Math.sin(beamP * Math.PI) * 0.95;
      }

      const sheenP = subProgress(p, 0.35, 0.82);
      if (sheenP > 0 && sheenP < 1) {
        frame.sheenPosition = lerp(-0.3, 1.3, easeInOutCubic(sheenP));
        frame.sheenOpacity = Math.sin(sheenP * Math.PI) * 0.55;
      }

      frame.glowOpacity = Math.sin(clamp01(p * 1.15) * Math.PI) * 0.5 + 0.45 * easeOutQuint(p);
      frame.glowScale = lerp(0.8, 1.12, easeOutQuint(p));
      applyStandardLockup(0.28, 20);
      break;
    }

    case 'stripe-glass': {
      const ease = easeOutQuint(subProgress(p, 0, 0.72));
      frame.opacity = easeOutQuint(subProgress(p, 0, 0.36));
      frame.blurPx = Math.min(
        18,
        lerp(18 * intensity, 0, easeOutQuint(subProgress(p, 0, 0.56)))
      );
      const scale = lerp(1 + 0.14 * intensity, 1, springVal);
      frame.scaleX = scale;
      frame.scaleY = scale;
      // Gentle levitation wave
      const floatWave = Math.sin(p * Math.PI * 2) * 3.5 * intensity * subProgress(p, 0.3, 1);
      frame.translateY = lerp(26 * intensity, 0, ease) + floatWave;
      frame.rotateY = lerp(-18 * intensity, 0, springVal);

      const sheenP = subProgress(p, 0.25, 0.85);
      if (sheenP > 0 && sheenP < 1) {
        frame.sheenPosition = lerp(-0.35, 1.35, easeInOutCubic(sheenP));
        frame.sheenOpacity = Math.sin(sheenP * Math.PI) * 0.65;
      }

      frame.glowOpacity = lerp(0.2, 0.95, easeOutQuint(subProgress(p, 0.1, 0.65)));
      frame.glowScale = lerp(0.85, 1.15, ease);
      applyStandardLockup(0.22, 12);
      break;
    }

    case 'vercel-pulse': {
      const snapSpring = evaluateSpring(springTime * 1.15, Math.max(260, stiffness), Math.max(18, damping));
      frame.opacity = easeOutQuint(subProgress(p, 0, 0.18));
      const scale = lerp(1 - 0.3 * intensity, 1, snapSpring);
      frame.scaleX = scale;
      frame.scaleY = scale;
      frame.blurPx = lerp(6 * intensity, 0, easeOutQuint(subProgress(p, 0, 0.25)));

      // Two concentric precision pulse rings
      const r1 = subProgress(p, 0.12, 0.68);
      const r2 = subProgress(p, 0.26, 0.84);
      if (r1 > 0 && r1 < 1) {
        frame.pulseRings.push({
          progress: easeOutExpo(r1),
          opacity: (1 - r1) * 0.7,
        });
      }
      if (r2 > 0 && r2 < 1) {
        frame.pulseRings.push({
          progress: easeOutExpo(r2),
          opacity: (1 - r2) * 0.45,
        });
      }

      frame.glowOpacity = lerp(0.2, 0.78, easeOutQuint(subProgress(p, 0.1, 0.45)));
      applyStandardLockup(0.2, 16);
      break;
    }

    case 'stroke-draw': {
      // SVG stroke draws from 0..0.66; fill fades in 0.44..0.84
      // PNG falls back gracefully to a precision directional ink wipe via revealProgress
      const strokeP = easeInOutCubic(subProgress(p, 0.04, 0.66));
      const fillP = easeOutQuint(subProgress(p, 0.44, 0.82));
      frame.strokeProgress = strokeP;
      frame.fillOpacity = fillP;
      frame.revealProgress = easeInOutCubic(subProgress(p, 0.04, 0.7));
      frame.revealAngleDeg = 130;
      frame.opacity = easeOutQuint(subProgress(p, 0, 0.15));

      const scaleSettle = lerp(1 - 0.08 * intensity, 1, easeOutQuint(subProgress(p, 0.35, 0.9)));
      frame.scaleX = scaleSettle;
      frame.scaleY = scaleSettle;

      const sheenP = subProgress(p, 0.56, 0.96);
      if (sheenP > 0 && sheenP < 1) {
        frame.sheenPosition = lerp(-0.3, 1.3, easeInOutCubic(sheenP));
        frame.sheenOpacity = Math.sin(sheenP * Math.PI) * 0.6;
      }

      frame.glowOpacity = lerp(0.15, 0.8, fillP);
      applyStandardLockup(0.4, 14);
      break;
    }

    case 'raycast-orbit': {
      frame.opacity = easeOutQuint(subProgress(p, 0, 0.26));
      const scale = lerp(1 - 0.25 * intensity, 1, springVal);
      frame.scaleX = scale;
      frame.scaleY = scale;
      frame.rotateX = lerp(26 * intensity, 0, springVal);
      frame.rotateY = lerp(-28 * intensity, 0, springVal);
      frame.rotateZ = lerp(-9 * intensity, 0, springVal);
      frame.translateY = lerp(22 * intensity, 0, springVal);
      frame.blurPx = lerp(8 * intensity, 0, easeOutQuint(subProgress(p, 0, 0.34)));

      const sheenP = subProgress(p, 0.32, 0.85);
      if (sheenP > 0 && sheenP < 1) {
        frame.sheenPosition = lerp(-0.35, 1.35, easeInOutCubic(sheenP));
        frame.sheenOpacity = Math.sin(sheenP * Math.PI) * 0.7;
      }
      frame.glowOpacity = lerp(0.15, 0.9, easeOutQuint(subProgress(p, 0.1, 0.6)));
      applyStandardLockup(0.25, 16);
      break;
    }

    case 'loom-cascade': {
      // Energetic bounce overshoot
      const bouncySpring = evaluateSpring(springTime, stiffness, Math.max(10, damping * 0.72));
      frame.opacity = easeOutQuint(subProgress(p, 0, 0.2));
      const scale = lerp(1 - 0.55 * intensity, 1, bouncySpring);
      frame.scaleX = scale;
      frame.scaleY = scale;
      frame.rotateZ = lerp(-14 * intensity, 0, bouncySpring);
      frame.translateY = lerp(20 * intensity, 0, bouncySpring);

      const sheenP = subProgress(p, 0.45, 0.92);
      if (sheenP > 0 && sheenP < 1) {
        frame.sheenPosition = lerp(-0.3, 1.3, easeInOutCubic(sheenP));
        frame.sheenOpacity = Math.sin(sheenP * Math.PI) * 0.55;
      }
      frame.glowOpacity = lerp(0.2, 0.82, easeOutQuint(subProgress(p, 0.1, 0.5)));
      applyStandardLockup(0.3, 14);
      break;
    }

    case 'framer-glide': {
      frame.opacity = easeOutQuint(subProgress(p, 0, 0.28));
      frame.translateX = lerp(-46 * intensity, 0, springVal);
      frame.skewX = lerp(-7 * intensity, 0, springVal);
      const scale = lerp(1 - 0.08 * intensity, 1, springVal);
      frame.scaleX = scale;
      frame.scaleY = scale;
      frame.blurPx = lerp(9 * intensity, 0, easeOutQuint(subProgress(p, 0, 0.36)));

      const sheenP = subProgress(p, 0.3, 0.8);
      if (sheenP > 0 && sheenP < 1) {
        frame.sheenPosition = lerp(-0.3, 1.3, easeInOutCubic(sheenP));
        frame.sheenOpacity = Math.sin(sheenP * Math.PI) * 0.62;
      }
      frame.glowOpacity = lerp(0.15, 0.78, easeOutQuint(subProgress(p, 0.1, 0.55)));
      applyStandardLockup(0.18, 26);
      break;
    }

    case 'saas-loop': {
      // Seamless 0..1 periodic motion (f(0) === f(1))
      const theta = p * Math.PI * 2;
      frame.opacity = 1;
      frame.translateY = Math.sin(theta) * 9 * intensity;
      const breath = 1 + Math.sin(theta - Math.PI / 2) * 0.032 * intensity;
      frame.scaleX = breath;
      frame.scaleY = breath;
      frame.rotateY = Math.sin(theta) * 8 * intensity;
      frame.rotateX = Math.cos(theta) * 5 * intensity;
      frame.rotateZ = Math.sin(theta * 2) * 1.2 * intensity;

      // Specular sweep once per loop
      const sheenP = subProgress(p, 0.18, 0.68);
      if (sheenP > 0 && sheenP < 1) {
        frame.sheenPosition = lerp(-0.35, 1.35, easeInOutCubic(sheenP));
        frame.sheenOpacity = Math.sin(sheenP * Math.PI) * 0.65;
      }

      frame.glowOpacity = 0.62 + 0.28 * (0.5 + 0.5 * Math.sin(theta));
      frame.glowScale = 0.96 + 0.12 * (0.5 + 0.5 * Math.sin(theta));

      // Lockup gently breathes in sync
      frame.textOpacity = 1;
      frame.textTranslateY = Math.sin(theta - 0.35) * 2.5 * intensity;
      frame.subtitleOpacity = 0.86;
      frame.subtitleTranslateY = Math.sin(theta - 0.5) * 2 * intensity;
      break;
    }

    case 'brand-presentation': {
      // 15-second 5-beat Apple Motion Graphics + Frost Camera Orbit Reel
      // Beat 1 (0.00-0.20): Frosted Monolith Entrance
      // Beat 2 (0.20-0.42): Architectural Brand Blueprint
      // Beat 3 (0.42-0.64): Asymmetric Split — Brand Color System
      // Beat 4 (0.64-0.85): 3-Column Bento Surface Adaptability
      // Beat 5 (0.85-1.00): Keynote Hero Lockup & Specular Finale

      const introSpringTime = subProgress(p, 0, 0.14) * 1.45;
      const introSpring = evaluateSpring(introSpringTime, stiffness, damping);

      const enterP = easeOutQuint(subProgress(p, 0.0, 0.06));
      const toCenterBlueprint = easeInOutCubic(subProgress(p, 0.17, 0.24));
      const toSplitLeft = easeInOutCubic(subProgress(p, 0.40, 0.48));
      const toSplitBack = easeInOutCubic(subProgress(p, 0.83, 0.91));

      // Hero logo cross-dissolves seamlessly into the 3 surface cards during Beat 4 (0.62-0.86)
      const beat4Out = 1 - easeInOutCubic(subProgress(p, 0.61, 0.67));
      const beat4Back = easeOutQuint(subProgress(p, 0.83, 0.90));
      const heroVisibility = p < 0.74 ? beat4Out : beat4Back;

      frame.opacity = enterP * heroVisibility;
      frame.blurPx =
        lerp(14 * intensity, 0, easeOutQuint(subProgress(p, 0, 0.08))) +
        (1 - heroVisibility) * 8;

      // Scale & position choreography:
      // Beat 1: centered (-18y), Beat 2: dead center (0y), Beat 3: left third (-142x, 0y), Beat 5: centered (-18y)
      const scaleBeat1 = lerp(1 - 0.22 * intensity, 1, introSpring);
      const scaleBeat2 = lerp(scaleBeat1, 0.96, toCenterBlueprint);
      const scaleBeat3 = lerp(scaleBeat2, 0.9, toSplitLeft);
      const scaleFinale = lerp(scaleBeat3, 1.0, toSplitBack);
      frame.scaleX = p < 0.20 ? scaleBeat1 : p < 0.42 ? scaleBeat2 : scaleFinale;
      frame.scaleY = frame.scaleX;

      const xBeat3 = lerp(0, -126, toSplitLeft) * (1 - toSplitBack);
      frame.translateX = xBeat3;

      const yBeat1 = lerp(18 * intensity, -18, introSpring);
      const yBeat2 = lerp(yBeat1, 0, toCenterBlueprint);
      const yFinale = lerp(yBeat2, -18, toSplitBack);
      frame.translateY = p < 0.20 ? yBeat1 : p < 0.42 ? yBeat2 : yFinale;

      // Orbital camera rig: smooth 3D sweep during transitions, poised front-facing passes for reading
      const orbitPass1 = Math.sin(subProgress(p, 0.16, 0.24) * Math.PI);
      const orbitPass2 = Math.sin(subProgress(p, 0.38, 0.46) * Math.PI);
      const orbitPass3 = Math.sin(subProgress(p, 0.60, 0.68) * Math.PI);
      const orbitPass4 = Math.sin(subProgress(p, 0.81, 0.89) * Math.PI);

      const cameraYawDeg =
        (orbitPass1 * 15 - orbitPass2 * 14 + orbitPass3 * 16 - orbitPass4 * 18) *
          intensity +
        Math.sin(p * Math.PI * 4) * 1.1 * intensity;
      const cameraPitchDeg =
        (orbitPass1 * -5 + orbitPass2 * 4 - orbitPass3 * 4 + orbitPass4 * 5) *
          intensity +
        Math.cos(p * Math.PI * 3) * 0.8 * intensity;
      const cameraZoom =
        1 +
        0.035 * (orbitPass1 + orbitPass2 + orbitPass3 + orbitPass4) +
        0.015 * Math.sin(p * Math.PI * 2);

      frame.rotateY = cameraYawDeg * 0.5;
      frame.rotateX =
        (p < 0.20 ? lerp(10 * intensity, 0, introSpring) : 0) + cameraPitchDeg * 0.45;

      // Specular light sweeps in Beat 1, Beat 3, and Beat 5
      const sheen1 = subProgress(p, 0.06, 0.15);
      const sheen2 = subProgress(p, 0.48, 0.58);
      const sheen3 = subProgress(p, 0.89, 0.98);
      if (sheen1 > 0 && sheen1 < 1) {
        frame.sheenPosition = lerp(-0.35, 1.35, easeInOutCubic(sheen1));
        frame.sheenOpacity = Math.sin(sheen1 * Math.PI) * 0.72;
      } else if (sheen2 > 0 && sheen2 < 1) {
        frame.sheenPosition = lerp(-0.35, 1.35, easeInOutCubic(sheen2));
        frame.sheenOpacity = Math.sin(sheen2 * Math.PI) * 0.52;
      } else if (sheen3 > 0 && sheen3 < 1) {
        frame.sheenPosition = lerp(-0.35, 1.35, easeInOutCubic(sheen3));
        frame.sheenOpacity = Math.sin(sheen3 * Math.PI) * 0.78;
      }

      // Wordmark appears cleanly in Beat 1 (0.04-0.19) and Beat 5 (0.87-1.00)
      const ch1TextIn = easeOutQuint(subProgress(p, 0.04, 0.10));
      const ch1TextOut = 1 - easeInOutCubic(subProgress(p, 0.16, 0.21));
      const ch5TextIn = easeOutQuint(subProgress(p, 0.87, 0.94));
      frame.textOpacity = Math.max(ch1TextIn * ch1TextOut, ch5TextIn);
      frame.textTranslateY =
        p < 0.5 ? lerp(12, 0, ch1TextIn) : lerp(12, 0, ch5TextIn);
      frame.textBlurPx = p < 0.5 ? lerp(6, 0, ch1TextIn) : lerp(6, 0, ch5TextIn);

      const ch1SubIn = easeOutQuint(subProgress(p, 0.06, 0.12));
      const ch5SubIn = easeOutQuint(subProgress(p, 0.89, 0.96));
      frame.subtitleOpacity = Math.max(ch1SubIn * ch1TextOut, ch5SubIn);
      frame.subtitleTranslateY =
        p < 0.5 ? lerp(8, 0, ch1SubIn) : lerp(8, 0, ch5SubIn);

      frame.glowOpacity =
        0.5 +
        0.35 * Math.max(ch1TextIn * ch1TextOut, ch5TextIn) +
        0.2 * easeInOutCubic(subProgress(p, 0.42, 0.62));
      frame.glowScale = 0.95 + 0.14 * Math.sin(p * Math.PI);

      // Frosted monolith glass card frames Beat 1, Beat 3 (left tile), and Beat 5
      const glass1 =
        easeOutQuint(subProgress(p, 0.01, 0.07)) *
        (1 - easeInOutCubic(subProgress(p, 0.16, 0.22)));
      const glass3 =
        easeOutQuint(subProgress(p, 0.42, 0.48)) *
        (1 - easeInOutCubic(subProgress(p, 0.60, 0.66)));
      const glass5 = easeOutQuint(subProgress(p, 0.85, 0.92));
      const glassCardOpacity = Math.max(glass1, glass3 * 0.88, glass5);

      // Beat 2: Full-stage Architectural Blueprint (0.20-0.42)
      const guideIn = easeOutQuint(subProgress(p, 0.19, 0.25));
      const guideOut = 1 - easeInOutCubic(subProgress(p, 0.38, 0.43));
      const guidelinesOpacity = guideIn * guideOut;
      const guidelinesDraw = easeInOutCubic(subProgress(p, 0.21, 0.34));

      // Beat 3: Asymmetric Color System (0.42-0.64)
      const palIn = easeOutQuint(subProgress(p, 0.42, 0.48));
      const palOut = 1 - easeInOutCubic(subProgress(p, 0.60, 0.65));
      const paletteOpacity = palIn * palOut;
      const paletteProgress = easeOutQuint(subProgress(p, 0.43, 0.56));

      // Beat 4: 3-Column Bento Surface Use Cases (0.64-0.85)
      const ucIn = easeOutQuint(subProgress(p, 0.63, 0.69));
      const ucOut = 1 - easeInOutCubic(subProgress(p, 0.81, 0.86));
      const useCasesOpacity = ucIn * ucOut;
      const useCasesProgress = easeOutQuint(subProgress(p, 0.64, 0.77));

      // Refined atmospheric frost bokeh & micro dust (depth-of-field, subtle, never confetti)
      const burstEnvelope = Math.max(
        orbitPass1,
        orbitPass2,
        orbitPass3,
        orbitPass4,
        Math.sin(subProgress(p, 0.0, 0.10) * Math.PI) * 0.6
      );
      const shards: FrostShardState[] = [];
      for (let i = 0; i < 24; i++) {
        const angleBase = seededUnit(i, 1) * Math.PI * 2;
        const radiusBase = 0.28 + seededUnit(i, 2) * 0.58;
        const swirlSpeed = 0.45 + seededUnit(i, 3) * 0.9;
        const driftPhase = seededUnit(i, 4) * Math.PI * 2;
        const burstRadius = radiusBase + burstEnvelope * (0.14 + seededUnit(i, 5) * 0.22);
        const theta = angleBase + p * swirlSpeed + burstEnvelope * 0.45;
        const x = Math.cos(theta) * burstRadius + Math.sin(p * 4 + driftPhase) * 0.03;
        const y = Math.sin(theta) * burstRadius * 0.62 + Math.cos(p * 3.5 + driftPhase) * 0.03;
        const isBokeh = i < 6;
        const size = isBokeh
          ? 6 + seededUnit(i, 6) * 6
          : 1.8 + seededUnit(i, 6) * 2.2;
        const blur = isBokeh ? 3.5 + seededUnit(i, 9) * 3.5 : 0;
        const opacity = isBokeh
          ? (0.08 + burstEnvelope * 0.16) * enterP
          : (0.14 + burstEnvelope * 0.32 * (0.5 + 0.5 * Math.sin(p * 9 + driftPhase))) * enterP;
        const tintRoll = seededUnit(i, 7);
        const tint: FrostShardState['tint'] =
          tintRoll < 0.6 ? 'ice' : tintRoll < 0.88 ? 'brand' : 'warm';
        shards.push({
          x,
          y,
          size,
          rot: seededUnit(i, 8) * 360 + p * 90,
          opacity: clamp01(opacity),
          blur,
          tint,
        });
      }

      const chapterIndex =
        p < 0.20 ? 0 : p < 0.42 ? 1 : p < 0.64 ? 2 : p < 0.85 ? 3 : 4;
      const chapterLabels = [
        '01 · Frost Glass Reveal',
        '02 · Brand Blueprint',
        '03 · Color System',
        '04 · Surface Use Cases',
        '05 · Hero Lockup',
      ];

      frame.presentation = {
        chapterIndex,
        chapterLabel: chapterLabels[chapterIndex],
        glassCardOpacity,
        glassCardScale:
          p < 0.3
            ? lerp(0.92, 1, glass1)
            : p < 0.75
            ? lerp(0.95, 1, glass3)
            : lerp(0.94, 1, glass5),
        guidelinesOpacity,
        guidelinesDraw,
        paletteOpacity,
        paletteProgress,
        useCasesOpacity,
        useCasesProgress,
        cameraYawDeg,
        cameraPitchDeg,
        cameraZoom,
        frostShimmer: clamp01(0.35 + 0.65 * Math.sin(p * Math.PI * 5)),
        shards,
      };
      break;
    }
  }

  return frame;
}

/**
 * Computes per-layer progress for SVG multi-element choreography (Loom Cascade & Vector Ink Draw).
 */
export function evaluateSvgLayerState(
  frame: EvaluatedFrame,
  layerIndex: number,
  totalLayers: number,
  settings: MotionSettings
): {
  opacity: number;
  scale: number;
  translateY: number;
  strokeProgress: number;
  fillOpacity: number;
} {
  if (!settings.staggerSvgLayers || totalLayers <= 1) {
    return {
      opacity: 1,
      scale: 1,
      translateY: 0,
      strokeProgress: frame.strokeProgress,
      fillOpacity: frame.fillOpacity,
    };
  }

  const p = frame.progress;
  const maxStaggerSpan = 0.36;
  const step = totalLayers > 1 ? maxStaggerSpan / Math.min(totalLayers - 1, 12) : 0;
  const offset = (layerIndex % 13) * step;

  if (settings.templateId === 'stroke-draw') {
    const localStroke = easeInOutCubic(subProgress(p, offset * 0.7, offset * 0.7 + 0.44));
    const localFill = easeOutQuint(subProgress(p, 0.42 + offset * 0.45, 0.72 + offset * 0.45));
    return {
      opacity: 1,
      scale: 1,
      translateY: 0,
      strokeProgress: localStroke,
      fillOpacity: localFill,
    };
  }

  if (settings.templateId === 'loom-cascade' || settings.templateId === 'apple-spring') {
    const localP = subProgress(p, offset * 0.65, 1);
    const localSpringTime = (localP * settings.duration) / Math.max(0.75, settings.duration * 0.5);
    const s = evaluateSpring(
      localSpringTime,
      settings.stiffness,
      settings.templateId === 'loom-cascade' ? Math.max(10, settings.damping * 0.75) : settings.damping
    );
    return {
      opacity: easeOutQuint(subProgress(localP, 0, 0.25)),
      scale: lerp(0.72, 1, s),
      translateY: lerp(10 * settings.intensity, 0, s),
      strokeProgress: 1,
      fillOpacity: 1,
    };
  }

  return {
    opacity: 1,
    scale: 1,
    translateY: 0,
    strokeProgress: frame.strokeProgress,
    fillOpacity: frame.fillOpacity,
  };
}
