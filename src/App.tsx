import React, { useCallback, useEffect, useState } from 'react';
import { Moon, RotateCcw, Sun, Upload, Wand2 } from 'lucide-react';
import {
  AspectRatioId,
  LogoAsset,
  MotionSettings,
  MotionTemplateId,
  StageSettings,
} from './types/motion';
import { SAMPLE_LOGOS, SampleLogoPreset } from './data/sampleLogos';
import {
  createSampleLogoAsset,
  LogoValidationError,
  processUploadedLogo,
} from './utils/logoOptimizer';
import { getTemplateMeta } from './engine/templates';
import { TemplateSidebar } from './components/TemplateSidebar';
import { MotionStage } from './components/MotionStage';
import { InspectorPanel } from './components/InspectorPanel';

const ASPECT_RATIOS: AspectRatioId[] = ['16:9', '1:1', '9:16', '21:9'];

const initialSample = SAMPLE_LOGOS[0];
const initialLogoAsset = createSampleLogoAsset(
  initialSample.id,
  initialSample.name,
  initialSample.svg
);

export const App: React.FC = () => {
  const [studioTheme, setStudioTheme] = useState<'dark' | 'light'>('dark');
  const [logo, setLogo] = useState<LogoAsset>(initialLogoAsset);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [replayTrigger, setReplayTrigger] = useState(0);

  const [motion, setMotion] = useState<MotionSettings>({
    templateId: 'apple-spring',
    duration: 2.2,
    loopPause: 0.9,
    speed: 1,
    intensity: 1,
    stiffness: 220,
    damping: 21,
    staggerSvgLayers: true,
    loop: true,
    logoScale: 1,
  });

  const [stage, setStage] = useState<StageSettings>({
    aspectRatio: '16:9',
    backgroundPreset: 'obsidian',
    customBgColor: '#0D0E12',
    showGrid: true,
    glowEnabled: true,
    glowColor: initialLogoAsset.dominantColors[0] || '#0A84FF',
    glowIntensity: 0.9,
    reflectionEnabled: true,
    specularSweep: true,
    lockupEnabled: true,
    brandTitle: initialSample.brandTitle,
    brandSubtitle: initialSample.brandSubtitle,
    lockupLayout: 'horizontal',
    textColor: 'auto',
  });

  const handleSelectTemplate = useCallback((id: MotionTemplateId) => {
    const meta = getTemplateMeta(id);
    setMotion((prev) => ({
      ...prev,
      templateId: id,
      duration: meta.recommendedDuration,
      stiffness: meta.recommendedStiffness,
      damping: meta.recommendedDamping,
    }));
    setReplayTrigger((n) => n + 1);
    setIsPlaying(true);
  }, []);

  const handleUploadFiles = useCallback(async (files: FileList) => {
    const file = files[0];
    if (!file) return;
    setUploadError(null);

    try {
      const processed = await processUploadedLogo(file);
      setLogo(processed);
      setStage((prev) => ({
        ...prev,
        glowColor: processed.dominantColors[0] || '#0A84FF',
        brandTitle:
          processed.name.charAt(0).toUpperCase() + processed.name.slice(1),
        brandSubtitle: 'Animated Brand Mark',
      }));
      setReplayTrigger((n) => n + 1);
      setIsPlaying(true);
    } catch (err) {
      if (err instanceof LogoValidationError) {
        setUploadError(err.message);
      } else {
        setUploadError('Could not process that logo file. Please try an SVG or PNG.');
      }
    }
  }, []);

  const handleSelectSample = useCallback((preset: SampleLogoPreset) => {
    setUploadError(null);
    const asset = createSampleLogoAsset(preset.id, preset.name, preset.svg);
    setLogo(asset);
    setStage((prev) => ({
      ...prev,
      glowColor: asset.dominantColors[0] || '#0A84FF',
      brandTitle: preset.brandTitle,
      brandSubtitle: preset.brandSubtitle,
    }));
    setReplayTrigger((n) => n + 1);
    setIsPlaying(true);
  }, []);

  const handleResetTemplateDefaults = useCallback(() => {
    const meta = getTemplateMeta(motion.templateId);
    setMotion((prev) => ({
      ...prev,
      duration: meta.recommendedDuration,
      stiffness: meta.recommendedStiffness,
      damping: meta.recommendedDamping,
      intensity: 1,
      logoScale: 1,
      speed: 1,
    }));
    setReplayTrigger((n) => n + 1);
    setIsPlaying(true);
  }, [motion.templateId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setReplayTrigger((n) => n + 1);
        setIsPlaying(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const aspectIdx = Math.max(0, ASPECT_RATIOS.indexOf(stage.aspectRatio));

  return (
    <div className={`studio-shell theme-${studioTheme}`}>
      {/* Full-bleed Studio Workspace with Floating Translucent Chrome */}
      <header className="floating-topbar">
        <div className="topbar-cluster left">
          <div className="app-brand">
            <div className="app-brand-icon">
              <Wand2 size={14} />
            </div>
            <div className="app-brand-copy">
              <span className="app-brand-name">Kinetix</span>
              <span className="app-brand-tag">Logo Motion</span>
            </div>
          </div>
        </div>

        {/* Center Unified Aspect Ratio Segmented Pill */}
        <div className="topbar-cluster center">
          <div className="sliding-segment aspect-segment" role="group" aria-label="Canvas aspect ratio">
            <div
              className="sliding-thumb"
              style={{
                width: '25%',
                transform: `translate3d(${aspectIdx * 100}%, 0, 0)`,
              }}
            />
            {ASPECT_RATIOS.map((ar) => (
              <button
                key={ar}
                type="button"
                className={`sliding-seg-btn ${stage.aspectRatio === ar ? 'active' : ''}`}
                onClick={() => setStage((prev) => ({ ...prev, aspectRatio: ar }))}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>

        <div className="topbar-cluster right">
          <button
            type="button"
            className="icon-pill-btn"
            onClick={() => {
              setReplayTrigger((n) => n + 1);
              setIsPlaying(true);
            }}
            title="Replay Animation (R)"
            aria-label="Replay animation"
          >
            <RotateCcw size={14} />
          </button>

          <button
            type="button"
            className="icon-pill-btn"
            onClick={() => setStudioTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title="Toggle Appearance"
            aria-label="Toggle studio theme"
          >
            {studioTheme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <label className="topbar-upload-btn" title="Upload SVG or PNG logo">
            <Upload size={13} />
            <span>Upload SVG / PNG</span>
            <input
              type="file"
              accept=".svg,.png,image/svg+xml,image/png"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleUploadFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>
      </header>

      <main className="studio-workspace">
        <TemplateSidebar
          activeLogo={logo}
          activeTemplate={motion.templateId}
          uploadError={uploadError}
          onSelectTemplate={handleSelectTemplate}
          onUploadFiles={handleUploadFiles}
          onSelectSample={handleSelectSample}
          onDismissError={() => setUploadError(null)}
        />

        <MotionStage
          logo={logo}
          motion={motion}
          stage={stage}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSetPlaying={setIsPlaying}
          onFilesDropped={handleUploadFiles}
          onChangeSpeed={(speed) => setMotion((prev) => ({ ...prev, speed }))}
          onToggleLoop={() => setMotion((prev) => ({ ...prev, loop: !prev.loop }))}
          replayTrigger={replayTrigger}
        />

        <InspectorPanel
          logo={logo}
          motion={motion}
          stage={stage}
          onChangeMotion={(patch) => setMotion((prev) => ({ ...prev, ...patch }))}
          onChangeStage={(patch) => setStage((prev) => ({ ...prev, ...patch }))}
          onResetTemplateDefaults={handleResetTemplateDefaults}
        />
      </main>
    </div>
  );
};

export default App;
