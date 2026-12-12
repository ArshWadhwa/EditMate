# Graph Report - EditMate  (2026-12-12)

## Corpus Check
- 93 files · ~54,976 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .example 2, (none) 1, .webmanifest 1)

## Summary
- 553 nodes · 1680 edges · 22 communities (18 shown, 4 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `42393677`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.jsx
- api.js
- pipeline.js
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
- server.js
- scripts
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
- `emptyDocument()` --calls--> `defaultRelight()`  [EXTRACTED]
  client/src/state/docStore.js → shared/src/colorGrading.js
- `preset()` --calls--> `normalizeAdjustments()`  [EXTRACTED]
  client/src/features/presets/builtInPresets.js → shared/src/adjustments.js
- `emptyDocument()` --calls--> `defaultAdjustments()`  [EXTRACTED]
  client/src/state/docStore.js → shared/src/adjustments.js

## Import Cycles
- None detected.

## Communities (22 total, 4 thin omitted)

### Community 0 - "App.jsx"
Cohesion: 0.06
Nodes (90): App(), DesktopLayout(), Editor(), IdlePanel(), LayerStackDock(), MobileLayout(), MobileSheet(), ToolPanel() (+82 more)

### Community 1 - "api.js"
Cohesion: 0.47
Nodes (4): ApiError, BASE_URL, clientId(), request()

### Community 2 - "pipeline.js"
Cohesion: 0.12
Nodes (32): renderFull(), applyAdjustments(), buildChannelLuts(), clamp01(), computeHistogram(), grainCellSize(), noise(), smoothstep() (+24 more)

### Community 3 - "Viewport.jsx"
Cohesion: 0.08
Nodes (43): GlassButton(), Kbd(), compose(), drawBlurred(), drawCover(), drawSubjectLayer(), hasComposition(), scratch (+35 more)

### Community 4 - "EditorProvider.jsx"
Cohesion: 0.10
Nodes (37): needsAlpha(), canEncode(), defaultFormatFor(), downloadBlob(), encodeExport(), encodeSupport, EXPORT_FORMATS, EXPORT_SIZES (+29 more)

### Community 5 - "client/package.json"
Cohesion: 0.06
Nodes (44): dependencies, colord@^2.10.0, cropperjs@^1.7.0, @editmate/shared@1.0.0, fabric@^6.9.1, @huggingface/transformers@^4.3.1, @imgly/background-removal@^1.7.0, lucide-react@^1.61.0 (+36 more)

### Community 6 - "analysis.js"
Cohesion: 0.09
Nodes (40): Segmented(), autoTone(), autoWhiteBalance(), clampVal(), classifyStyle(), extractPalette(), FIT_DIMENSIONS, fitAdjustments() (+32 more)

### Community 7 - "segment.js"
Cohesion: 0.19
Nodes (19): disposeDepth(), estimateDepth(), fallbackDepthCanvas(), getDepthModel(), canUseWebGPU(), claimModelSlot(), configureTransformersEnv(), disableWebGPU() (+11 more)

### Community 8 - "server/package.json"
Cohesion: 0.13
Nodes (20): cors, dotenv, express, helmet, mongoose, zod, dependencies, cors@^2.8.5 (+12 more)

### Community 9 - "presets.test.js"
Cohesion: 0.15
Nodes (10): mongodb-memory-server, supertest, devDependencies, mongodb-memory-server@^10.3.0, supertest@^7.1.4, connectDatabase(), adjustmentFields, Preset (+2 more)

### Community 10 - "package.json"
Cohesion: 0.15
Nodes (13): devDependencies, concurrently@^9.2.1, engines, node, name, private, scripts, build (+5 more)

### Community 11 - "app.js"
Cohesion: 0.31
Nodes (7): createApp(), databaseState(), HttpError, requireClientId(), errorHandler(), notFoundHandler(), requireDatabase()

### Community 12 - "presets.service.js"
Cohesion: 0.30
Nodes (10): create(), list(), remove(), update(), notFound(), assertValidId(), createPreset(), deletePreset() (+2 more)

### Community 13 - "presets.routes.js"
Cohesion: 0.31
Nodes (6): validateBody(), presetsRouter, adjustmentsSchema, createPresetSchema, hexColor, updatePresetSchema

### Community 14 - "shared/package.json"
Cohesion: 0.25
Nodes (7): exports, name, private, scripts, test, type, version

### Community 15 - "server.js"
Cohesion: 0.32
Nodes (5): config, disconnectDatabase(), app, server, shutdown()

### Community 16 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, dev, dev:memory, start, test

### Community 22 - "geometry.js"
Cohesion: 0.10
Nodes (41): RoundButton(), autoStraightenCrop(), constrainRect(), createFrame(), effectiveCrop(), fitAspect(), fromFractions(), isDefaultGeometry() (+33 more)

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.jsx` to `pipeline.js`, `Viewport.jsx`, `EditorProvider.jsx`, `client/package.json`, `analysis.js`, `segment.js`, `geometry.js`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **Should `App.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06178489702517163 - nodes in this community are weakly interconnected._
- **Why does `useEditor()` connect `App.jsx` to `pipeline.js`, `Viewport.jsx`, `EditorProvider.jsx`, `analysis.js`, `geometry.js`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `pipeline.js` be split into smaller, more focused modules?**
  _Cohesion score 0.12311265969802555 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.jsx` to `Viewport.jsx`, `EditorProvider.jsx`, `client/package.json`, `analysis.js`, `geometry.js`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `Viewport.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07744107744107744 - nodes in this community are weakly interconnected._
- **Should `EditorProvider.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1026827012025902 - nodes in this community are weakly interconnected._