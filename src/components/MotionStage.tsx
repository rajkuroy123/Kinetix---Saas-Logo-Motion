import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Repeat,
  Upload,
  Sparkles,
} from 'lucide-react';
import {
  LogoAsset,
  MotionSettings,
  StageSettings,
} from '../types/motion';
import {
  evaluateMotionFrame,
  evaluateSvgLayerState,
} from '../engine/motionEvaluator';
import { isLightBackground } from '../engine/exporter';
import { getTemplateMeta } from '../engine/templates';

interface CachedSvgLayer {
  el: SVGElement;
  length: number;
  origFill: string;
  origFillOpacity: string;
  origStroke: string;
  origStrokeWidth: string;
  origDashArray: string;
}

interface MotionStageProps {
  logo: LogoAsset;
  motion: MotionSettings;
  stage: StageSettings;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSetPlaying: (playing: boolean) => void;
  onFilesDropped: (files: FileList) => void;
  onChangeSpeed: (speed: number) => void;
  onToggleLoop: () => void;
  replayTrigger: number;
}

export const MotionStage: React.FC<MotionStageProps> = ({
  logo,
  motion,
  stage,
  isPlaying,
  onTogglePlay,
  onSetPlaying,
  onFilesDropped,
  onChangeSpeed,
  onToggleLoop,
  replayTrigger,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [scrubProgress, setScrubProgress] = useState(0);
  const [isScrubbingStage, setIsScrubbingStage] = useState(false);

  const stagePointerRef = useRef<{
    active: boolean;
    startX: number;
    startElapsed: number;
    committed: boolean;
  }>({ active: false, startX: 0, startElapsed: 0, committed: false });

  // Direct DOM refs for 60fps-120fps jitter-free playback without React re-renders
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const logoClipRef = useRef<HTMLDivElement>(null);
  const svgHostRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const beamRef = useRef<HTMLDivElement>(null);
  const ring1Ref = useRef<HTMLDivElement>(null);
  const ring2Ref = useRef<HTMLDivElement>(null);
  const reflectionRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const subtitleRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLInputElement>(null);
  const timeCodeRef = useRef<HTMLSpanElement>(null);
  const presChapterRef = useRef<HTMLSpanElement>(null);
  const presProgressLineRef = useRef<HTMLDivElement>(null);
  const presCameraRigRef = useRef<HTMLDivElement>(null);
  const presGlassCardRef = useRef<HTMLDivElement>(null);
  const presGuidelinesRef = useRef<HTMLDivElement>(null);
  const presGuideBoxRef = useRef<SVGRectElement>(null);
  const presPaletteRef = useRef<HTMLDivElement>(null);
  const presUseCasesRef = useRef<HTMLDivElement>(null);
  const shardRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const cachedLayersRef = useRef<CachedSvgLayer[]>([]);
  const elapsedRef = useRef(0);
  const lastRafRef = useRef<number | null>(null);
  const prefersReducedMotionRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    prefersReducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      prefersReducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Hydrate inline SVG and cache vector layer geometry for stroke-draw & stagger
  useEffect(() => {
    const host = svgHostRef.current;
    if (!host) return;

    if (logo.kind !== 'svg' || !logo.preparedSvg) {
      host.innerHTML = '';
      cachedLayersRef.current = [];
      return;
    }

    host.innerHTML = logo.preparedSvg;
    const svgRoot = host.querySelector('svg');
    if (!svgRoot) return;

    const layers: CachedSvgLayer[] = [];
    svgRoot.querySelectorAll('[data-motion-layer]').forEach((node) => {
      const el = node as SVGElement;
      let length = 220;
      try {
        if ('getTotalLength' in el && typeof (el as SVGGeometryElement).getTotalLength === 'function') {
          const measured = (el as SVGGeometryElement).getTotalLength();
          if (Number.isFinite(measured) && measured > 0) {
            length = measured;
          }
        }
      } catch {
        // Fallback length if element isn't geometry
      }
      layers.push({
        el,
        length,
        origFill: el.getAttribute('fill') ?? '',
        origFillOpacity: el.getAttribute('fill-opacity') ?? '1',
        origStroke: el.getAttribute('stroke') ?? '',
        origStrokeWidth: el.getAttribute('stroke-width') ?? '',
        origDashArray: el.getAttribute('stroke-dasharray') ?? '',
      });
    });

    cachedLayersRef.current = layers;
  }, [logo]);

  // Apply evaluated motion frame directly to DOM nodes
  const applyFrameToDom = useCallback(
    (activeSec: number) => {
      const frame = evaluateMotionFrame(activeSec, motion);
      const reduced = prefersReducedMotionRef.current;

      if (logoWrapRef.current) {
        const scaleFactor = motion.logoScale;
        logoWrapRef.current.style.opacity = String(frame.opacity);
        if (reduced) {
          logoWrapRef.current.style.filter = 'none';
          logoWrapRef.current.style.transform = `scale(${scaleFactor.toFixed(4)})`;
        } else {
          logoWrapRef.current.style.filter =
            frame.blurPx > 0.1 ? `blur(${Math.min(18, frame.blurPx).toFixed(2)}px)` : 'none';
          logoWrapRef.current.style.transform = `perspective(1100px) translate3d(${frame.translateX.toFixed(
            2
          )}px, ${frame.translateY.toFixed(2)}px, 0) rotateX(${frame.rotateX.toFixed(
            2
          )}deg) rotateY(${frame.rotateY.toFixed(2)}deg) rotateZ(${frame.rotateZ.toFixed(
            2
          )}deg) skewX(${frame.skewX.toFixed(2)}deg) scale(${(
            frame.scaleX * scaleFactor
          ).toFixed(4)}, ${(frame.scaleY * scaleFactor).toFixed(4)})`;
        }
      }

      if (logoClipRef.current) {
        if (frame.revealProgress < 0.998) {
          const rightInset = ((1 - frame.revealProgress) * 100).toFixed(2);
          logoClipRef.current.style.clipPath = `inset(-12% ${rightInset}% -12% -12%)`;
        } else {
          logoClipRef.current.style.clipPath = 'none';
        }
      }

      // Apply per-layer SVG choreography
      const layers = cachedLayersRef.current;
      if (layers.length > 0) {
        const isStrokeTemplate = motion.templateId === 'stroke-draw';
        for (let idx = 0; idx < layers.length; idx++) {
          const layer = layers[idx];
          const ls = evaluateSvgLayerState(frame, idx, layers.length, motion);

          if (isStrokeTemplate) {
            const drawDash = layer.length * (1 - ls.strokeProgress);
            const fallbackStroke =
              layer.origStroke && layer.origStroke !== 'none'
                ? layer.origStroke
                : layer.origFill && layer.origFill !== 'none'
                ? layer.origFill
                : stage.glowColor;
            layer.el.style.stroke = fallbackStroke;
            if (!layer.origStrokeWidth) {
              layer.el.style.strokeWidth = '2.4';
            }
            layer.el.style.strokeDasharray = `${layer.length}`;
            layer.el.style.strokeDashoffset = `${drawDash.toFixed(2)}`;
            layer.el.style.fillOpacity = String(
              (parseFloat(layer.origFillOpacity) || 1) * ls.fillOpacity
            );
            layer.el.style.opacity = String(ls.opacity);
            layer.el.style.transform = 'none';
          } else {
            layer.el.style.stroke = layer.origStroke;
            layer.el.style.strokeWidth = layer.origStrokeWidth;
            layer.el.style.strokeDasharray = layer.origDashArray;
            layer.el.style.strokeDashoffset = '';
            layer.el.style.fillOpacity = layer.origFillOpacity;
            layer.el.style.opacity = String(ls.opacity);
            if (motion.staggerSvgLayers && (ls.scale !== 1 || ls.translateY !== 0)) {
              layer.el.style.transformBox = 'fill-box';
              layer.el.style.transformOrigin = 'center';
              layer.el.style.transform = `translate3d(0, ${ls.translateY.toFixed(
                2
              )}px, 0) scale(${ls.scale.toFixed(4)})`;
            } else {
              layer.el.style.transform = 'none';
            }
          }
        }
      }

      if (sheenRef.current) {
        if (stage.specularSweep && frame.sheenOpacity > 0.01) {
          sheenRef.current.style.opacity = String(frame.sheenOpacity.toFixed(3));
          const pct = (frame.sheenPosition * 100).toFixed(1);
          sheenRef.current.style.transform = `translate3d(${pct}%, 0, 0) rotate(22deg)`;
        } else {
          sheenRef.current.style.opacity = '0';
        }
      }

      if (glowRef.current) {
        if (stage.glowEnabled) {
          glowRef.current.style.opacity = String(
            (frame.glowOpacity * stage.glowIntensity * 0.72).toFixed(3)
          );
          glowRef.current.style.transform = `scale(${frame.glowScale.toFixed(3)})`;
        } else {
          glowRef.current.style.opacity = '0';
        }
      }

      if (beamRef.current) {
        if (frame.beamOpacity > 0.01) {
          beamRef.current.style.opacity = String(frame.beamOpacity.toFixed(3));
          const px = ((frame.beamPosition - 0.5) * 240).toFixed(1);
          beamRef.current.style.transform = `translate3d(${px}px, 0, 0)`;
        } else {
          beamRef.current.style.opacity = '0';
        }
      }

      const ringRefs = [ring1Ref.current, ring2Ref.current];
      ringRefs.forEach((rEl, idx) => {
        if (!rEl) return;
        const ring = frame.pulseRings[idx];
        if (ring) {
          rEl.style.opacity = String(ring.opacity.toFixed(3));
          rEl.style.transform = `scale(${(0.7 + ring.progress * 1.65).toFixed(3)})`;
        } else {
          rEl.style.opacity = '0';
        }
      });

      if (reflectionRef.current) {
        if (stage.reflectionEnabled) {
          reflectionRef.current.style.opacity = String((frame.opacity * 0.22).toFixed(3));
          reflectionRef.current.style.transform = `scaleY(-0.55) translate3d(${frame.translateX.toFixed(
            1
          )}px, ${(-frame.translateY * 0.4).toFixed(1)}px, 0) scale(${(
            frame.scaleX * motion.logoScale
          ).toFixed(3)})`;
        } else {
          reflectionRef.current.style.opacity = '0';
        }
      }

      if (titleRef.current) {
        titleRef.current.style.opacity = String(frame.textOpacity.toFixed(3));
        titleRef.current.style.filter =
          frame.textBlurPx > 0.1 ? `blur(${frame.textBlurPx.toFixed(1)}px)` : 'none';
        titleRef.current.style.transform = `translate3d(${frame.textTranslateX.toFixed(
          2
        )}px, ${frame.textTranslateY.toFixed(2)}px, 0)`;
      }

      if (subtitleRef.current) {
        subtitleRef.current.style.opacity = String(frame.subtitleOpacity.toFixed(3));
        subtitleRef.current.style.transform = `translate3d(0, ${frame.subtitleTranslateY.toFixed(
          2
        )}px, 0)`;
      }

      // 15s Brand Presentation 5-beat Apple Motion Graphics + Frost Camera Orbit DOM updates
      const pres = frame.presentation;
      if (pres) {
        if (presChapterRef.current) {
          presChapterRef.current.textContent = pres.chapterLabel;
        }
        if (presProgressLineRef.current) {
          presProgressLineRef.current.style.transform = `scaleX(${frame.progress.toFixed(4)})`;
        }
        if (presCameraRigRef.current) {
          if (reduced) {
            presCameraRigRef.current.style.transform = 'none';
          } else {
            presCameraRigRef.current.style.transform = `perspective(1100px) rotateY(${(
              pres.cameraYawDeg * 0.42
            ).toFixed(2)}deg) rotateX(${(pres.cameraPitchDeg * 0.42).toFixed(
              2
            )}deg) scale(${pres.cameraZoom.toFixed(4)})`;
          }
        }
        if (presGlassCardRef.current) {
          presGlassCardRef.current.style.opacity = String(pres.glassCardOpacity.toFixed(3));
          presGlassCardRef.current.style.transform = `translate3d(${frame.translateX.toFixed(
            2
          )}px, ${frame.translateY.toFixed(2)}px, 0) scale(${pres.glassCardScale.toFixed(
            4
          )})`;
        }
        if (presGuidelinesRef.current) {
          presGuidelinesRef.current.style.opacity = String(pres.guidelinesOpacity.toFixed(3));
          presGuidelinesRef.current.style.transform = `scale(${(
            0.97 +
            pres.guidelinesDraw * 0.03
          ).toFixed(4)})`;
        }
        if (presGuideBoxRef.current) {
          const perim = 880;
          presGuideBoxRef.current.style.strokeDashoffset = `${(
            perim *
            (1 - pres.guidelinesDraw)
          ).toFixed(1)}`;
        }
        if (presPaletteRef.current) {
          presPaletteRef.current.style.opacity = String(pres.paletteOpacity.toFixed(3));
          presPaletteRef.current.style.transform = `translate3d(${(
            (1 - pres.paletteProgress) *
            22
          ).toFixed(2)}px, -50%, 0) scale(${(0.97 + pres.paletteProgress * 0.03).toFixed(
            4
          )})`;
        }
        if (presUseCasesRef.current) {
          presUseCasesRef.current.style.opacity = String(pres.useCasesOpacity.toFixed(3));
          presUseCasesRef.current.style.transform = `translate3d(0, ${(
            (1 - pres.useCasesProgress) *
            16
          ).toFixed(2)}px, 0) scale(${(0.95 + pres.useCasesProgress * 0.05).toFixed(4)})`;
        }
        for (let i = 0; i < pres.shards.length; i++) {
          const el = shardRefs.current[i];
          if (!el) continue;
          if (reduced) {
            el.style.opacity = '0';
            continue;
          }
          const sh = pres.shards[i];
          const px = (sh.x * 280).toFixed(1);
          const py = (sh.y * 165).toFixed(1);
          el.style.opacity = String(sh.opacity.toFixed(3));
          el.style.filter = sh.blur > 0.2 ? `blur(${sh.blur.toFixed(1)}px)` : 'none';
          el.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${(
            sh.size / 4
          ).toFixed(2)})`;
        }
      }
    },
    [motion, stage.glowEnabled, stage.glowIntensity, stage.glowColor, stage.reflectionEnabled, stage.specularSweep]
  );

  // Reset timeline on replayTrigger or template change
  useEffect(() => {
    elapsedRef.current = 0;
    setScrubProgress(0);
    if (timeCodeRef.current) timeCodeRef.current.textContent = '0.00s';
    applyFrameToDom(0);
  }, [replayTrigger, motion.templateId, logo.id, applyFrameToDom]);

  // Master 60-120fps requestAnimationFrame loop
  useEffect(() => {
    if (!isPlaying) {
      if (lastRafRef.current !== null) {
        cancelAnimationFrame(lastRafRef.current);
        lastRafRef.current = null;
      }
      const activeTime = Math.min(elapsedRef.current, motion.duration);
      applyFrameToDom(activeTime);
      setScrubProgress(Math.min(1, activeTime / motion.duration));
      if (timeCodeRef.current) {
        timeCodeRef.current.textContent = `${activeTime.toFixed(2)}s`;
      }
      return;
    }

    lastRafRef.current = null;
    let prevTs: number | null = null;

    const tick = (now: number) => {
      if (document.hidden) {
        lastRafRef.current = null;
        return;
      }
      if (prevTs === null) prevTs = now;
      const dt = Math.min(0.05, (now - prevTs) / 1000) * motion.speed;
      prevTs = now;

      const isSeamless = motion.templateId === 'saas-loop';
      const cycleTotal =
        motion.duration + (motion.loop && !isSeamless ? motion.loopPause : 0);

      let nextTime = elapsedRef.current + dt;
      if (nextTime >= cycleTotal) {
        if (motion.loop || isSeamless) {
          nextTime = nextTime % cycleTotal;
        } else {
          nextTime = motion.duration;
          elapsedRef.current = nextTime;
          applyFrameToDom(nextTime);
          setScrubProgress(1);
          if (timeCodeRef.current) {
            timeCodeRef.current.textContent = `${nextTime.toFixed(2)}s`;
          }
          onSetPlaying(false);
          return;
        }
      }

      elapsedRef.current = nextTime;
      const activeTime = Math.min(nextTime, motion.duration);
      applyFrameToDom(activeTime);

      // Update scrubber & timecode directly via DOM refs — zero React re-renders during 60-120fps playback
      const norm = Math.min(1, activeTime / motion.duration);
      if (progressBarRef.current) {
        progressBarRef.current.value = String(norm);
        progressBarRef.current.style.setProperty('--slider-pct', `${(norm * 100).toFixed(1)}%`);
      }
      if (timeCodeRef.current) {
        timeCodeRef.current.textContent = `${activeTime.toFixed(2)}s`;
      }

      lastRafRef.current = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (lastRafRef.current !== null) {
          cancelAnimationFrame(lastRafRef.current);
          lastRafRef.current = null;
        }
      } else if (lastRafRef.current === null) {
        prevTs = null;
        lastRafRef.current = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!document.hidden) {
      lastRafRef.current = requestAnimationFrame(tick);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (lastRafRef.current !== null) {
        cancelAnimationFrame(lastRafRef.current);
      }
    };
  }, [
    isPlaying,
    motion.duration,
    motion.loop,
    motion.loopPause,
    motion.speed,
    motion.templateId,
    applyFrameToDom,
    onSetPlaying,
  ]);

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (isPlaying) onSetPlaying(false);
    const sec = val * motion.duration;
    elapsedRef.current = sec;
    setScrubProgress(val);
    if (timeCodeRef.current) {
      timeCodeRef.current.textContent = `${sec.toFixed(2)}s`;
    }
    if (progressBarRef.current) {
      progressBarRef.current.style.setProperty('--slider-pct', `${(val * 100).toFixed(1)}%`);
    }
    applyFrameToDom(sec);
  };

  // Direct 1:1 pointer scrubbing on stage canvas with 10px hysteresis (Apple Fluid Interfaces)
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    stagePointerRef.current = {
      active: true,
      startX: e.clientX,
      startElapsed: Math.min(elapsedRef.current, motion.duration),
      committed: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stagePointerRef.current;
    if (!st.active) return;
    const dx = e.clientX - st.startX;
    if (!st.committed && Math.abs(dx) >= 10) {
      st.committed = true;
      setIsScrubbingStage(true);
      if (isPlaying) onSetPlaying(false);
    }
    if (st.committed) {
      const width = Math.max(240, e.currentTarget.clientWidth * 0.65);
      const deltaSec = (dx / width) * motion.duration;
      const nextSec = Math.max(0, Math.min(motion.duration, st.startElapsed + deltaSec));
      const norm = nextSec / motion.duration;
      elapsedRef.current = nextSec;
      applyFrameToDom(nextSec);
      if (progressBarRef.current) {
        progressBarRef.current.value = String(norm);
        progressBarRef.current.style.setProperty('--slider-pct', `${(norm * 100).toFixed(1)}%`);
      }
      if (timeCodeRef.current) {
        timeCodeRef.current.textContent = `${nextSec.toFixed(2)}s`;
      }
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stagePointerRef.current;
    if (!st.active) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (st.committed) {
      const active = Math.min(elapsedRef.current, motion.duration);
      setScrubProgress(active / motion.duration);
      if (timeCodeRef.current) {
        timeCodeRef.current.textContent = `${active.toFixed(2)}s`;
      }
      setIsScrubbingStage(false);
    } else {
      onTogglePlay();
    }
    st.active = false;
  };

  const handleReplay = () => {
    elapsedRef.current = 0;
    setScrubProgress(0);
    if (timeCodeRef.current) timeCodeRef.current.textContent = '0.00s';
    applyFrameToDom(0);
    onSetPlaying(true);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesDropped(e.dataTransfer.files);
    }
  };

  const lightBg = isLightBackground(stage);
  const templateMeta = getTemplateMeta(motion.templateId);
  const isPresentation = motion.templateId === 'brand-presentation';

  // Derive 4 cohesive brand palette tokens from the uploaded logo
  const c1 = logo.dominantColors[0] || '#0A84FF';
  const c2 = logo.dominantColors[1] || '#5E5CE6';
  const c3 = logo.dominantColors[2] || '#F5F5F7';
  const brandTokens = [
    { role: 'Primary', hex: c1.toUpperCase() },
    { role: 'Accent', hex: c2.toUpperCase() },
    { role: 'Tint', hex: c3.toUpperCase() },
    { role: 'Surface', hex: lightBg ? '#F5F7FA' : '#090A0E' },
  ];

  const stageStyle: React.CSSProperties =
    stage.backgroundPreset === 'custom'
      ? { background: stage.customBgColor }
      : {};

  const aspectClass = `aspect-${stage.aspectRatio.replace(':', '-')}`;

  return (
    <section
      className="stage-workspace"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) {
          setIsDragOver(false);
          return;
        }
        handleDrop(e);
      }}
    >
      {/* Stage Canvas */}
      <div className="stage-frame-outer">
        <div
          className={`stage-canvas bg-${stage.backgroundPreset} ${aspectClass} ${
            lightBg ? 'is-light-stage' : 'is-dark-stage'
          } ${isScrubbingStage ? 'is-scrubbing' : ''}`}
          style={stageStyle}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
        >
          {/* Subtle Architectural Grid */}
          {stage.showGrid && !isPresentation && (
            <div className="stage-grid-overlay" aria-hidden="true" />
          )}

          {/* Ambient Brand Glow */}
          <div
            ref={glowRef}
            className="stage-ambient-glow"
            style={{
              background: `radial-gradient(circle, ${stage.glowColor}55 0%, ${stage.glowColor}16 48%, transparent 72%)`,
            }}
          />

          {/* Top-left floating studio status pill (hidden in cinema presentation mode for clean framing) */}
          {!isPresentation && (
            <div className="stage-pill-row">
              <span className="stage-info-pill">
                <Sparkles size={12} />
                <span>{templateMeta.name}</span>
              </span>
              <span className="stage-info-pill muted">
                {logo.kind.toUpperCase()}
                {logo.kind === 'svg' && logo.svgLayerCount > 0
                  ? ` • ${logo.svgLayerCount} layers`
                  : ` • ${logo.width}×${logo.height}`}
                {logo.kind === 'png' && logo.hasTransparency ? ' • Alpha' : ''}
              </span>
              {isScrubbingStage && (
                <span className="stage-info-pill scrub-badge reveal-in">
                  Scrubbing
                </span>
              )}
            </div>
          )}

          {isPresentation && (
            <>
              <div className="pres-minimal-caption">
                <span ref={presChapterRef}>01 · Frost Glass Reveal</span>
              </div>
              <div className="pres-progress-rail" aria-hidden="true">
                <div
                  ref={presProgressLineRef}
                  className="pres-progress-fill"
                  style={{ background: c1 }}
                />
              </div>
            </>
          )}

          {/* Subtle Atmospheric Frost Bokeh & Ice Dust Field */}
          {isPresentation && (
            <div className="pres-shard-field" aria-hidden="true">
              {Array.from({ length: 24 }).map((_, idx) => {
                const tintColor =
                  idx % 4 === 0 ? c1 : idx % 6 === 0 ? '#75AAFF' : '#D9F1FF';
                return (
                  <span
                    key={idx}
                    ref={(el) => {
                      shardRefs.current[idx] = el;
                    }}
                    className={`pres-frost-mote ${idx < 6 ? 'is-bokeh' : ''}`}
                    style={{
                      background: tintColor,
                    }}
                  />
                );
              })}
            </div>
          )}

          {/* Beat 2: Full-Stage Architectural Blueprint (independent centered overlay) */}
          {isPresentation && (
            <div ref={presGuidelinesRef} className="pres-blueprint-stage" aria-hidden="true">
              <svg viewBox="0 0 640 360" className="pres-blueprint-svg">
                <line x1="0" y1="180" x2="640" y2="180" stroke="currentColor" strokeOpacity="0.14" strokeWidth="0.75" strokeDasharray="3 4" />
                <line x1="320" y1="0" x2="320" y2="360" stroke="currentColor" strokeOpacity="0.14" strokeWidth="0.75" strokeDasharray="3 4" />
                <line x1="160" y1="20" x2="480" y2="340" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.75" />
                <line x1="480" y1="20" x2="160" y2="340" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.75" />
                <circle cx="320" cy="180" r="88" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="0.75" strokeDasharray="3 3" />
                <circle cx="320" cy="180" r="124" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="0.75" />
                <rect
                  ref={presGuideBoxRef}
                  x="232"
                  y="92"
                  width="176"
                  height="176"
                  rx="26"
                  fill="none"
                  stroke={c1}
                  strokeOpacity="0.75"
                  strokeWidth="1.2"
                  strokeDasharray="880"
                  strokeDashoffset="0"
                />
                <path
                  d="M224 106 V84 H246 M394 84 H416 V106 M224 254 V276 H246 M394 276 H416 V254"
                  fill="none"
                  stroke={c1}
                  strokeWidth="1.5"
                />
              </svg>
              <div className="pres-blueprint-spec">
                <span>GRID 1:1</span>
                <span>·</span>
                <span>CLEARSPACE 1.5×</span>
                <span>·</span>
                <span>
                  {logo.kind === 'svg' ? 'VECTOR MARK' : `${logo.width}×${logo.height} ALPHA`}
                </span>
              </div>
            </div>
          )}

          {/* Center Animated Lockup (with Orbital Camera Rig during 15s Brand Showcase) */}
          <div
            ref={isPresentation ? presCameraRigRef : undefined}
            className={`stage-lockup ${
              isPresentation
                ? 'layout-stacked is-presentation pres-camera-rig'
                : stage.lockupEnabled && stage.brandTitle.trim()
                ? `layout-${stage.lockupLayout}`
                : 'layout-solo'
            }`}
          >
            <div className="stage-logo-anchor">
              {/* Frosted Ice Glass Monolith (tracks logo into Beat 1, Beat 3 left split, Beat 5) */}
              {isPresentation && (
                <div
                  ref={presGlassCardRef}
                  className="pres-glass-card"
                  style={{
                    boxShadow: `0 28px 64px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.34), 0 0 48px ${c1}24`,
                  }}
                />
              )}

              {/* Concentric Pulse Rings */}
              <div
                ref={ring1Ref}
                className="stage-pulse-ring"
                style={{ borderColor: stage.glowColor }}
              />
              <div
                ref={ring2Ref}
                className="stage-pulse-ring"
                style={{ borderColor: stage.glowColor }}
              />

              {/* Linear Beam Sweep */}
              <div
                ref={beamRef}
                className="stage-beam-sweep"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${stage.glowColor}aa 45%, #ffffff 50%, ${stage.glowColor}aa 55%, transparent 100%)`,
                }}
              />

              {/* Primary GPU Animated Wrapper */}
              <div ref={logoWrapRef} className="stage-logo-motion-wrap">
                <div ref={logoClipRef} className="stage-logo-clip">
                  {logo.kind === 'svg' ? (
                    <div ref={svgHostRef} className="stage-svg-host" />
                  ) : (
                    <img
                      src={logo.url}
                      alt={logo.name}
                      className="stage-png-img"
                      draggable={false}
                    />
                  )}
                  {/* Specular Sheen Overlay */}
                  <div ref={sheenRef} className="stage-specular-sheen" />
                </div>
              </div>

              {/* Subtle Apple-style Floor Reflection */}
              <div ref={reflectionRef} className="stage-reflection" aria-hidden="true">
                <img src={logo.url} alt="" className="stage-png-img" draggable={false} />
              </div>
            </div>

            {stage.lockupEnabled && stage.brandTitle.trim() && (
              <div className="stage-wordmark">
                <div ref={titleRef} className="stage-brand-title">
                  {stage.brandTitle}
                </div>
                {stage.brandSubtitle.trim() && (
                  <div ref={subtitleRef} className="stage-brand-subtitle">
                    {stage.brandSubtitle}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Beat 3: Asymmetric Split Color System (right half of stage) */}
          {isPresentation && (
            <div ref={presPaletteRef} className="pres-color-split">
              <div className="pres-split-eyebrow">BRAND COLOR SYSTEM</div>
              <div className="pres-split-list">
                {brandTokens.map((tok) => (
                  <div key={tok.role} className="pres-split-row">
                    <span
                      className="pres-swatch-chip"
                      style={{
                        background: tok.hex,
                        boxShadow: `0 4px 14px ${tok.hex}44`,
                      }}
                    />
                    <span className="pres-swatch-role">{tok.role}</span>
                    <span className="pres-swatch-hex">{tok.hex}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Beat 4: Full-Stage 3-Column Bento Surface Showcase */}
          {isPresentation && (
            <div ref={presUseCasesRef} className="pres-bento-showcase">
              <div className="pres-bento-eyebrow">SURFACE ADAPTABILITY</div>
              <div className="pres-bento-grid">
                <div className="pres-bento-card surface-dark">
                  <div className="pres-bento-logo">
                    <img src={logo.url} alt="" draggable={false} />
                  </div>
                  <span className="pres-bento-label">Obsidian</span>
                </div>
                <div className="pres-bento-card surface-light">
                  <div className="pres-bento-logo">
                    <img src={logo.url} alt="" draggable={false} />
                  </div>
                  <span className="pres-bento-label">Paper</span>
                </div>
                <div
                  className="pres-bento-card surface-glass"
                  style={{
                    background: `linear-gradient(145deg, ${c1}36, ${c2}28)`,
                    borderColor: `${c1}60`,
                  }}
                >
                  <div className="pres-bento-logo">
                    <img src={logo.url} alt="" draggable={false} />
                  </div>
                  <span className="pres-bento-label">Frosted</span>
                </div>
              </div>
            </div>
          )}

          {/* Drag & Drop Frosted Overlay */}
          {isDragOver && (
            <div className="stage-drop-overlay">
              <div className="stage-drop-card">
                <Upload size={28} />
                <div className="drop-title">Drop SVG or PNG Logo</div>
                <div className="drop-sub">
                  Auto-optimizes vector layers, transparent bounds & brand glow
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Apple-style Playback Transport Bar */}
      <div className="transport-dock">
        <button
          type="button"
          className="transport-btn primary"
          onClick={onTogglePlay}
          title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
        </button>

        <button
          type="button"
          className="transport-btn"
          onClick={handleReplay}
          title="Replay from start"
          aria-label="Replay"
        >
          <RotateCcw size={15} />
        </button>

        <div className="transport-scrubber-wrap">
          <input
            ref={progressBarRef}
            type="range"
            min={0}
            max={1}
            step={0.002}
            value={scrubProgress}
            onChange={handleScrub}
            className="apple-slider transport-scrubber"
            style={{ '--slider-pct': `${(scrubProgress * 100).toFixed(1)}%` } as React.CSSProperties}
            aria-label="Timeline scrubber"
          />
          <div className="transport-time">
            <span ref={timeCodeRef}>0.00s</span>
            <span className="dim"> / {motion.duration.toFixed(2)}s</span>
          </div>
        </div>

        <div className="transport-divider" />

        <div className="speed-pills" role="group" aria-label="Playback speed">
          {[0.5, 1, 1.5, 2].map((spd) => (
            <button
              key={spd}
              type="button"
              className={`speed-pill ${motion.speed === spd ? 'active' : ''}`}
              onClick={() => onChangeSpeed(spd)}
            >
              {spd}x
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`transport-btn ${motion.loop ? 'is-toggled' : ''}`}
          onClick={onToggleLoop}
          title="Toggle Loop"
          aria-label="Toggle Loop"
        >
          <Repeat size={15} />
        </button>
      </div>
    </section>
  );
};
