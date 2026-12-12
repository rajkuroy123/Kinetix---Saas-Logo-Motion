# Kinetix — Setup, Build & Deployment Guide

This guide covers how to run, build, share, and deploy **Kinetix — SaaS Logo Motion Studio** on any machine.

---

## Option 1: Instant Preview (Zero Setup)

Open **`Kinetix-Standalone.html`** directly in Google Chrome, Microsoft Edge, or another modern Chromium browser.
- All JavaScript, CSS, SVG samples, and physics engines are bundled into that single file.
- For the best experience (including WebM video export), use Chrome or Edge desktop.

---

## Option 2: Local Development & Customization

### Prerequisites
- **Node.js** `v20+` (tested on `v22.14.0`) and **npm** `v8+`
- *(Optional)* **Git** (required only if installing additional skills via `npx skills add https://github.com/...`)
- *(Optional)* **FFmpeg** (required only for external CLI video conversion/HyperFrames rendering)

### 1. Install Dependencies
```powershell
npm install
```

### 2. Start the Dev Server
```powershell
npm run dev
```
Open the local URL printed by Vite (by default `http://localhost:5173` or `http://localhost:5174`).

### 3. Build for Production
```powershell
npm run build
```
This runs TypeScript type-checking (`tsc -b`) and outputs the optimized static site into `dist/`.

To regenerate the single-file standalone bundle (`Kinetix-Standalone.html`):
```powershell
npm run build:standalone
```

To preview the production `dist/` build locally:
```powershell
npm run preview
```

---

## Option 3: Deploy to Production Hosting

Because Kinetix runs 100% client-side (no backend API keys or server database required), you can deploy `dist/` to any static host:

- **Vercel**: Connect the project folder with Framework Preset `Vite`, Build Command `npm run build`, Output Directory `dist`.
- **Netlify**: Drag and drop the `dist/` folder onto Netlify Drop, or configure Build Command `npm run build` and Publish Directory `dist`.
- **Cloudflare Pages**: Build Command `npm run build`, Output Directory `dist`.
- **Nginx / Static Server**: Serve the contents of `dist/` with `index.html` as the entry point.

---

## Included Agent Skills (`.agents/skills/`)

This repository includes three local agent skills for AI coding assistants (Antigravity, Cursor, Claude Code, Codex, etc.):

| Skill | Upstream Source | Location |
| --- | --- | --- |
| `apple-design` | `emilkowalski/skills` | `.agents/skills/apple-design/SKILL.md` |
| `impeccable` (includes `animate`) | `pbakaus/impeccable` | `.agents/skills/impeccable/SKILL.md` |
| `frost-sequence-camera-orbit` | `heygen-com/hyperframes` | `.agents/skills/frost-sequence-camera-orbit/SKILL.md` |

If you want to update or install additional skills from GitHub, ensure `git` is available on your `PATH`, then run:
```powershell
npx skills add <repo-url> --skill <skill-name>
```

---

## Keyboard Shortcuts & Tips

- **`Space`**: Play / Pause animation
- **`R`**: Replay from `0.00s`
- **Canvas Drag**: Click and drag horizontally on the preview canvas to scrub frames 1:1
- **Optimized Logo Uploads**: Upload `.svg` for vector layer stagger + stroke drawing, or transparent `.png` (auto-trimmed and color-sampled)
- **WebM Video Export**: Uses `HTMLCanvasElement.captureStream(60)` + `MediaRecorder`; works best in Chrome/Edge desktop
