import { LogoAsset } from '../types/motion';

const ALLOWED_EXTENSIONS = ['.svg', '.png'];

export class LogoValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LogoValidationError';
  }
}

export function validateLogoFile(file: File): 'svg' | 'png' {
  const lower = file.name.toLowerCase();
  const isSvg = file.type === 'image/svg+xml' || lower.endsWith('.svg');
  const isPng = file.type === 'image/png' || lower.endsWith('.png');

  if (!isSvg && !isPng) {
    throw new LogoValidationError(
      `Unsupported format (${file.type || lower.split('.').pop() || 'unknown'}). Upload an ${ALLOWED_EXTENSIONS.join(' or ')} logo for crisp transparency and optimized motion.`
    );
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new LogoValidationError('File exceeds 12 MB. Please upload an optimized SVG or PNG under 12 MB.');
  }
  return isSvg ? 'svg' : 'png';
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function isVividColor(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = max === 0 ? 0 : (max - min) / max;
  return lum > 30 && lum < 240 && sat > 0.18;
}

function extractDominantColorsFromImageData(data: Uint8ClampedArray): string[] {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();

  for (let i = 0; i < data.length; i += 16) {
    const a = data[i + 3];
    if (a < 80) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (!isVividColor(r, g, b)) continue;

    // Quantize to 24-step buckets
    const qr = Math.round(r / 24) * 24;
    const qg = Math.round(g / 24) * 24;
    const qb = Math.round(b / 24) * 24;
    const key = `${qr},${qg},${qb}`;
    const prev = buckets.get(key);
    if (prev) {
      prev.count += 1;
      prev.r += r;
      prev.g += g;
      prev.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }

  const sorted = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((b) => rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count));

  return sorted.length > 0 ? sorted : ['#0A84FF', '#5E5CE6'];
}

function extractColorsFromSvgString(svg: string): string[] {
  const hexMatches = svg.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
  const filtered = hexMatches.filter((hex) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return isVividColor(r, g, b);
  });
  const unique = Array.from(new Set(filtered.map((h) => h.toUpperCase()))).slice(0, 3);
  return unique.length > 0 ? unique : ['#0A84FF', '#5E5CE6'];
}

/**
 * Sanitizes and optimizes an SVG string:
 * - Strips scripts and inline event handlers
 * - Ensures a clean viewBox
 * - Tags vector primitives with data-motion-layer for per-layer choreography
 */
