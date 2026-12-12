import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { LogoAsset, MotionTemplateId } from '../types/motion';
import { MOTION_TEMPLATES } from '../engine/templates';
import { SAMPLE_LOGOS, SampleLogoPreset } from '../data/sampleLogos';

interface TemplateSidebarProps {
  activeLogo: LogoAsset;
  activeTemplate: MotionTemplateId;
  uploadError: string | null;
  onSelectTemplate: (id: MotionTemplateId) => void;
  onUploadFiles: (files: FileList) => void;
  onSelectSample: (preset: SampleLogoPreset) => void;
  onDismissError: () => void;
}

const CATEGORIES = ['All', 'Presentation', 'Entrance', 'SaaS Hero', 'Vector & Ink', 'Continuous'] as const;

export const TemplateSidebar: React.FC<TemplateSidebarProps> = ({
  activeLogo,
  activeTemplate,
  uploadError,
  onSelectTemplate,
  onUploadFiles,
  onSelectSample,
  onDismissError,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [isDragging, setIsDragging] = useState(false);

  const filteredTemplates =
    category === 'All'
      ? MOTION_TEMPLATES
      : MOTION_TEMPLATES.filter((t) => t.category === category);

  return (
    <aside className="floating-panel left-dock" aria-label="Logo and Motion Templates">
      {/* Grouped Logo Source Material Card */}
      <div className="dock-header-section">
        <div
          className={`logo-source-card ${isDragging ? 'is-dragging' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files.length > 0) {
              onUploadFiles(e.dataTransfer.files);
            }
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,.png,image/svg+xml,image/png"
            className="sr-only"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <div key={activeLogo.id} className="logo-thumb-well thumb-pop">
            <img src={activeLogo.url} alt={activeLogo.name} />
          </div>

          <div className="logo-source-meta">
            <div className="logo-source-title">{activeLogo.name}</div>
            <div className="logo-source-sub">
              <CheckCircle2 size={11} className="ok-icon" />
              <span>
                {activeLogo.kind === 'svg'
                  ? `SVG · ${activeLogo.svgLayerCount} layers`
                  : `PNG · ${activeLogo.hasTransparency ? 'Alpha trimmed' : `${activeLogo.width}×${activeLogo.height}`}`}
              </span>
            </div>
          </div>

          <div className="replace-pill" aria-hidden="true">
            <Upload size={12} />
            <span>Drop</span>
          </div>
        </div>

        {uploadError && (
          <div className="upload-error-banner" role="alert">
            <AlertCircle size={14} />
            <span>{uploadError}</span>
            <button type="button" onClick={onDismissError} aria-label="Dismiss">
              ×
            </button>
          </div>
        )}

        <div className="sample-row" role="group" aria-label="Sample logos">
          {SAMPLE_LOGOS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className={`sample-chip ${activeLogo.id === sample.id ? 'active' : ''}`}
              onClick={() => onSelectSample(sample)}
            >
              {sample.brandTitle.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Motion Templates Section */}
      <div className="dock-templates-section">
        <div className="dock-section-head">
          <span className="section-label">Motion Presets</span>
          <span className="section-meta">{filteredTemplates.length}</span>
        </div>

        <div className="category-pills" role="group" aria-label="Template categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`cat-pill ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div key={category} className="template-list">
          {filteredTemplates.map((tpl, idx) => {
            const isSelected = tpl.id === activeTemplate;
            return (
              <button
                key={tpl.id}
                type="button"
                className={`template-row stagger-item ${isSelected ? 'selected' : ''}`}
                style={{ '--stagger-i': Math.min(idx, 7) } as React.CSSProperties}
                onClick={() => onSelectTemplate(tpl.id)}
              >
                <div
                  className="template-orb"
                  style={{
                    background: `radial-gradient(circle at 30% 28%, ${tpl.accent}, ${tpl.accent}55)`,
                    boxShadow: isSelected ? `0 4px 14px ${tpl.accent}55` : 'none',
                  }}
                >
                  <Sparkles size={12} color="#fff" />
                </div>
                <div className="template-copy">
                  <div className="template-name-line">
                    <span className="template-name">{tpl.name}</span>
                    {isSelected && <span className="active-dot" style={{ background: tpl.accent }} />}
                  </div>
                  <div className="template-sub">{tpl.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
