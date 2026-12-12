# EditMate — Viva & Product Pitch Guide

## 1. 30-Second Elevator Pitch
**EditMate** is a **100% privacy-first, browser-native AI photo editor**. Unlike cloud editors that upload your photos, charge AI credits, or lock basic tools behind paywalls, EditMate runs **WebGL2 GPU shaders** and **quantized on-device AI models** (Depth Anything V2, BiRefNet, SlimSAM, MI-GAN) directly inside the user's browser — meaning **zero server GPU cost, zero photo uploads, and instant 60fps editing** even offline.

---

## 2. How EditMate Stands Out vs. Current Market Apps

| Capability | Typical Market Apps (Canva, Fotor, Pixlr, Remove.bg) | EditMate |
| :--- | :--- | :--- |
| **Photo Privacy** | Uploads photos to remote cloud servers for AI tools | **100% local in-browser** — photos never leave the device |
| **AI Cost / Paywalls** | Per-credit fees, watermarks, or monthly paywalls for cutout/erase | **Free & unlimited** — runs on user's WebGPU / WASM |
| **2D-to-3D Relighting** | Flat brightness/shadow sliders only | **Virtual Light Rig** using Depth Anything V2 + 3D surface normals |
| **Look Transfer** | Static filter packs that break on different lighting | **Style-DNA Eyedropper** — adapts CDF curve, color transfer & grain to *your* photo with **Skin-Tone Protection** |
| **Pro Color Grading** | Often locked behind Pro tiers (Lightroom/Pixlr) | **Tone Curves (RGB/R/G/B), 8-channel HSL Mixer, 3-Way Color Wheels** included |
| **Passport Print Sheets** | Separate paid sites charging \$5–\$15 per sheet | **Built-in 300 DPI 4×6 Passport/ID Sheet Maker** with auto-cutout |
| **Offline & Autosave** | Fails without internet | **IndexedDB autosave + PWA Service Worker** |
| **Forced Login** | Sign-up wall before exporting or saving | **Zero-login** anonymous `X-Client-Id` preset storage |
| **Engine Transparency** | Black-box performance | **Built-in WebGL2 vs Force CPU Benchmark** panel |

---

## 3. Why Our Product Is Better (Technical + UX Edge)

1. **Near-Zero Marginal Cost (Unit Economics Advantage):**
   Cloud AI editors pay GPU bills every time a user clicks *Remove Background* or *Magic Erase*. EditMate offloads AI inference to the user's own browser (WebGPU/WASM) with smart single-model memory management (`ortDevice.js`) and deterministic fallbacks — so serving 100,000 users costs almost nothing.
2. **60fps Non-Destructive WebGL2 Pipeline:**
   Instead of laggy CPU pixel loops, `webglRenderer.js` processes curves, HSL, color wheels, Style-DNA, 3D relighting, and depth bokeh in a single GPU shader pass, while `analysisWorker.js` keeps histograms and stats off the main thread.
3. **Smart, Photo-Aware Look Transfer (Style-DNA):**
   Normal filters blindly paste fixed values onto every photo. EditMate's `styleDna.js` and `useInspiration.js` measure *both* the reference image and your photo, computing a custom contrast curve, color transfer, and grain profile — plus protecting skin tones so portraits stay natural.
4. **Full-Stack Monorepo Discipline:**
   `shared/` guarantees identical math and validation rules between the React client (`client/`) and the Express + Zod + MongoDB backend (`server/`).

---

## 4. How We Can Sell & Monetize EditMate

### A. Distribution & Growth Channels (Zero-Budget Friendly)
- **SEO Micro-Tool Funnels:** Launch dedicated landing pages for high-search-volume tools built into EditMate:
  - *"Free Private Passport Photo Maker (No Upload)"*
  - *"Free AI Background Remover — 100% Offline"*
  - *"Steal Color Grading from Any Movie Still (Style-DNA)"*
- **Privacy & Creator Positioning:** Pitch on Product Hunt, Reddit (`r/photography`, `r/privacy`, `r/webdev`), and X/Twitter as the **"Local-First Lightroom + AI Studio in Your Browser"**.

