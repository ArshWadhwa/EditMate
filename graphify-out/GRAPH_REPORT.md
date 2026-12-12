# Graph Report - EditMate  (2026-12-13)

## Corpus Check
- 94 files · ~55,331 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .example 2, (none) 1, .webmanifest 1)

## Summary
- 572 nodes · 1690 edges · 23 communities (19 shown, 4 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `adfe0e3b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.jsx
- PresetsProvider.jsx
- Viewport.jsx
- Viewport.jsx
- EditorProvider.jsx
- client/package.json
- analysis.js
- segment.js
- server/package.json
- presets.test.js
- package.json
- app.js
- presets.service.js
- presets.routes.js
- shared/package.json
- Preset.js
- scripts
- recipeCopy.js
- geometry.js

## God Nodes (most connected - your core abstractions)
1. `useEditor()` - 56 edges
2. `cx()` - 54 edges
3. `react` - 37 edges
4. `EditorProvider()` - 28 edges
5. `lucide-react` - 24 edges
6. `applyAdjustments()` - 23 edges
7. `Panel()` - 20 edges
8. `InspireDock()` - 17 edges
9. `readPixels()` - 17 edges
10. `EditStage()` - 16 edges

## Surprising Connections (you probably didn't know these)
- `useFocusNavigation()` --calls--> `clampAdjustment()`  [EXTRACTED]
  client/src/features/controls/ControlPad.jsx → shared/src/adjustments.js
- `scaleRecipe()` --calls--> `clampAdjustment()`  [EXTRACTED]
  client/src/features/inspire/useInspiration.js → shared/src/adjustments.js
- `preset()` --calls--> `normalizeAdjustments()`  [EXTRACTED]
  client/src/features/presets/builtInPresets.js → shared/src/adjustments.js
- `adjust()` --calls--> `defaultAdjustments()`  [EXTRACTED]
  client/test/engine.test.js → shared/src/adjustments.js
- `InspireDock()` --calls--> `getAdjustment()`  [EXTRACTED]
  client/src/features/inspire/InspireDock.jsx → shared/src/adjustments.js

## Import Cycles
- None detected.

## Communities (23 total, 4 thin omitted)

### Community 0 - "App.jsx"
Cohesion: 0.06
Nodes (97): AllPresetsDialog, BackgroundPanel, CropPanel, DesktopLayout(), Editor(), IdlePanel(), LayersPanel, LayerStackDock() (+89 more)

### Community 1 - "PresetsProvider.jsx"
Cohesion: 0.27
Nodes (8): PresetsContext, PresetsProvider(), api, ApiError, BASE_URL, clientId(), request(), useApiStatus()

### Community 2 - "Viewport.jsx"
Cohesion: 0.10
Nodes (29): MOD_LABEL, SHORTCUTS_LEFT, SHORTCUTS_RIGHT, ShortcutsDialog(), GlassButton(), Kbd(), loadLayerFonts(), clamp01() (+21 more)

### Community 3 - "Viewport.jsx"
Cohesion: 0.12
Nodes (29): compose(), drawBlurred(), drawCover(), drawSubjectLayer(), hasComposition(), scratch, scratchCanvas(), BACKGROUND_MODES (+21 more)

### Community 4 - "EditorProvider.jsx"
Cohesion: 0.07
Nodes (45): App(), ToastContext, ToastProvider(), TONES, useToast(), needsAlpha(), canEncode(), defaultFormatFor() (+37 more)

### Community 5 - "client/package.json"
Cohesion: 0.06
Nodes (44): dependencies, colord@^2.10.0, cropperjs@^1.7.0, @editmate/shared@1.0.0, fabric@^6.9.1, @huggingface/transformers@^4.3.1, @imgly/background-removal@^1.7.0, lucide-react@^1.61.0 (+36 more)

### Community 6 - "analysis.js"
Cohesion: 0.06
Nodes (67): autoTone(), autoWhiteBalance(), clampVal(), classifyStyle(), extractPalette(), FIT_DIMENSIONS, fitAdjustments(), matchScore() (+59 more)

### Community 7 - "segment.js"
Cohesion: 0.22
Nodes (17): disposeDepth(), estimateDepth(), fallbackDepthCanvas(), getDepthModel(), canUseWebGPU(), claimModelSlot(), configureTransformersEnv(), disableWebGPU() (+9 more)

### Community 8 - "server/package.json"
Cohesion: 0.14
Nodes (18): cors, dotenv, express, helmet, zod, dependencies, cors@^2.8.5, dotenv@^17.2.3 (+10 more)

### Community 9 - "presets.test.js"
Cohesion: 0.13
Nodes (12): mongodb-memory-server, supertest, devDependencies, mongodb-memory-server@^10.3.0, supertest@^7.1.4, config, connectDatabase(), disconnectDatabase() (+4 more)

### Community 10 - "package.json"
Cohesion: 0.15
Nodes (13): devDependencies, concurrently@^9.2.1, engines, node, name, private, scripts, build (+5 more)

### Community 11 - "app.js"
Cohesion: 0.29
Nodes (8): createApp(), databaseState(), HttpError, requireClientId(), errorHandler(), notFoundHandler(), rateLimit(), requireDatabase()

### Community 12 - "presets.service.js"
Cohesion: 0.30
Nodes (10): create(), list(), remove(), update(), notFound(), assertValidId(), createPreset(), deletePreset() (+2 more)

### Community 13 - "presets.routes.js"
Cohesion: 0.31
Nodes (6): validateBody(), presetsRouter, adjustmentsSchema, createPresetSchema, hexColor, updatePresetSchema

### Community 14 - "shared/package.json"
Cohesion: 0.25
Nodes (7): exports, name, private, scripts, test, type, version

### Community 15 - "Preset.js"
Cohesion: 0.29
Nodes (6): mongoose, mongoose@^9.0.0, adjustmentFields, Preset, presetSchema, ADJUSTMENTS

### Community 16 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, dev, dev:memory, start, test

### Community 21 - "recipeCopy.js"
Cohesion: 0.67
Nodes (3): describeIntent(), INTENTS, significantSteps()

### Community 22 - "geometry.js"
Cohesion: 0.22
Nodes (19): autoStraightenCrop(), constrainRect(), createFrame(), effectiveCrop(), fitAspect(), fromFractions(), largestRect(), outputSize() (+11 more)

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `EditorProvider.jsx` to `App.jsx`, `PresetsProvider.jsx`, `Viewport.jsx`, `Viewport.jsx`, `client/package.json`, `analysis.js`, `segment.js`, `geometry.js`?**
  _High betweenness centrality (0.120) - this node is a cross-community bridge._
- **Should `App.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.058823529411764705 - nodes in this community are weakly interconnected._
- **Why does `useEditor()` connect `App.jsx` to `Viewport.jsx`, `Viewport.jsx`, `EditorProvider.jsx`, `analysis.js`, `geometry.js`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `Viewport.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0990990990990991 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.jsx` to `Viewport.jsx`, `EditorProvider.jsx`, `client/package.json`, `analysis.js`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `Viewport.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11904761904761904 - nodes in this community are weakly interconnected._
- **Should `EditorProvider.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06713286713286713 - nodes in this community are weakly interconnected._