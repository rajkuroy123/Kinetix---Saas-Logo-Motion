import {
  AspectRatioId,
  LogoAsset,
  MotionSettings,
  StageSettings,
} from '../types/motion';
import { evaluateMotionFrame } from './motionEvaluator';
import { getTemplateMeta } from './templates';

export function getExportDimensions(aspect: AspectRatioId): {
  width: number;
  height: number;
} {
  switch (aspect) {
    case '1:1':
      return { width: 1080, height: 1080 };
    case '9:16':
      return { width: 720, height: 1280 };
    case '21:9':
      return { width: 1440, height: 618 };
    case '16:9':
    default:
      return { width: 1280, height: 720 };
  }
}

function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stage: StageSettings
) {
  switch (stage.backgroundPreset) {
    case 'apple-light': {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(1, '#F2F4F8');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'silver-glass': {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#E8ECF2');
      g.addColorStop(0.5, '#F5F7FA');
      g.addColorStop(1, '#DCE2EC');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'aurora': {
      ctx.fillStyle = '#090910';
      ctx.fillRect(0, 0, w, h);
      const r1 = ctx.createRadialGradient(w * 0.25, h * 0.2, 20, w * 0.25, h * 0.2, w * 0.65);
      r1.addColorStop(0, 'rgba(94, 92, 230, 0.34)');
      r1.addColorStop(1, 'rgba(94, 92, 230, 0)');
      ctx.fillStyle = r1;
      ctx.fillRect(0, 0, w, h);

      const r2 = ctx.createRadialGradient(w * 0.78, h * 0.78, 20, w * 0.78, h * 0.78, w * 0.6);
      r2.addColorStop(0, 'rgba(10, 132, 255, 0.28)');
      r2.addColorStop(1, 'rgba(10, 132, 255, 0)');
      ctx.fillStyle = r2;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'midnight-blue': {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.5, w * 0.8);
      g.addColorStop(0, '#101B36');
      g.addColorStop(1, '#050811');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'custom': {
      ctx.fillStyle = stage.customBgColor || '#0D0E12';
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'transparent': {
      ctx.clearRect(0, 0, w, h);
      break;
    }
    case 'obsidian':
    default: {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, w * 0.75);
      g.addColorStop(0, '#171922');
      g.addColorStop(1, '#090A0E');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
  }
}

export function isLightBackground(stage: StageSettings): boolean {
  if (stage.textColor === 'light') return false;
  if (stage.textColor === 'dark') return true;
  if (
    stage.backgroundPreset === 'apple-light' ||
    stage.backgroundPreset === 'silver-glass'
  ) {
    return true;
  }
  if (stage.backgroundPreset === 'custom') {
    const hex = stage.customBgColor.replace('#', '');
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b > 148;
    }
  }
  return false;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(10, 132, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export async function exportMotionVideo(
  logo: LogoAsset,
  motion: MotionSettings,
  stage: StageSettings,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { width, height } = getExportDimensions(stage.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas for video export.');

  // Preload image bitmap
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to load logo image for export.'));
    image.src = logo.url;
  });

  const stream = canvas.captureStream(60);
  const mimeCandidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  const recorder = new MediaRecorder(
    stream,
    mimeType ? { mimeType, videoBitsPerSecond: 8_000_000 } : { videoBitsPerSecond: 8_000_000 }
  );

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const totalSec = motion.duration + (motion.loop ? 0 : 0.65);
  const lightBg = isLightBackground(stage);
  const baseUnit = Math.min(width, height);
  const maxLogoBox = baseUnit * 0.34 * motion.logoScale;
  const imgRatio = (logo.width || 1) / (logo.height || 1);
  const drawW = imgRatio >= 1 ? maxLogoBox : maxLogoBox * imgRatio;
  const drawH = imgRatio >= 1 ? maxLogoBox / imgRatio : maxLogoBox;

  const renderAtTime = (elapsedSec: number) => {
    const activeSec = Math.min(elapsedSec * motion.speed, motion.duration);
    const frame = evaluateMotionFrame(activeSec, motion);

    ctx.save();
    drawStageBackground(ctx, width, height, stage);

    const isPresentation = motion.templateId === 'brand-presentation';
    const hasLockup = stage.lockupEnabled && stage.brandTitle.trim().length > 0;
    const isHoriz = hasLockup && !isPresentation && stage.lockupLayout === 'horizontal';
    const centerX = isHoriz ? width * 0.5 - drawW * 0.72 : width * 0.5;
    const centerY =
      hasLockup && !isHoriz ? height * 0.5 - drawH * 0.28 : height * 0.5;

    // Ambient glow
    if (stage.glowEnabled) {
      const glowRadius = Math.max(drawW, drawH) * 1.45 * frame.glowScale;
      const g = ctx.createRadialGradient(centerX, centerY, 4, centerX, centerY, glowRadius);
      const alpha = 0.36 * stage.glowIntensity * frame.glowOpacity;
      g.addColorStop(0, hexToRgba(stage.glowColor, alpha));
      g.addColorStop(0.55, hexToRgba(stage.glowColor, alpha * 0.35));
      g.addColorStop(1, hexToRgba(stage.glowColor, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }

    // Pulse rings
    for (const ring of frame.pulseRings) {
      const radius = Math.max(drawW, drawH) * (0.48 + ring.progress * 0.95);
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(stage.glowColor || '#0A84FF', ring.opacity * 0.85);
      ctx.lineWidth = Math.max(2, (1 - ring.progress) * 4);
      ctx.stroke();
    }

    // 15s Brand Presentation: Glassmorphic Backdrop Card & Brand Guidelines
    const pres = frame.presentation;
    const brandC1 = logo.dominantColors[0] || '#0A84FF';
    const brandC2 = logo.dominantColors[1] || '#5E5CE6';
    const brandC3 = logo.dominantColors[2] || '#F5F5F7';
    const scaleFactor = baseUnit / 460;
    if (pres && pres.shards.length > 0) {
      ctx.save();
      for (const sh of pres.shards) {
        if (sh.opacity < 0.02) continue;
        const sx = centerX + sh.x * width * 0.45;
        const sy = centerY + sh.y * height * 0.45;
        const sz = sh.size * scaleFactor;
        ctx.save();
        ctx.globalAlpha = sh.opacity;
        if (sh.blur > 0.2) {
          ctx.filter = `blur(${(sh.blur * scaleFactor).toFixed(1)}px)`;
        }
        ctx.fillStyle =
          sh.tint === 'brand' ? brandC1 : sh.tint === 'warm' ? '#75AAFF' : '#D9F1FF';
        ctx.beginPath();
        ctx.arc(sx, sy, sz, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    if (pres && pres.glassCardOpacity > 0.01) {
      ctx.save();
      const cardS = Math.max(drawW, drawH) * 1.42 * pres.glassCardScale;
      ctx.globalAlpha = pres.glassCardOpacity;
      ctx.translate(
        centerX + frame.translateX * scaleFactor,
        centerY + frame.translateY * scaleFactor
      );
      ctx.scale(Math.cos(((pres.cameraYawDeg * 0.42) * Math.PI) / 180), 1);
      ctx.beginPath();
      ctx.roundRect(-cardS * 0.5, -cardS * 0.5, cardS, cardS, cardS * 0.22);
      ctx.fillStyle = lightBg ? 'rgba(225,242,255,0.68)' : 'rgba(205,232,255,0.10)';
      ctx.fill();
      ctx.strokeStyle = lightBg ? 'rgba(255,255,255,0.95)' : 'rgba(217,241,255,0.32)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    if (pres && pres.guidelinesOpacity > 0.01) {
      ctx.save();
      const boxS = Math.max(drawW, drawH) * 1.62;
      ctx.globalAlpha = pres.guidelinesOpacity;
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = lightBg ? 'rgba(29,29,31,0.14)' : 'rgba(245,245,247,0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.5);
      ctx.lineTo(width, height * 0.5);
      ctx.moveTo(width * 0.5, 0);
      ctx.lineTo(width * 0.5, height);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.5, boxS * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(width * 0.5, height * 0.5);
      ctx.strokeStyle = brandC1;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-boxS * 0.5, -boxS * 0.5, boxS * pres.guidelinesDraw, boxS, 24);
      ctx.stroke();
      ctx.restore();
    }

    // Logo draw
    ctx.save();
    ctx.translate(
      centerX + frame.translateX * scaleFactor,
      centerY + frame.translateY * scaleFactor
    );
    ctx.rotate((frame.rotateZ * Math.PI) / 180);
    // Approximate 3D perspective compression
    const rxScale = Math.cos((frame.rotateX * Math.PI) / 180);
    const ryScale = Math.cos((frame.rotateY * Math.PI) / 180);
    ctx.scale(frame.scaleX * ryScale, frame.scaleY * rxScale);
    if (Math.abs(frame.skewX) > 0.05) {
      ctx.transform(1, 0, Math.tan((frame.skewX * Math.PI) / 180), 1, 0, 0);
    }

    ctx.globalAlpha = Math.max(0, Math.min(1, frame.opacity));
    if (frame.blurPx > 0.2) {
      ctx.filter = `blur(${(frame.blurPx * scaleFactor * 0.8).toFixed(1)}px)`;
    }

    // Clip wipe if revealProgress < 0.999
    if (frame.revealProgress < 0.999) {
      ctx.beginPath();
      const wipeW = (drawW + 40) * frame.revealProgress;
      ctx.rect(-drawW * 0.5 - 20, -drawH * 0.5 - 20, wipeW, drawH + 40);
      ctx.clip();
    }

    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);

    // Specular sheen overlay
    if (stage.specularSweep && frame.sheenOpacity > 0.01) {
      ctx.globalCompositeOperation = 'source-atop';
      const sheenX = -drawW * 0.5 + drawW * frame.sheenPosition;
      const sheenGrad = ctx.createLinearGradient(
        sheenX - drawW * 0.35,
        -drawH * 0.5,
        sheenX + drawW * 0.35,
        drawH * 0.5
      );
      sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
      sheenGrad.addColorStop(0.5, `rgba(255,255,255,${frame.sheenOpacity * 0.65})`);
      sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(-drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();

    // Linear beam line
    if (frame.beamOpacity > 0.02) {
      const bx = centerX - drawW * 0.65 + drawW * 1.3 * frame.beamPosition;
      const beamGrad = ctx.createLinearGradient(bx - 16, 0, bx + 16, 0);
      beamGrad.addColorStop(0, hexToRgba(stage.glowColor, 0));
      beamGrad.addColorStop(0.5, `rgba(255,255,255,${frame.beamOpacity * 0.9})`);
      beamGrad.addColorStop(1, hexToRgba(stage.glowColor, 0));
      ctx.fillStyle = beamGrad;
      ctx.fillRect(bx - 16, centerY - drawH * 0.72, 32, drawH * 1.44);
    }

    // Optional Wordmark Lockup
    if (hasLockup) {
      const textMainColor = lightBg ? '#1D1D1F' : '#F5F5F7';
      const textSubColor = lightBg ? 'rgba(29,29,31,0.62)' : 'rgba(245,245,247,0.62)';
      const titleSize = Math.round(baseUnit * 0.072);
      const subSize = Math.round(baseUnit * 0.028);

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, frame.textOpacity));
      if (frame.textBlurPx > 0.2) {
        ctx.filter = `blur(${(frame.textBlurPx * 0.7).toFixed(1)}px)`;
      }
      ctx.fillStyle = textMainColor;
      ctx.font = `600 ${titleSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif`;

      if (isHoriz) {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const tx = centerX + drawW * 0.66 + frame.textTranslateX * scaleFactor;
        const ty =
          centerY -
          (stage.brandSubtitle.trim() ? subSize * 0.55 : 0) +
          frame.textTranslateY * scaleFactor;
        ctx.fillText(stage.brandTitle, tx, ty);

        if (stage.brandSubtitle.trim()) {
          ctx.filter = 'none';
          ctx.globalAlpha = Math.max(0, Math.min(1, frame.subtitleOpacity));
          ctx.fillStyle = textSubColor;
          ctx.font = `400 ${subSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", sans-serif`;
          ctx.fillText(
            stage.brandSubtitle,
            tx,
            ty + titleSize * 0.78 + frame.subtitleTranslateY * scaleFactor
          );
        }
      } else {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const tx = centerX + frame.textTranslateX * scaleFactor;
        const ty = centerY + drawH * 0.64 + frame.textTranslateY * scaleFactor;
        ctx.fillText(stage.brandTitle, tx, ty);

        if (stage.brandSubtitle.trim()) {
          ctx.filter = 'none';
          ctx.globalAlpha = Math.max(0, Math.min(1, frame.subtitleOpacity));
          ctx.fillStyle = textSubColor;
          ctx.font = `400 ${subSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", sans-serif`;
          ctx.fillText(
            stage.brandSubtitle,
            tx,
            ty + titleSize * 1.15 + frame.subtitleTranslateY * scaleFactor
          );
        }
      }
      ctx.restore();
    }

    // Beat 3 Asymmetric Split Color System (right half) & Beat 4 Centered 3-Column Bento
    if (pres && pres.paletteOpacity > 0.01) {
      const tokens = [
        { role: 'Primary', hex: brandC1.toUpperCase() },
        { role: 'Accent', hex: brandC2.toUpperCase() },
        { role: 'Tint', hex: brandC3.toUpperCase() },
        { role: 'Surface', hex: lightBg ? '#F5F7FA' : '#090A0E' },
      ];
      ctx.save();
      ctx.globalAlpha = pres.paletteOpacity;
      const panelX = width * 0.49 + (1 - pres.paletteProgress) * 32;
      const rowW = width * 0.43;
      const rowH = baseUnit * 0.1;
      const gap = baseUnit * 0.022;
      const totalH = tokens.length * rowH + (tokens.length - 1) * gap;
      const startY = height * 0.5 - totalH * 0.5;

      tokens.forEach((t, idx) => {
        const y = startY + idx * (rowH + gap);
        ctx.beginPath();
        ctx.roundRect(panelX, y, rowW, rowH, 14);
        ctx.fillStyle = lightBg ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.07)';
        ctx.fill();
        ctx.strokeStyle = lightBg ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(panelX + rowH * 0.48, y + rowH * 0.5, rowH * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = t.hex;
        ctx.fill();

        ctx.fillStyle = lightBg ? '#1D1D1F' : '#F5F5F7';
        ctx.font = `600 ${Math.round(baseUnit * 0.025)}px -apple-system, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.role, panelX + rowH * 0.92, y + rowH * 0.5);

        ctx.fillStyle = lightBg ? 'rgba(29,29,31,0.62)' : 'rgba(245,245,247,0.62)';
        ctx.font = `500 ${Math.round(baseUnit * 0.022)}px monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(t.hex, panelX + rowW - 18, y + rowH * 0.5);
      });
      ctx.restore();
    }

    if (pres && pres.useCasesOpacity > 0.01) {
      const surfaces = [
        { label: 'Obsidian', bg: '#0D0E14', fg: '#F5F5F7', border: 'rgba(255,255,255,0.16)' },
        { label: 'Paper', bg: '#F4F6FA', fg: '#1D1D1F', border: 'rgba(0,0,0,0.08)' },
        { label: 'Frosted', bg: hexToRgba(brandC1, 0.26), fg: '#F5F5F7', border: hexToRgba(brandC1, 0.55) },
      ];
      ctx.save();
      ctx.globalAlpha = pres.useCasesOpacity;
      const cardW = baseUnit * 0.34;
      const cardH = baseUnit * 0.42;
      const gap = baseUnit * 0.036;
      const totalW = surfaces.length * cardW + (surfaces.length - 1) * gap;
      const startX = width * 0.5 - totalW * 0.5;
      const y = height * 0.5 - cardH * 0.5 + (1 - pres.useCasesProgress) * 24;

      surfaces.forEach((s, idx) => {
        const x = startX + idx * (cardW + gap);
        ctx.beginPath();
        ctx.roundRect(x, y, cardW, cardH, 22);
        ctx.fillStyle = s.bg;
        ctx.fill();
        ctx.strokeStyle = s.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const mini = Math.min(cardW, cardH) * 0.42;
        ctx.drawImage(img, x + cardW * 0.5 - mini * 0.5, y + cardH * 0.42 - mini * 0.5, mini, mini);

        ctx.fillStyle = s.fg;
        ctx.font = `600 ${Math.round(baseUnit * 0.025)}px -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(s.label, x + cardW * 0.5, y + cardH * 0.82);
      });
      ctx.restore();
    }

    ctx.restore();
  };

  return new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    };
    recorder.onerror = (e) => reject(e);

    const startTs = performance.now();
    const durationMs = (totalSec / motion.speed) * 1000;
    recorder.start(100);

    const step = (now: number) => {
      const elapsedMs = now - startTs;
      const elapsedSec = elapsedMs / 1000;
      renderAtTime(elapsedSec);
      onProgress?.(Math.min(1, elapsedMs / durationMs));

      if (elapsedMs < durationMs) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => recorder.stop(), 80);
      }
    };

    requestAnimationFrame(step);
  });
}

function getCssKeyframesForTemplate(motion: MotionSettings): string {
  const i = motion.intensity;
  switch (motion.templateId) {
    case 'saas-loop':
      return `@keyframes kinetix-logo-motion {
  0%, 100% { transform: translate3d(0, 0, 0) scale(1) rotateY(0deg); }
  25% { transform: translate3d(0, ${(-8 * i).toFixed(1)}px, 0) scale(${(1 + 0.025 * i).toFixed(3)}) rotateY(${(7 * i).toFixed(1)}deg); }
  50% { transform: translate3d(0, 0, 0) scale(${(1 + 0.03 * i).toFixed(3)}) rotateY(0deg); }
  75% { transform: translate3d(0, ${(8 * i).toFixed(1)}px, 0) scale(${(1 - 0.015 * i).toFixed(3)}) rotateY(${(-7 * i).toFixed(1)}deg); }
}`;
    case 'stripe-glass':
      return `@keyframes kinetix-logo-motion {
  0% { opacity: 0; filter: blur(${(20 * i).toFixed(0)}px); transform: translate3d(0, ${(24 * i).toFixed(1)}px, 0) scale(${(1 + 0.14 * i).toFixed(3)}) rotateY(${(-14 * i).toFixed(1)}deg); }
  60% { opacity: 1; filter: blur(0px); transform: translate3d(0, ${(-3 * i).toFixed(1)}px, 0) scale(1.01) rotateY(0deg); }
  100% { opacity: 1; filter: blur(0px); transform: translate3d(0, 0, 0) scale(1) rotateY(0deg); }
}`;
    case 'framer-glide':
      return `@keyframes kinetix-logo-motion {
  0% { opacity: 0; filter: blur(${(8 * i).toFixed(0)}px); transform: translate3d(${(-44 * i).toFixed(1)}px, 0, 0) skewX(${(-7 * i).toFixed(1)}deg) scale(0.94); }
  72% { opacity: 1; filter: blur(0px); transform: translate3d(${(3 * i).toFixed(1)}px, 0, 0) skewX(0.5deg) scale(1.01); }
  100% { opacity: 1; filter: blur(0px); transform: translate3d(0, 0, 0) skewX(0deg) scale(1); }
}`;
    case 'raycast-orbit':
      return `@keyframes kinetix-logo-motion {
  0% { opacity: 0; filter: blur(8px); transform: perspective(900px) translate3d(0, ${(20 * i).toFixed(1)}px, 0) rotateX(${(24 * i).toFixed(1)}deg) rotateY(${(-24 * i).toFixed(1)}deg) scale(0.76); }
  70% { opacity: 1; filter: blur(0px); transform: perspective(900px) translate3d(0, -2px, 0) rotateX(-2deg) rotateY(2deg) scale(1.02); }
  100% { opacity: 1; filter: blur(0px); transform: perspective(900px) translate3d(0, 0, 0) rotateX(0deg) rotateY(0deg) scale(1); }
}`;
    case 'loom-cascade':
      return `@keyframes kinetix-logo-motion {
  0% { opacity: 0; transform: translate3d(0, ${(18 * i).toFixed(1)}px, 0) scale(${(1 - 0.5 * i).toFixed(2)}) rotate(${(-12 * i).toFixed(1)}deg); }
  58% { opacity: 1; transform: translate3d(0, -3px, 0) scale(${(1 + 0.08 * i).toFixed(3)}) rotate(2deg); }
  80% { transform: translate3d(0, 1px, 0) scale(0.985) rotate(-0.5deg); }
  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1) rotate(0deg); }
}`;
    case 'linear-beam':
      return `@keyframes kinetix-logo-motion {
  0% { opacity: 0; filter: blur(10px); clip-path: inset(0 100% 0 0); transform: scale(0.92); }
  65% { opacity: 1; filter: blur(0px); clip-path: inset(0 0% 0 0); transform: scale(1.01); }
  100% { opacity: 1; filter: blur(0px); clip-path: inset(0 0% 0 0); transform: scale(1); }
}`;
    case 'apple-spring':
    default:
      return `@keyframes kinetix-logo-motion {
  0% { opacity: 0; filter: blur(${(12 * i).toFixed(0)}px); transform: perspective(1000px) translate3d(0, ${(26 * i).toFixed(1)}px, 0) rotateX(${(14 * i).toFixed(1)}deg) scale(${(1 - 0.34 * i).toFixed(2)}); }
  62% { opacity: 1; filter: blur(0px); transform: perspective(1000px) translate3d(0, -2px, 0) rotateX(-1deg) scale(${(1 + 0.035 * i).toFixed(3)}); }
  82% { transform: perspective(1000px) translate3d(0, 0.5px, 0) rotateX(0.3deg) scale(0.994); }
  100% { opacity: 1; filter: blur(0px); transform: perspective(1000px) translate3d(0, 0, 0) rotateX(0deg) scale(1); }
}`;
  }
}

export function generateHtmlCssEmbed(
  logo: LogoAsset,
  motion: MotionSettings,
  stage: StageSettings
): string {
  const meta = getTemplateMeta(motion.templateId);
  const dur = (motion.duration / motion.speed).toFixed(2);
  const iteration =
    motion.templateId === 'saas-loop' || motion.loop ? 'infinite' : '1 forwards';
  const bg =
    stage.backgroundPreset === 'apple-light'
      ? '#f5f7fa'
      : stage.backgroundPreset === 'custom'
      ? stage.customBgColor
      : '#090a0e';
  const textCol = isLightBackground(stage) ? '#1d1d1f' : '#f5f5f7';

  const logoMarkup =
    logo.kind === 'svg' && logo.rawSvg
      ? logo.rawSvg.replace('<svg', '<svg class="kinetix-svg"')
      : `<img class="kinetix-img" src="./${logo.name}.png" alt="${logo.name} logo" />`;

  return `<!-- Kinetix SaaS Logo Motion Export • Template: ${meta.name} -->
<div class="kinetix-stage">
  <div class="kinetix-glow"></div>
  <div class="kinetix-lockup">
    <div class="kinetix-logo-wrap">
      ${logoMarkup}
    </div>${
      stage.lockupEnabled && stage.brandTitle.trim()
        ? `
    <div class="kinetix-text">
      <div class="kinetix-title">${stage.brandTitle}</div>${
        stage.brandSubtitle.trim()
          ? `\n      <div class="kinetix-subtitle">${stage.brandSubtitle}</div>`
          : ''
      }
    </div>`
        : ''
    }
  </div>
</div>

<style>
.kinetix-stage {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 360px;
  background: ${bg};
  border-radius: 20px;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif;
}
.kinetix-glow {
  position: absolute;
  width: 240px;
  height: 240px;
  border-radius: 50%;
  background: radial-gradient(circle, ${hexToRgba(stage.glowColor, 0.35)} 0%, transparent 70%);
  filter: blur(28px);
  pointer-events: none;
}
.kinetix-lockup {
  position: relative;
  display: flex;
  flex-direction: ${stage.lockupLayout === 'horizontal' ? 'row' : 'column'};
  align-items: center;
  gap: 18px;
}
.kinetix-logo-wrap {
  width: 112px;
  height: 112px;
  display: grid;
  place-items: center;
  will-change: transform, opacity, filter;
  animation: kinetix-logo-motion ${dur}s cubic-bezier(0.22, 1, 0.36, 1) ${iteration};
}
.kinetix-svg, .kinetix-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.kinetix-text {
  color: ${textCol};
  text-align: ${stage.lockupLayout === 'horizontal' ? 'left' : 'center'};
  animation: kinetix-text-in ${dur}s cubic-bezier(0.16, 1, 0.3, 1) ${iteration};
}
.kinetix-title { font-size: 28px; font-weight: 600; letter-spacing: -0.025em; }
.kinetix-subtitle { font-size: 13px; opacity: 0.64; margin-top: 2px; }
${getCssKeyframesForTemplate(motion)}
@keyframes kinetix-text-in {
  0%, 20% { opacity: 0; transform: translateY(12px); filter: blur(6px); }
  75%, 100% { opacity: 1; transform: translateY(0); filter: blur(0px); }
}
</style>`;
}

export function generateAnimatedSvg(
  logo: LogoAsset,
  motion: MotionSettings
): string | null {
  if (logo.kind !== 'svg' || !logo.preparedSvg) return null;
  const dur = (motion.duration / motion.speed).toFixed(2);
  const iter = motion.templateId === 'saas-loop' || motion.loop ? 'infinite' : '1 forwards';
  const styleBlock = `<style>
  svg { overflow: visible; }
  [data-motion-layer] {
    transform-box: fill-box;
    transform-origin: center;
    animation: kinetix-layer ${dur}s cubic-bezier(0.22, 1, 0.36, 1) ${iter};
  }
  @keyframes kinetix-layer {
    0% { opacity: 0; transform: translateY(10px) scale(0.82); }
    65% { opacity: 1; transform: translateY(-1px) scale(1.03); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
</style>`;

  return logo.preparedSvg.replace(/(<svg[^>]*>)/i, `$1\n${styleBlock}`);
}
