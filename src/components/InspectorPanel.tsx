import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Film,
  Layers,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  BackgroundPresetId,
  LogoAsset,
  MotionSettings,
  StageSettings,
} from '../types/motion';
import { getTemplateMeta } from '../engine/templates';
import { SpringCurvePreview } from './SpringCurvePreview';
import {
  exportMotionVideo,
  generateAnimatedSvg,
  generateHtmlCssEmbed,
} from '../engine/exporter';

type InspectorTab = 'motion' | 'stage' | 'export';

interface InspectorPanelProps {
  logo: LogoAsset;
  motion: MotionSettings;
  stage: StageSettings;
  onChangeMotion: (patch: Partial<MotionSettings>) => void;
  onChangeStage: (patch: Partial<StageSettings>) => void;
  onResetTemplateDefaults: () => void;
}

const TABS: Array<{ id: InspectorTab; label: string; icon: React.ReactNode }> = [
  { id: 'motion', label: 'Motion', icon: <Sliders size={12} /> },
  { id: 'stage', label: 'Stage', icon: <Palette size={12} /> },
  { id: 'export', label: 'Export', icon: <Download size={12} /> },
];

const BG_PRESETS: Array<{ id: BackgroundPresetId; label: string; swatch: string }> = [
  { id: 'obsidian', label: 'Obsidian', swatch: 'radial-gradient(circle, #222531, #090a0e)' },
  { id: 'apple-light', label: 'Paper', swatch: 'linear-gradient(135deg, #ffffff, #eef1f6)' },
  { id: 'silver-glass', label: 'Silver', swatch: 'linear-gradient(135deg, #e5eaf1, #cfd7e3)' },
  { id: 'aurora', label: 'Aurora', swatch: 'radial-gradient(circle at 30% 30%, #5e5ce6, #090910 75%)' },
  { id: 'midnight-blue', label: 'Midnight', swatch: 'radial-gradient(circle, #14254c, #050811)' },
  { id: 'transparent', label: 'Alpha', swatch: 'repeating-conic-gradient(#80808040 0% 25%, transparent 0% 50%) 50% / 10px 10px' },
  { id: 'custom', label: 'Custom', swatch: 'conic-gradient(#ff375f, #ff9f0a, #30d158, #0a84ff, #bf5af2, #ff375f)' },
];