export function optimizeSvgMarkup(
  rawSvg: string
): {
  preparedSvg: string;
  url: string;
  width: number;
  height: number;
  layerCount: number;
  dominantColors: string[];
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new LogoValidationError('Invalid SVG file: could not parse XML markup.');
  }

  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new LogoValidationError('Invalid SVG: root <svg> element not found.');
  }

  // Remove potentially unsafe elements/attributes
  svgEl.querySelectorAll('script, foreignObject').forEach((el) => el.remove());
  svgEl.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.toLowerCase().startsWith('on')) {
        el.removeAttribute(attr.name);
      }
    }
  });

  // Normalize viewBox & dimensions
  let vb = svgEl.getAttribute('viewBox');
  let width = parseFloat(svgEl.getAttribute('width') || '0');
  let height = parseFloat(svgEl.getAttribute('height') || '0');

  if (!vb) {
    const w = width > 0 ? width : 120;
    const h = height > 0 ? height : 120;
    vb = `0 0 ${w} ${h}`;
    svgEl.setAttribute('viewBox', vb);
  }

  const vbParts = vb
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (vbParts.length === 4 && vbParts.every((n) => Number.isFinite(n))) {
    width = vbParts[2] || 120;
    height = vbParts[3] || 120;
  } else {
    width = width || 120;
    height = height || 120;
  }

  svgEl.setAttribute('width', '100%');
  svgEl.setAttribute('height', '100%');
  svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  // Tag animatable vector primitives for layer choreography
  const primitives = svgEl.querySelectorAll(
    'path, rect, circle, ellipse, polygon, polyline, line'
  );
  let layerIdx = 0;
  primitives.forEach((el) => {
    // Skip elements inside <defs> / <clipPath> / <mask>
    if (el.closest('defs, clipPath, mask, pattern')) return;
    el.setAttribute('data-motion-layer', String(layerIdx));
    // Ensure a fallback stroke exists for stroke-draw mode if none set
    if (!el.getAttribute('data-orig-fill')) {
      el.setAttribute('data-orig-fill', el.getAttribute('fill') || '');
    }
    if (!el.getAttribute('data-orig-stroke')) {
      el.setAttribute('data-orig-stroke', el.getAttribute('stroke') || '');
    }
    layerIdx++;
  });

  const serializer = new XMLSerializer();
  const preparedSvg = serializer.serializeToString(svgEl);

  // Create persistent data URL (immune to StrictMode unmount revocation)
  const canvasSvgEl = svgEl.cloneNode(true) as SVGElement;
  canvasSvgEl.setAttribute('width', String(Math.max(512, Math.round(width * 4))));
  canvasSvgEl.setAttribute('height', String(Math.max(512, Math.round(height * 4))));
  const canvasSvgStr = serializer.serializeToString(canvasSvgEl);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(canvasSvgStr)}`;

  const dominantColors = extractColorsFromSvgString(preparedSvg);

  return {
    preparedSvg,
    url,
    width: Math.round(width),
    height: Math.round(height),
    layerCount: layerIdx,
    dominantColors,
  };
}

/**
 * Optimizes an uploaded PNG:
 * - Detects alpha transparency
 * - Auto-trims empty transparent padding around the logo
 * - Extracts dominant brand colors for ambient glow
 */
export async function optimizePngFile(file: File): Promise<LogoAsset> {
  const rawUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new LogoValidationError('Failed to decode PNG image.'));
      image.src = rawUrl;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, w, h);
    const { data } = imgData;

    // Scan alpha bounds & transparency presence
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let hasTransparency = false;
    let foundPixel = false;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const alpha = data[(y * w + x) * 4 + 3];
        if (alpha < 250) {
          hasTransparency = true;
        }
        if (alpha > 8) {
          foundPixel = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const dominantColors = extractDominantColorsFromImageData(data);

    // If image has empty transparent margins, crop tightly + small 2% breathing margin
    let finalUrl = canvas.toDataURL('image/png');
    let outW = w;
    let outH = h;

    if (foundPixel && (minX > 4 || minY > 4 || maxX < w - 5 || maxY < h - 5)) {
      const cropW = Math.max(1, maxX - minX + 1);
      const cropH = Math.max(1, maxY - minY + 1);
      const pad = Math.round(Math.max(cropW, cropH) * 0.02);

      const trimCanvas = document.createElement('canvas');
      trimCanvas.width = cropW + pad * 2;
      trimCanvas.height = cropH + pad * 2;
      const trimCtx = trimCanvas.getContext('2d');
      if (trimCtx) {
        trimCtx.drawImage(canvas, minX, minY, cropW, cropH, pad, pad, cropW, cropH);
        finalUrl = trimCanvas.toDataURL('image/png');
        outW = trimCanvas.width;
        outH = trimCanvas.height;
      }
    }
    URL.revokeObjectURL(rawUrl);

    return {
      id: `logo-${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      kind: 'png',
      url: finalUrl,
      svgLayerCount: 0,
      width: outW,
      height: outH,
      hasTransparency,
      dominantColors,
      fileSizeBytes: file.size,
    };
  } catch (err) {
    URL.revokeObjectURL(rawUrl);
    throw err;
  }
}

export async function processUploadedLogo(file: File): Promise<LogoAsset> {
  const kind = validateLogoFile(file);

  if (kind === 'svg') {
    const rawSvg = await file.text();
    const optimized = optimizeSvgMarkup(rawSvg);
    return {
      id: `logo-${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      kind: 'svg',
      url: optimized.url,
      rawSvg,
      preparedSvg: optimized.preparedSvg,
      svgLayerCount: optimized.layerCount,
      width: optimized.width,
      height: optimized.height,
      hasTransparency: true,
      dominantColors: optimized.dominantColors,
      fileSizeBytes: file.size,
    };
  }

  return optimizePngFile(file);
}

export function createSampleLogoAsset(
  id: string,
  name: string,
  svg: string
): LogoAsset {
  const optimized = optimizeSvgMarkup(svg);
  return {
    id,
    name,
    kind: 'svg',
    url: optimized.url,
    rawSvg: svg,
    preparedSvg: optimized.preparedSvg,
    svgLayerCount: optimized.layerCount,
    width: optimized.width,
    height: optimized.height,
    hasTransparency: true,
    dominantColors: optimized.dominantColors,
    fileSizeBytes: new Blob([svg]).size,
    isSample: true,
  };
}