### B. Revenue Models
1. **B2C Freemium / Pro Subscription (\$4–\$7/month or \$39 Lifetime):**
   - **Free Forever:** All local editing, WebGL2 grading, single-photo AI tools, and local presets.
   - **Pro Tier:** Cross-device cloud sync (Google Sign-In + MongoDB), **Community Looks Marketplace** (shareable preset links), batch ZIP export, and `.cube` LUT import/export.
2. **B2B White-Label / Embeddable SDK (\$99–\$499/month per business):**
   - E-commerce platforms, print-on-demand shops, real-estate portals, and ID-photo kiosks need an in-browser editor without paying cloud GPU costs. EditMate can be licensed as a drop-in React/WebGL2 component.
3. **Creator Preset & Style-DNA Packs:**
   - Curated film/cinema Style-DNA packs sold with a revenue split for photographers and colorists.

---

## 5. Quick Viva Q&A Cheat Sheet

- **Q: Why use WebGL2 instead of standard Canvas 2D?**
  **A:** Canvas 2D runs pixel loops sequentially on the CPU (~20–300ms+ for complex effects). WebGL2 runs GLSL shaders in parallel on the GPU (~1–5ms), enabling 60fps real-time dragging for 3D relighting, depth bokeh, tone curves, and HSL. We also keep a live **Force CPU** toggle in `Pro Tools → Perf` to prove the speedup.
- **Q: How do you prevent browser crashes with multiple AI models?**
  **A:** `ortDevice.js` enforces a single active heavy model in memory (`claimModelSlot`), downscales inputs before inference (`640px` for SlimSAM, `384px` for Depth Anything), checks WebGPU `maxStorageBuffersPerShaderStage`, and automatically falls back to WASM or non-ML algorithms if hardware limits are hit.
- **Q: How does the backend know which presets belong to which user without login?**
  **A:** Each browser generates a random 32-character `editmate.clientId` stored in `localStorage` and sent via `X-Client-Id`. The Express middleware (`requireClientId`) validates it and `presets.service.js` scopes all MongoDB queries by `clientId`.
- **Q: What happens if MongoDB or the internet goes down?**
  **A:** Photo editing, AI tools (once cached), export, and IndexedDB autosave continue working 100% offline via the PWA Service Worker (`sw.js`). Only saving/loading remote presets requires the API.

---

## 6. Complete Technical Viva Q&A (React, JS, Node.js, Express, MongoDB)

### A. React & React Tools (Most Likely Viva Questions)

1. **Q: Why React 19 + Vite instead of Next.js or Create React App?**
   **A:** EditMate is a 100% client-side SPA where photos never go to a server, so SSR (Next.js) adds unnecessary complexity. Vite provides instant HMR, native ES modules, Web Worker bundling (`new Worker(new URL(...))`), and fast Rollup production builds.

