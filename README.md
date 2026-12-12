# Kinetix — SaaS Logo Motion Studio

A production-ready interactive motion studio for animating any **SVG** or **PNG** logo into SaaS-grade design animations, complete with Apple-inspired frosted glass UI, physical spring curves, a 5-beat **15s Brand Showcase** reel, and multi-format export.

---

## Features

- **SVG & PNG Auto-Optimizer**
  - **SVG Vector**: Sanitizes markup, normalizes `viewBox`, tags vector primitives (`data-motion-layer`) for sequential stroke-draw and staggered layer choreography, and extracts dominant brand colors.
  - **PNG Raster**: Detects alpha transparency, auto-trims empty transparent padding around the mark, and samples dominant brand colors for ambient stage glow.
- **10 Universal Motion Templates**
  1. `Keynote Spring` — Damped physical spring settle with 3D lift & specular sheen
  2. `15s Brand Showcase` — 5-beat SaaS brand film (Frost Glass Reveal → Full-Stage Brand Blueprint → Asymmetric Color System → 3-Column Bento Surface Adaptability → Hero Lockup) with 3D orbital camera & depth-of-field frost motes
  3. `Linear Beam` — Precision laser sweep mask reveal & optical focus pull
  4. `Stripe Glass` — Fluid blur-to-focus emergence with gentle levitation
  5. `Vercel Pulse` — Geometric snap with concentric radar ripples
  6. `Vector Ink Draw` — Sequential SVG path trace (or directional ink wipe for PNG)
  7. `Raycast 3D Tilt` — Gyroscopic 3D perspective swing & depth settle
  8. `Loom Cascade` — Playful overshoot bounce with SVG layer choreography
  9. `Bento Glide` — Velocity-matched directional slide & micro-skew
  10. `Infinite Float` — Seamless continuous breathing & shimmer loop
- **Direct Stage Manipulation & 60fps+ Engine**
  - Driven deterministically via `requestAnimationFrame` + direct DOM refs (zero React re-renders during playback; pauses automatically when tab is hidden).
  - Drag horizontally directly on the canvas to scrub 1:1; click to Play/Pause (`Space` = Play/Pause, `R` = Replay).
- **Exports**
  - **60fps WebM Video** rendered directly in-browser via HTML5 Canvas + `MediaRecorder`.
  - **SaaS Web Embed (HTML/CSS)** copy/download for landing pages.
  - **Self-Animating SVG** with embedded `@keyframes` for uploaded SVG logos.

---

## Included Files & Agent Skills

- `Kinetix-Standalone.html` — Double-click single-file production build (no server or install needed to preview).
- `dist/` — Production static web bundle ready for Vercel, Netlify, Cloudflare Pages, or Nginx.
- `src/` — Full React 19 + TypeScript + Vite source code.
- `.agents/skills/` — Bundled AI design & motion skills:
  - `apple-design` (`emilkowalski/skills`)
  - `impeccable` including `animate` (`pbakaus/impeccable`)
  - `frost-sequence-camera-orbit` (`heygen-com/hyperframes`)
- `SETUP_GUIDE.md` — Complete installation, build, deployment, and troubleshooting guide.

---

## Quick Start

```bash
npm install
npm run dev
```

For production builds and deployment instructions, see [SETUP_GUIDE.md](./SETUP_GUIDE.md).