function sliderFillStyle(value: number, min: number, max: number): React.CSSProperties {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return { '--slider-pct': `${pct.toFixed(1)}%` } as React.CSSProperties;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  logo,
  motion,
  stage,
  onChangeMotion,
  onChangeStage,
  onResetTemplateDefaults,
}) => {
  const [tab, setTab] = useState<InspectorTab>('motion');
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const tplMeta = getTemplateMeta(motion.templateId);
  const tabIdx = TABS.findIndex((t) => t.id === tab);

  const handleExportVideo = async () => {
    if (isExportingVideo) return;
    setIsExportingVideo(true);
    setExportProgress(0);
    setExportStatus('Rendering 60fps frames...');
    try {
      const blob = await exportMotionVideo(logo, motion, stage, (pct) => {
        setExportProgress(Math.round(pct * 100));
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${logo.name}-${motion.templateId}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setExportStatus('Saved WebM video to Downloads');
    } catch (err) {
      setExportStatus(
        err instanceof Error ? err.message : 'Video export failed in this browser.'
      );
    } finally {
      setIsExportingVideo(false);
    }
  };

  const handleCopyHtmlCss = async () => {
    const code = generateHtmlCssEmbed(logo, motion, stage);
    await navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2200);
  };

  const handleDownloadHtml = () => {
    const code = generateHtmlCssEmbed(logo, motion, stage);
    const blob = new Blob([code], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${logo.name}-${motion.templateId}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleDownloadAnimatedSvg = () => {
    const svgOut = generateAnimatedSvg(logo, motion);
    if (!svgOut) return;
    const blob = new Blob([svgOut], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${logo.name}-${motion.templateId}-animated.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <aside className="floating-panel right-dock" aria-label="Inspector">
      {/* Sliding Apple Segmented Control */}
      <div className="dock-tabs-wrap">
        <div className="sliding-segment inspector-segment" role="tablist">
          <div
            className="sliding-thumb"
            style={{
              width: '33.3333%',
              transform: `translate3d(${tabIdx * 100}%, 0, 0)`,
            }}
          />
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`sliding-seg-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-scroll">
        {tab === 'motion' && (
          <div key="motion" className="inspector-stack panel-enter">
            <SpringCurvePreview
              stiffness={motion.stiffness}
              damping={motion.damping}
              accent={tplMeta.accent}
            />

            {/* Grouped Inset Timing & Spring Controls */}
            <div className="inset-group">
              <div className="control-block">
                <div className="control-row">
                  <label htmlFor="ctrl-duration">Duration</label>
                  <span className="tabular-val">{motion.duration.toFixed(1)}s</span>
                </div>
                <input
                  id="ctrl-duration"
                  type="range"
                  className="apple-slider"
                  min={motion.templateId === 'brand-presentation' ? 8 : 0.8}
                  max={motion.templateId === 'brand-presentation' ? 24 : 6}
                  step={motion.templateId === 'brand-presentation' ? 0.5 : 0.1}
                  value={motion.duration}
                  style={sliderFillStyle(
                    motion.duration,
                    motion.templateId === 'brand-presentation' ? 8 : 0.8,
                    motion.templateId === 'brand-presentation' ? 24 : 6
                  )}
                  onChange={(e) => onChangeMotion({ duration: parseFloat(e.target.value) })}
                />
              </div>

              <div className="control-block">
                <div className="control-row">
                  <label htmlFor="ctrl-intensity">Intensity</label>
                  <span className="tabular-val">{Math.round(motion.intensity * 100)}%</span>
                </div>
                <input
                  id="ctrl-intensity"
                  type="range"
                  className="apple-slider"
                  min={0.3}
                  max={1.6}
                  step={0.05}
                  value={motion.intensity}
                  style={sliderFillStyle(motion.intensity, 0.3, 1.6)}
                  onChange={(e) => onChangeMotion({ intensity: parseFloat(e.target.value) })}
                />
              </div>

              <div className="control-block">
                <div className="control-row">
                  <label htmlFor="ctrl-stiffness">Spring Stiffness</label>
                  <span className="tabular-val">{motion.stiffness}</span>
                </div>
                <input
                  id="ctrl-stiffness"
                  type="range"
                  className="apple-slider"
                  min={90}
                  max={380}
                  step={5}
                  value={motion.stiffness}
                  style={sliderFillStyle(motion.stiffness, 90, 380)}
                  onChange={(e) =>
                    onChangeMotion({ stiffness: parseInt(e.target.value, 10) })
                  }
                />
              </div>

              <div className="control-block">
                <div className="control-row">
                  <label htmlFor="ctrl-damping">Spring Damping</label>
                  <span className="tabular-val">{motion.damping}</span>
                </div>
                <input
                  id="ctrl-damping"
                  type="range"
                  className="apple-slider"
                  min={8}
                  max={38}
                  step={1}
                  value={motion.damping}
                  style={sliderFillStyle(motion.damping, 8, 38)}
                  onChange={(e) =>
                    onChangeMotion({ damping: parseInt(e.target.value, 10) })
                  }
                />
              </div>

              <div className="control-block">
                <div className="control-row">
                  <label htmlFor="ctrl-scale">Logo Scale</label>
                  <span className="tabular-val">{Math.round(motion.logoScale * 100)}%</span>
                </div>
                <input
                  id="ctrl-scale"
                  type="range"
                  className="apple-slider"
                  min={0.55}
                  max={1.45}
                  step={0.05}
                  value={motion.logoScale}
                  style={sliderFillStyle(motion.logoScale, 0.55, 1.45)}
                  onChange={(e) => onChangeMotion({ logoScale: parseFloat(e.target.value) })}
                />
              </div>
            </div>

            <div className="inset-group">
              <div className="toggle-row">
                <div className="toggle-copy">
                  <span className="toggle-title">
                    <Layers size={13} /> Stagger SVG Layers
                  </span>
                  <span className="toggle-hint">
                    {logo.kind === 'svg' && logo.svgLayerCount > 1
                      ? `${logo.svgLayerCount} vector shapes`
                      : 'For multi-shape SVGs'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  className="apple-switch"
                  checked={motion.staggerSvgLayers}
                  disabled={logo.kind !== 'svg' || logo.svgLayerCount <= 1}
                  onChange={(e) => onChangeMotion({ staggerSvgLayers: e.target.checked })}
                />
              </div>

              {motion.loop && motion.templateId !== 'saas-loop' && (
                <div className="control-block">
                  <div className="control-row">
                    <label htmlFor="ctrl-pause">Loop Hold</label>
                    <span className="tabular-val">{motion.loopPause.toFixed(1)}s</span>
                  </div>
                  <input
                    id="ctrl-pause"
                    type="range"
                    className="apple-slider"
                    min={0.2}
                    max={2.4}
                    step={0.1}
                    value={motion.loopPause}
                    style={sliderFillStyle(motion.loopPause, 0.2, 2.4)}
                    onChange={(e) =>
                      onChangeMotion({ loopPause: parseFloat(e.target.value) })
                    }
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              className="secondary-btn full-width"
              onClick={onResetTemplateDefaults}
            >
              <RotateCcw size={13} />
              <span>Reset to Template Preset</span>
            </button>
          </div>
        )}

        {tab === 'stage' && (
          <div key="stage" className="inspector-stack panel-enter">
            <div className="inset-group">
              <div className="control-row">
                <label>Backdrop Surface</label>
              </div>
              <div className="bg-swatch-grid">
                {BG_PRESETS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    className={`bg-swatch-btn ${
                      stage.backgroundPreset === bg.id ? 'active' : ''
                    }`}
                    onClick={() => onChangeStage({ backgroundPreset: bg.id })}
                    title={bg.label}
                  >
                    <span className="bg-swatch-circle" style={{ background: bg.swatch }} />
                    <span className="bg-swatch-label">{bg.label}</span>
                  </button>
                ))}
              </div>
              {stage.backgroundPreset === 'custom' && (
                <div className="color-picker-row reveal-in">
                  <span>Custom Color</span>
                  <input
                    type="color"
                    value={stage.customBgColor}
                    onChange={(e) => onChangeStage({ customBgColor: e.target.value })}
                  />
                </div>
              )}
            </div>

            <div className="inset-group">
              <div className="toggle-row">
                <div className="toggle-copy">
                  <span className="toggle-title">
                    <Sparkles size={13} /> Brand Ambient Glow
                  </span>
                  <span className="toggle-hint">Auto-sampled palette</span>
                </div>
                <input
                  type="checkbox"
                  className="apple-switch"
                  checked={stage.glowEnabled}
                  onChange={(e) => onChangeStage({ glowEnabled: e.target.checked })}
                />
              </div>

              {stage.glowEnabled && (
                <>
                  <div className="brand-colors-row">
                    <div className="brand-swatches">
                      {logo.dominantColors.map((col) => (
                        <button
                          key={col}
                          type="button"
                          className={`brand-dot ${stage.glowColor === col ? 'active' : ''}`}
                          style={{ background: col }}
                          onClick={() => onChangeStage({ glowColor: col })}
                          title={`Use logo color ${col}`}
                        />
                      ))}
                    </div>
                    <input
                      type="color"
                      value={stage.glowColor}
                      onChange={(e) => onChangeStage({ glowColor: e.target.value })}
                      aria-label="Glow color"
                    />
                  </div>

                  <div className="control-block">
                    <div className="control-row">
                      <label htmlFor="ctrl-glow-int">Glow Intensity</label>
                      <span className="tabular-val">
                        {Math.round(stage.glowIntensity * 100)}%
                      </span>
                    </div>
                    <input
                      id="ctrl-glow-int"
                      type="range"
                      className="apple-slider"
                      min={0.2}
                      max={1.5}
                      step={0.05}
                      value={stage.glowIntensity}
                      style={sliderFillStyle(stage.glowIntensity, 0.2, 1.5)}
                      onChange={(e) =>
                        onChangeStage({ glowIntensity: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                </>
              )}

              <div className="toggle-row">
                <span className="toggle-title">Specular Light Sweep</span>
                <input
                  type="checkbox"
                  className="apple-switch"
                  checked={stage.specularSweep}
                  onChange={(e) => onChangeStage({ specularSweep: e.target.checked })}
                />
              </div>

              <div className="toggle-row">
                <span className="toggle-title">Glass Reflection</span>
                <input
                  type="checkbox"
                  className="apple-switch"
                  checked={stage.reflectionEnabled}
                  onChange={(e) => onChangeStage({ reflectionEnabled: e.target.checked })}
                />
              </div>

              <div className="toggle-row">
                <span className="toggle-title">Studio Safe Grid</span>
                <input
                  type="checkbox"
                  className="apple-switch"
                  checked={stage.showGrid}
                  onChange={(e) => onChangeStage({ showGrid: e.target.checked })}
                />
              </div>
            </div>

            <div className="inset-group">
              <div className="toggle-row">
                <div className="toggle-copy">
                  <span className="toggle-title">SaaS Wordmark Lockup</span>
                  <span className="toggle-hint">Title &amp; tagline</span>
                </div>
                <input
                  type="checkbox"
                  className="apple-switch"
                  checked={stage.lockupEnabled}
                  onChange={(e) => onChangeStage({ lockupEnabled: e.target.checked })}
                />
              </div>

              {stage.lockupEnabled && (
                <div className="lockup-fields reveal-in">
                  <input
                    type="text"
                    className="apple-input"
                    placeholder="Brand name (e.g. Prism)"
                    value={stage.brandTitle}
                    onChange={(e) => onChangeStage({ brandTitle: e.target.value })}
                  />
                  <input
                    type="text"
                    className="apple-input"
                    placeholder="Tagline (optional)"
                    value={stage.brandSubtitle}
                    onChange={(e) => onChangeStage({ brandSubtitle: e.target.value })}
                  />
                  <div className="sliding-segment lockup-segment">
                    <div
                      className="sliding-thumb"
                      style={{
                        width: '50%',
                        transform: `translate3d(${
                          stage.lockupLayout === 'stacked' ? 100 : 0
                        }%, 0, 0)`,
                      }}
                    />
                    <button
                      type="button"
                      className={`sliding-seg-btn ${
                        stage.lockupLayout === 'horizontal' ? 'active' : ''
                      }`}
                      onClick={() => onChangeStage({ lockupLayout: 'horizontal' })}
                    >
                      Horizontal
                    </button>
                    <button
                      type="button"
                      className={`sliding-seg-btn ${
                        stage.lockupLayout === 'stacked' ? 'active' : ''
                      }`}
                      onClick={() => onChangeStage({ lockupLayout: 'stacked' })}
                    >
                      Stacked
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'export' && (
          <div key="export" className="inspector-stack panel-enter">
            <div className="inset-group export-group">
              <div className="export-card-head">
                <div className="export-icon-badge blue">
                  <Film size={15} />
                </div>
                <div>
                  <div className="export-title">60fps Studio Video</div>
                  <div className="export-sub">
                    Renders crisp {stage.aspectRatio} WebM directly in browser
                  </div>
                </div>
              </div>

              {isExportingVideo && (
                <div className="export-progress-track">
                  <div
                    className="export-progress-fill"
                    style={{ width: `${exportProgress}%` }}
                  />
                </div>
              )}

              <button
                type="button"
                className="primary-btn full-width"
                onClick={handleExportVideo}
                disabled={isExportingVideo}
              >
                <Download size={14} />
                <span>
                  {isExportingVideo
                    ? `Rendering ${exportProgress}%...`
                    : 'Export WebM Video'}
                </span>
              </button>

              {exportStatus && <div className="export-status">{exportStatus}</div>}
            </div>

            <div className="inset-group export-group">
              <div className="export-card-head">
                <div className="export-icon-badge indigo">
                  <Code2 size={15} />
                </div>
                <div>
                  <div className="export-title">SaaS Web Embed (HTML/CSS)</div>
                  <div className="export-sub">
                    Self-contained keyframes &amp; spring curve
                  </div>
                </div>
              </div>
              <div className="export-btn-pair">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleCopyHtmlCss}
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleDownloadHtml}
                >
                  <Download size={14} />
                  <span>.HTML</span>
                </button>
              </div>
            </div>

            <div className="inset-group export-group">
              <div className="export-card-head">
                <div className="export-icon-badge green">
                  <Sparkles size={15} />
                </div>
                <div>
                  <div className="export-title">Self-Animating SVG</div>
                  <div className="export-sub">
                    {logo.kind === 'svg'
                      ? 'Embedded CSS keyframes inside vector SVG'
                      : 'Upload an SVG logo to unlock animated SVG'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={logo.kind !== 'svg'}
                onClick={handleDownloadAnimatedSvg}
              >
                <Download size={14} />
                <span>Download Animated .SVG</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
