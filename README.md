# EditMate

A privacy-first, browser-native AI photo editor powered by **WebGL2 shaders** and **on-device AI models** (`@huggingface/transformers` + `onnxruntime-web`). Every photo edit, segmentation, depth map, and style transfer runs locally on your device — photos are never uploaded to any server.

---

## Features

### Core & Pro Color Grading
- **WebGL2 GPU Engine:** 60fps real-time fragment shader pipeline (`webglRenderer.js`) with automatic CPU fallback (`pipeline.js`) and off-main-thread Web Worker histogram/statistics (`analysisWorker.js`).
- **Basic Adjustments:** Brightness, contrast, highlights, shadows, fade, warmth, tint, saturation, vibrance, vignette, grain, plus **Auto Tone** and **Auto White Balance**.
- **Pro Color Tab (`Adjust → Pro`):**
  - **Tone Curves:** Interactive monotone-cubic spline editor for RGB (Luma), Red, Green, and Blue channels.
  - **8-Channel HSL Mixer:** Independent Hue, Saturation, and Luminance sliders for Red, Orange, Yellow, Green, Aqua, Blue, Purple, and Magenta.
  - **3-Way Color Wheels:** Shadows, Midtones, and Highlights RGB + Luma balance.

### AI & Smart Tools (100% Local & Free)
- **Style-DNA Eyedropper (`Inspire`):** Drop any reference photo or movie still to extract its luminance contrast curve (CDF), RGB color transfer, and film grain — blend onto your photo with a single **Strength** dial and **Protect skin tones** toggle, or apply the fitted slider recipe.
- **3D Relight & DSLR Depth Bokeh (`D`):** Uses **Depth Anything V2 Small** (`onnx-community/depth-anything-v2-small`) to estimate a 3D depth map in-browser, enabling:
  - **Virtual Light Rig:** Add and drag up to 3 virtual lights (Warm Sun, Neon Cyan, Magenta Rim) in 3D space `(X, Y, Z)` with real-time surface-normal relighting.
  - **DSLR Depth Bokeh:** Adjustable focal plane and aperture blur.
- **Background Removal & Replacement (`B`):** Subject cutout via **BiRefNet Lite** (with **ISNet** fallback), replaceable with transparency, solid color, custom photo, or blur.
- **Pro Tools (`M`):**
  - **Magic Eraser:** Paint over unwanted objects to remove them locally with **MI-GAN ONNX** (with local neighbor-blend fallback).
  - **Smart Select:** Click any object to segment it with **SlimSAM-77** (`Xenova/slimsam-77-uniform`, with local region fallback).
  - **Passport & ID Photo Maker:** Auto-cutout + background color + preset sizes (US/India 2×2 in, EU/UK 35×45 mm, Square ID 35×35 mm) exported as a printable **4×6 inch 300 DPI** JPEG sheet.
  - **Perf & Named History:** Live **WebGL2 vs Force CPU** frame-time benchmark readout and clickable named history timeline.

### Geometry, Layers, Presets & Workflow
- **Crop & Rotate (`R`):** Free-form or locked aspect ratios (including custom W:H), straighten dial, 90° turns, horizontal flip.
- **Layers (`L`):** Text (5 fonts, outline, shadow), shapes, and photo/logo overlays with drag, resize, rotate, opacity, blend modes, lock/hide, and stack reordering.
- **Presets (`P`):** 8 built-in looks plus custom presets (including **Style-DNA**) saved per browser to MongoDB.
- **Export (`⌘E`):** Full-resolution JPEG, PNG, WebP, AVIF, or PDF with quality and max-edge size controls.
- **Workflow & Offline:** Before/after split compare (`C`), rule-of-thirds grid (`G`), hold `\` for original, 100-step undo/redo, **IndexedDB autosave/restore**, PWA offline support (`sw.js`), and responsive desktop/mobile layouts.

> **Memory & Device Handling:** Heavy AI models are lazy-loaded only when opened, downscaled safely before inference, and managed via a single-model memory slot (`ortDevice.js`) with automatic WebGPU → WASM fallback so large photos never crash the browser.

---

## Getting Started

### 1. Prerequisites
- **Node.js 20.19 or newer** (`node -v` to check).
- A modern browser: Chrome, Edge, Firefox, or Safari.
- *Optional:* A MongoDB database, only needed to **save your own presets**. Everything else works without it.

### 2. Install
```bash
cd editmate
npm install
```
This installs all three workspaces (`shared`, `server`, `client`) in one go.

### 3. Configure (optional)
```bash
cp server/.env.example server/.env
```
Open `server/.env` and set `MONGODB_URI` if you have one (leave empty to run without preset storage).

### 4. Run
```bash
npm run dev
```
- **Web app:** http://localhost:5173
- **API:** http://localhost:4000

### 5. Try saving presets without MongoDB (optional)
```bash
npm run dev:memory -w server   # Terminal 1: API with temporary in-memory MongoDB
npm run dev -w client          # Terminal 2: Web app
```

---

## Setting up MongoDB
1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas).
2. **Database Access:** Add a database user with a password.
3. **Network Access:** Allow your IP (or `0.0.0.0/0` for testing).
4. **Connect → Drivers:** Copy the connection string, add `/editmate`, and paste into `server/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/editmate
   ```
5. Restart `npm run dev`. The terminal prints `MongoDB connected` and the **API** dot in the left rail turns green.

For local MongoDB: `MONGODB_URI=mongodb://localhost:27017/editmate`.