2. **Q: Why use Zustand (`docStore.js`) alongside React Context (`EditorProvider.jsx`)?**
   **A:** Context re-renders every consumer when any value changes. We keep fast-changing document state and 100-step undo/redo (`preview`, `commit`, `apply`, `undo`, `redo`, `jumpTo`) in **Zustand** (`docStore.js`), while `EditorProvider` coordinates derived canvases (`base`, `output`), `FrameContext` (split out so histogram updates don't re-render unrelated controls), and callbacks.

3. **Q: Explain how `preview()` vs `commit()` works for undo/redo when dragging a slider.**
   **A:** During a slider drag (`onChange`), `preview(patch)` updates `doc` for instant 60fps feedback **without** pushing to `past`. Only on pointer/key release (`onPointerUp`/`onKeyUp`), `commit(label)` compares `doc` with `committed` and pushes **one single undo step** onto `past` (max 100 steps) and clears `future`.

4. **Q: Which React Hooks are used in EditMate and why?**
   - `useState`: Local UI state (active tab, brush size, modal open/close, zoom level).
   - `useEffect`: Side effects — WebGL2 rendering, Web Worker lifecycle/cleanup, IndexedDB autosave debouncing, `URL.revokeObjectURL` memory cleanup.
   - `useLayoutEffect`: Measuring `Viewport` container dimensions via `ResizeObserver` before paint so the canvas fits without flicker.
   - `useRef`: Direct DOM/Canvas access (`beforeRef`, `afterRef`, `fileInput`), storing mutable instances (`glRef`, `workerRef`, `imageRef`) without triggering re-renders.
   - `useMemo`: Caching expensive derived canvases (`base`, `thumbnail`, `maskBase`, `depthBase`) so they only recompute when `image` or `geometry` changes.
   - `useCallback`: Memoizing event handlers (`openFile`, `exportImage`, `onPreview`) so child slider components don't re-render unnecessarily.
   - `useContext`: Accessing `EditorContext`, `FrameContext`, `PresetsContext`, `InspirationContext`, and `ToastContext`.

5. **Q: What React ecosystem libraries/tools are used in EditMate?**
   - **`zustand`**: Lightweight state & undo/redo store (`docStore.js`).
   - **`react-zoom-pan-pinch`**: Smooth pan, zoom, and mobile pinch-to-zoom on the photo canvas (`Viewport.jsx`).
   - **`react-hotkeys-hook`**: Global keyboard shortcuts (`⌘Z`, `⌘O`, `⌘E`, `C`, `G`, `\`, arrow keys) (`App.jsx`).
   - **`cropperjs`**: Interactive crop box, aspect ratio locking, and straighten rotation (`CropStage.jsx`).
   - **`fabric`**: Interactive canvas layer manipulation (text, shapes, image overlays, resize/rotate).
   - **`lucide-react`**: Crisp tree-shakeable SVG icon library.
   - **`tailwindcss` (v4)**: Utility-first styling with custom dark-theme tokens.

6. **Q: What does `<StrictMode>` in `main.jsx` do?**
   **A:** In development, it intentionally double-invokes renders and effects to catch missing cleanups (like unclosed `ImageBitmap`, uncancelled `ResizeObserver`, or leaked WebGL/Worker instances).

---

### B. JavaScript & Browser APIs

7. **Q: What are TypedArrays (`Uint8ClampedArray`, `Uint32Array`, `Float32Array`) and why use them?**
   **A:** Image pixel data (`ImageData.data`) is a flat `Uint8ClampedArray` (values automatically clamped `0–255`), which is contiguous in memory and much faster than normal JS arrays for pixel math, LUTs, histograms (`Uint32Array`), and WebGL uniforms (`Float32Array`).

8. **Q: How do you prevent memory leaks when opening multiple photos?**
   **A:** We call `bitmap.close()` (`ImageBitmap.close()`) and `URL.revokeObjectURL(url)` in `releaseImage()` whenever a new photo is opened or the component unmounts, and cache masks/depth maps in a `WeakMap` keyed by `image.bitmap` so garbage collection frees them automatically.

9. **Q: How does `analysisWorker.js` (Web Worker) improve performance?**
   **A:** JavaScript is single-threaded. Computing a 256-bin RGB+Luma histogram and 60,000-pixel image statistics on the main thread would block UI/slider dragging. Moving it to a Web Worker runs it on a separate OS thread, and `jobIdRef` drops stale results if the user drags faster than the worker finishes.

10. **Q: `localStorage` vs `IndexedDB` — where do we use each?**
    - **`localStorage`**: Small synchronous strings — `editmate.clientId` (32-char anonymous ID) and export settings.
    - **`IndexedDB`** (`autosave.js`): Large binary data (`File` / `Blob` + full `doc` state) stored asynchronously without blocking the UI.

11. **Q: What is the difference between `Canvas 2D` and `WebGL2`?**
    **A:** Canvas 2D processes pixels sequentially on the CPU. WebGL2 uploads the photo once as a GPU texture and runs a GLSL fragment shader across all pixels in parallel (~1–5ms), making real-time Tone Curves, HSL, Style-DNA, 3D Relight, and Depth Bokeh smooth at 60fps.

12. **Q: How does the PWA Service Worker (`sw.js`) enable offline usage?**
    **A:** In production (`import.meta.env.PROD`), `sw.js` caches static same-origin assets (`GET` requests excluding `/api/`) using a cache-first + network-fill strategy so the app loads even without internet.

---

### C. Node.js & Monorepo Architecture

13. **Q: What is an npm workspaces monorepo (`shared`, `client`, `server`)?**
    **A:** One root `package.json` manages three linked packages. `@editmate/shared` exports `ADJUSTMENTS`, `buildCurveLut`, and defaults so `client` and `server` share the exact same validation limits and never drift out of sync.

14. **Q: How does `server.js` handle graceful shutdown?**
    **A:** It listens for `SIGINT` (Ctrl+C) and `SIGTERM` (cloud host stop), closes the HTTP server (`server.close()`), disconnects Mongoose (`await disconnectDatabase()`), and exits cleanly (`process.exit(0)`).

15. **Q: Why did `querySrv EBADRESP` happen with MongoDB Atlas and how is it fixed?**
    **A:** `mongodb+srv://` relies on Node's `dns.resolveSrv()` for `_mongodb._tcp.<cluster>`. Some router/ISP DNS servers return malformed SRV responses (`EBADRESP`). Switching system DNS to `8.8.8.8` / `1.1.1.1` or using the standard `mongodb://` multi-host URI fixes it.

---

### D. Express.js & API Security

16. **Q: Explain the middleware execution order in `app.js` and `presets.routes.js`.**
    **A:** `app.disable('x-powered-by')` → `helmet()` (security headers) → `cors()` (restricts origins & allows `Content-Type`, `X-Client-Id`) → `express.json({ limit: '32kb' })` (prevents oversized payload DoS) → `/api/health` → `/api/presets` (`requireClientId` → `requireDatabase` → `validateBody(ZodSchema)` on POST/PATCH → controller → service) → `notFoundHandler` (404) → `errorHandler` (4-argument global error handler).

17. **Q: Why use Zod (`preset.schema.js`) if Mongoose already has a schema?**
    **A:** **Fail-fast boundary validation.** Zod (`z.strictObject`) rejects unknown fields, trims strings, checks hex colors (`/^#[0-9a-f]{6}$/i`), and enforces `ADJUSTMENTS` min/max ranges *before* touching the database, returning clean field-level `400` errors via `errorHandler.js`.

18. **Q: How does `errorHandler.js` map errors to HTTP status codes?**
    - `ZodError` → **400 Bad Request** (with field paths)
    - `entity.parse.failed` (malformed JSON) → **400 Bad Request**
    - MongoDB `err.code === 11000` (duplicate preset name) → **409 Conflict**
    - `HttpError` → custom status (`400`, `404`, `503` when DB disconnected)
    - Unexpected errors → **500 Internal Server Error**

---

### E. MongoDB & Mongoose

19. **Q: How do you enforce unique preset names per user case-insensitively?**
    **A:** In `Preset.js`, we define a compound unique index `{ clientId: 1, name: 1 }` with `{ unique: true, collation: { locale: 'en', strength: 2 } }`. `strength: 2` makes `"Warm"` and `"warm"` collide for the same `clientId`, while allowing different clients to use the same name.

20. **Q: What does the `toJSON` transform in `Preset.js` do?**
    **A:** When Express serializes a Mongoose document with `res.json()`, `toJSON` converts `_id` to `id` (string), removes `_id`, `__v` (`versionKey: false`), and strips `clientId` so internal/private fields aren't leaked in API responses.

21. **Q: How do you prevent NoSQL/ID crashes and enforce ownership in `presets.service.js`?**
    **A:** `assertValidId(id)` checks `mongoose.isValidObjectId(id)` (returning `404` instead of a CastError), and every query (`find`, `findOneAndUpdate`, `deleteOne`) filters by `{ _id: id, clientId }` so one user can never read, edit, or delete another user's presets. Also `findOneAndUpdate` uses `{ returnDocument: 'after', runValidators: true }` so updates are validated and return the updated doc.

22. **Q: How are server tests run without needing a live Atlas cluster?**
    **A:** `server/test/presets.test.js` uses `mongodb-memory-server` + `supertest` with Node's built-in `node --test` runner to test real Mongoose indexes, collation, and Express routes against an ephemeral in-memory MongoDB instance.
