# Graph Report - EditMate  (2026-12-15)

## Corpus Check
- 105 files · ~58,637 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .example 2, (none) 1, .webmanifest 1)

## Summary
- 615 nodes · 1862 edges · 24 communities (20 shown, 4 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c0a08e77`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.jsx
- AuthProvider.jsx
- Viewport.jsx
- Viewport.jsx
- exportImage.js
- client/package.json
- analysis.js
- segment.js
- server/package.json
- presets.test.js
- package.json
- app.js
- presets.service.js
- analysis.js
- shared/package.json
- geometry.js
- scripts
- recipeCopy.js
- auth.service.js
- HttpError

## God Nodes (most connected - your core abstractions)
1. `cx()` - 56 edges
2. `useEditor()` - 56 edges
3. `react` - 40 edges
4. `EditorProvider()` - 30 edges
5. `lucide-react` - 25 edges
6. `applyAdjustments()` - 23 edges
7. `HttpError` - 22 edges
8. `Panel()` - 20 edges
9. `useToast()` - 18 edges
10. `Editor()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `useFocusNavigation()` --calls--> `clampAdjustment()`  [EXTRACTED]
  client/src/features/controls/ControlPad.jsx → shared/src/adjustments.js
- `emptyDocument()` --calls--> `defaultRelight()`  [EXTRACTED]
  client/src/state/docStore.js → shared/src/colorGrading.js
- `scaleRecipe()` --calls--> `clampAdjustment()`  [EXTRACTED]
  client/src/features/inspire/useInspiration.js → shared/src/adjustments.js
- `preset()` --calls--> `normalizeAdjustments()`  [EXTRACTED]
  client/src/features/presets/builtInPresets.js → shared/src/adjustments.js
- `adjust()` --calls--> `defaultAdjustments()`  [EXTRACTED]
  client/test/engine.test.js → shared/src/adjustments.js

## Import Cycles
- None detected.

## Communities (24 total, 4 thin omitted)

### Community 0 - "App.jsx"
Cohesion: 0.06
Nodes (94): AllPresetsDialog, App(), AuthDialog, BackgroundPanel, CropPanel, DesktopLayout(), Editor(), IdlePanel() (+86 more)

### Community 1 - "AuthProvider.jsx"
Cohesion: 0.36
Nodes (8): AuthProvider(), ApiError, BASE_URL, clearAuthToken(), getAuthToken(), request(), setAuthToken(), setUnauthorizedHandler()

### Community 2 - "Viewport.jsx"
Cohesion: 0.11
Nodes (26): MOD_LABEL, SHORTCUTS_LEFT, SHORTCUTS_RIGHT, ShortcutsDialog(), Kbd(), clamp01(), CompareDivider(), EmptyState() (+18 more)

### Community 3 - "Viewport.jsx"
Cohesion: 0.08
Nodes (42): ColorField(), RangeField(), SWATCHES, ToggleRow(), BACKGROUND_MODES, base(), BLEND_MODES, createImageLayer() (+34 more)

### Community 4 - "exportImage.js"
Cohesion: 0.15
Nodes (24): compose(), drawBlurred(), drawCover(), drawSubjectLayer(), hasComposition(), needsAlpha(), scratch, scratchCanvas() (+16 more)

### Community 5 - "client/package.json"
Cohesion: 0.06
Nodes (44): dependencies, colord@^2.10.0, cropperjs@^1.7.0, @editmate/shared@1.0.0, fabric@^6.9.1, @huggingface/transformers@^4.3.1, @imgly/background-removal@^1.7.0, lucide-react@^1.61.0 (+36 more)

### Community 6 - "analysis.js"
Cohesion: 0.07
Nodes (61): defaultFormatFor(), downloadBlob(), renderFull(), defaultGeometry(), defaultBackground(), applyAdjustments(), buildChannelLuts(), clamp01() (+53 more)

### Community 7 - "segment.js"
Cohesion: 0.19
Nodes (19): disposeDepth(), estimateDepth(), fallbackDepthCanvas(), getDepthModel(), canUseWebGPU(), claimModelSlot(), configureTransformersEnv(), disableWebGPU() (+11 more)

### Community 8 - "server/package.json"
Cohesion: 0.12
Nodes (22): cors, dotenv, express, google-auth-library, helmet, jsonwebtoken, zod, dependencies (+14 more)

### Community 9 - "presets.test.js"
Cohesion: 0.13
Nodes (14): mongodb-memory-server, supertest, devDependencies, mongodb-memory-server@^10.3.0, supertest@^7.1.4, connectDatabase(), disconnectDatabase(), userSchema (+6 more)

### Community 10 - "package.json"
Cohesion: 0.15
Nodes (13): devDependencies, concurrently@^9.2.1, engines, node, name, private, scripts, build (+5 more)

### Community 11 - "app.js"
Cohesion: 0.16
Nodes (16): createApp(), databaseState(), errorHandler(), notFoundHandler(), rateLimit(), requireDatabase(), validateBody(), authRouter (+8 more)

### Community 12 - "presets.service.js"
Cohesion: 0.17
Nodes (16): mongoose, mongoose@^9.0.0, create(), list(), remove(), update(), notFound(), adjustmentFields (+8 more)

### Community 13 - "analysis.js"
Cohesion: 0.15
Nodes (28): autoTone(), clampVal(), classifyStyle(), extractPalette(), FIT_DIMENSIONS, fitAdjustments(), matchScore(), measure() (+20 more)

### Community 14 - "shared/package.json"
Cohesion: 0.25
Nodes (7): exports, name, private, scripts, test, type, version

### Community 15 - "geometry.js"
Cohesion: 0.24
Nodes (18): autoStraightenCrop(), constrainRect(), createFrame(), effectiveCrop(), fitAspect(), fromFractions(), largestRect(), outputSize() (+10 more)

### Community 16 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, dev, dev:memory, start, test

### Community 21 - "recipeCopy.js"
Cohesion: 0.67
Nodes (3): describeIntent(), INTENTS, significantSteps()

### Community 22 - "auth.service.js"
Cohesion: 0.16
Nodes (12): config, google(), login(), register(), signAuthToken(), hashPassword(), scryptAsync, verifyPassword() (+4 more)

### Community 23 - "HttpError"
Cohesion: 0.31
Nodes (7): HttpError, getSecret(), verifyAuthToken(), requireAuth(), requireClientId(), defaultVerifyGoogleToken(), getOAuthClient()

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.jsx` to `Viewport.jsx`, `Viewport.jsx`, `exportImage.js`, `client/package.json`, `analysis.js`, `segment.js`, `analysis.js`, `geometry.js`?**
  _High betweenness centrality (0.114) - this node is a cross-community bridge._
- **Should `App.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06067511750462897 - nodes in this community are weakly interconnected._
- **Why does `zod` connect `server/package.json` to `app.js`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `Viewport.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10695187165775401 - nodes in this community are weakly interconnected._
- **Why does `useEditor()` connect `App.jsx` to `Viewport.jsx`, `Viewport.jsx`, `exportImage.js`, `analysis.js`, `geometry.js`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `Viewport.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08200290275761973 - nodes in this community are weakly interconnected._
- **Should `client/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05990338164251208 - nodes in this community are weakly interconnected._