---

## Configuration Reference

### `server/.env`
| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `4000` | API port. |
| `MONGODB_URI` | *empty* | Without it the API runs and preset routes return `503`. |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allowed origins. |

### `client/.env` (optional)
| Variable | Default | Notes |
| --- | --- | --- |
| `VITE_API_URL` | *empty* | Leave empty in dev (Vite proxies `/api` to `localhost:4000`). Set to your API origin in production (without `/api`). |

---

## Commands

Run from the `editmate/` root folder:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts API + web app with hot reload |
| `npm run dev:memory -w server` | Starts API on temporary in-memory MongoDB |
| `npm run dev -w client` | Starts web app only |
| `npm test` | Runs `shared`, `server`, and `client` test suites |
| `npm run build` | Builds production web app into `client/dist` |
| `npm run preview -w client` | Serves production build locally |
| `npm start -w server` | Runs API in production mode |

---

## Open on Your Phone
Phone and computer must be on the same Wi-Fi:
```bash
npm run dev -w server
npm run dev -w client -- --host
```
Open the **Network** URL printed by Vite (e.g. `http://192.168.1.20:5173`).

> Note: Some browser APIs (Service Worker, WebGPU) require HTTPS or `localhost`. For full PWA/AI testing on mobile, use a deployed HTTPS build.

---

## Deploying
1. **API (Render / Railway / Fly.io):**
   - Root: `editmate`, Build: `npm install`, Start: `npm start -w server`
   - Env: `MONGODB_URI`, `CORS_ORIGIN=https://your-app-domain`
2. **Web App (Vercel / Netlify / Cloudflare Pages):**
   - Build: `npm install && npm run build`, Output: `client/dist`
   - Env: `VITE_API_URL=https://your-api-domain` (set before building)

---

## Project Structure

```text
editmate/
├─ shared/            Shared adjustment & color-grading defaults/math (curves, HSL, wheels)
├─ server/            Express 5 + Mongoose + Zod presets API
│  ├─ src/            routes → middleware → controllers → services → models
│  ├─ scripts/        dev-memory.js (in-memory MongoDB)
│  └─ test/
├─ client/            React 19 + Vite 7 + Tailwind 4 + Zustand
│  ├─ public/         PWA manifest & Service Worker (sw.js)
│  ├─ src/engine/     WebGL2 renderer, CPU pipeline, Web Worker, Style-DNA, Depth, SlimSAM,
│  │                  MI-GAN inpaint, BiRefNet/ISNet segmentation, ortDevice, PDF/export
│  ├─ src/state/      docStore (named history), EditorProvider, depth/mask/asset hooks
│  ├─ src/features/   adjust (curves/HSL/wheels), relight (3D light rig + bokeh), tools
│  │                  (erase/SAM/passport/perf), inspire (Style-DNA), crop, background, layers
│  └─ test/
├─ ARCHITECTURE.md    Deep dive into architecture and design decisions
└─ GOOGLE_SIGN_IN.md  Proposal for optional account sync
```

---

## API

All `/api/presets` routes require an `X-Client-Id` header (generated automatically per browser).

| Method | Path | Body |
| --- | --- | --- |
| `GET` | `/api/health` | — |
| `GET` | `/api/presets` | — |
| `POST` | `/api/presets` | `{ name, adjustments, swatch?, source?, tags?, isPublic?, styleDna? }` |
| `PATCH` | `/api/presets/:id` | Any of `name`, `adjustments`, `swatch` |
| `DELETE` | `/api/presets/:id` | — |

---

## Keyboard Shortcuts

Press `?` in the app for the full list (use `Ctrl` instead of `⌘` on Windows/Linux).

| Keys | Action |
| --- | --- |
| `⌘O` / `⌘E` | Open photo / Export |
| `⌘Z` / `⇧⌘Z` | Undo / Redo |
| `A` `R` `B` `L` | Adjust · Crop · Background · Layers |
| `T` | Add text layer |
| `P` | Open all presets |
| Hold `\` · `C` · `G` | Show original · Compare · Grid |
| `↑` `↓` / `←` `→` | Pick adjustment / Nudge (`⇧` ×5) |
| `⌫` · `⌘D` | Delete · Duplicate selected layer |
| `Esc` | Cancel crop / Deselect layer |

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `querySrv EBADRESP` on MongoDB connect | Your Wi-Fi/ISP DNS failed the SRV lookup. Switch system DNS to `8.8.8.8` / `1.1.1.1` or use the standard `mongodb://` connection string from Atlas. |
| Presets say **"Set MONGODB_URI to save"** | Add `MONGODB_URI` to `server/.env` and restart, or run `npm run dev:memory -w server`. |
| First AI tool run is slow | The quantized ONNX model downloads once and is cached in the browser. |
| `npm install` fails with `edgesOut` | Known npm 10 + Vite 8 issue; keep Vite pinned to v7. |
| Tests fail on Node version | Use Node 20.19+ (`node -v`). |

---

## Licence Note
The optional ISNet fallback uses [`@imgly/background-removal`](https://github.com/imgly/background-removal-js) (**AGPL-3.0**). BiRefNet, Depth Anything V2, and SlimSAM run via `@huggingface/transformers` under permissive open-weights licences; verify individual model cards before commercial redistribution.
