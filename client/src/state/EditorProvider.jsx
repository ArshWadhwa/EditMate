/**
 * React context provider coordinating photo state, adjustments, undo history, autosave, and rendering.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { defaultAdjustments, isNeutral } from '@editmate/shared';
import { defaultGeometry, downscale, renderGeometry } from '../engine/geometry.js';
import { usePreviewRenderer } from '../engine/usePreviewRenderer.js';
import { EXPORT_SIZES, defaultFormatFor, downloadBlob, encodeExport, exportFilename, formatFor, renderFull } from '../engine/exportImage.js';
import { needsAlpha } from '../engine/composite.js';
import { needsMask } from '../engine/layers.js';
import { useAssets } from './useAssets.js';
import { useSubjectMask } from './useSubjectMask.js';
import { useDepthMap } from './useDepthMap.js';
import { useExportSettings } from './useExportSettings.js';
import { loadImageFile, releaseImage } from '../lib/image.js';
import { loadDraft, saveDraft } from '../lib/autosave.js';
import { useToast } from '../components/Toaster.jsx';
import { calculateEditCount, emptyDocument, mergeDocument, useDocStore } from './docStore.js';

export { calculateEditCount, emptyDocument, useDocStore };

export const PREVIEW_MAX = 1800;
const THUMB_MAX = 200;

const EditorContext = createContext(null);
const FrameContext = createContext(null);

export function EditorProvider({ children }) {
  const toast = useToast();
  const [image, setImage] = useState(null);
  const fileRef = useRef(null);
  const doc = useDocStore((s) => s.doc);
  const past = useDocStore((s) => s.past);
  const future = useDocStore((s) => s.future);
  const labels = useDocStore((s) => s.labels);
  const { adjustments, curves, hsl, wheels, relight, depthBokeh, styleDna, masks, geometry, background, layers } = doc;

  const [ui, setUi] = useState({
    tool: 'adjust',
    group: 'light',
    focusedKey: 'brightness',
    compare: false,
    split: 0.5,
    grid: false,
    showOriginal: false,
    forceCpu: false,
    dock: 'inspire',
    sheet: 'adjust',
    selectedLayerId: null,
  });
  const [exporting, setExporting] = useState(false);
  const [exportSettings, setExportSettings] = useExportSettings();
  const [exportedDoc, setExportedDoc] = useState(null);

  const assets = useAssets();
  const subject = useSubjectMask(image);
  const depth = useDepthMap(image);

  const base = useMemo(
    () => (image ? renderGeometry(image.bitmap, geometry, PREVIEW_MAX) : null),
    [image, geometry],
  );
  const thumbnail = useMemo(() => (base ? downscale(base, THUMB_MAX) : null), [base]);

  const maskBase = useMemo(
    () => (subject.mask ? renderGeometry(subject.mask, geometry, PREVIEW_MAX) : null),
    [subject.mask, geometry],
  );
  const depthBase = useMemo(
    () => (depth.depth ? renderGeometry(depth.depth, geometry, PREVIEW_MAX) : null),
    [depth.depth, geometry],
  );

  const { frame, output } = usePreviewRenderer(base, doc, {
    depthCanvas: depthBase,
    maskCanvas: maskBase,
    forceCpu: ui.forceCpu,
  });

  const imageRef = useRef(image);
  imageRef.current = image;
  useEffect(() => () => releaseImage(imageRef.current), []);

  // Restore autosaved draft on initial mount
  useEffect(() => {
    let cancelled = false;
    loadDraft().then(async (draft) => {
      if (cancelled || !draft?.file || imageRef.current) return;
      try {
        const loaded = await loadImageFile(draft.file);
        if (cancelled) {
          releaseImage(loaded);
          return;
        }
        fileRef.current = draft.file;
        setImage(loaded);
        useDocStore.getState().reset(mergeDocument(emptyDocument(), draft.doc ?? {}));
      } catch {
        // Ignore corrupt draft
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced IndexedDB autosave
  useEffect(() => {
    if (!image || !fileRef.current) return;
    const timer = setTimeout(() => {
      saveDraft({ doc, file: fileRef.current });
    }, 600);
    return () => clearTimeout(timer);
  }, [image, doc]);

  const openFile = useCallback(
    async (file) => {
      try {
        const loaded = await loadImageFile(file);
        releaseImage(imageRef.current);
        fileRef.current = file;
        setImage(loaded);
        useDocStore.getState().reset(emptyDocument());
        setExportedDoc(null);
        setUi((u) => ({ ...u, tool: 'adjust', compare: false, showOriginal: false, selectedLayerId: null }));
      } catch (err) {
        toast.error(err.message);
      }
    },
    [toast],
  );

  const replaceImage = useCallback(
    async (file) => {
      try {
        const loaded = await loadImageFile(file);
        releaseImage(imageRef.current);
        fileRef.current = file;
        setImage(loaded);
      } catch (err) {
        toast.error(err.message);
      }
    },
    [toast],
  );

  const actions = useMemo(
    () => ({
      preview: (patch) => useDocStore.getState().preview(patch),
      commit: (label) => useDocStore.getState().commit(label),
      apply: (patch, label) => useDocStore.getState().apply(patch, label),
      undo: () => useDocStore.getState().undo(),
      redo: () => useDocStore.getState().redo(),
      jumpTo: (idx) => useDocStore.getState().jumpTo(idx),
      resetAdjustments: () => useDocStore.getState().apply({ adjustments: defaultAdjustments() }, 'Reset adjustments'),
      resetGeometry: () => useDocStore.getState().apply({ geometry: defaultGeometry() }, 'Reset crop'),
      setUi: (patch) => setUi((u) => ({ ...u, ...(typeof patch === 'function' ? patch(u) : patch) })),
    }),
    [],
  );

  const exportFormat =
    exportSettings.format ?? (image && needsAlpha(doc) ? 'png' : defaultFormatFor(image?.type));

  const exportImage = useCallback(async () => {
    if (!image || exporting) return;
    setExporting(true);
    try {
      const mask = needsMask(doc.background) ? subject.mask : null;
      const canvas = await renderFull({ bitmap: image.bitmap, doc, mask, assets: assets.map });
      const { maxEdge } = EXPORT_SIZES.find((s) => s.key === exportSettings.size) ?? EXPORT_SIZES[0];
      const filename = exportFilename(image.name, exportFormat);
      const blob = await encodeExport(canvas, { format: exportFormat, quality: exportSettings.quality, maxEdge, title: filename });
      downloadBlob(blob, filename);
      setExportedDoc(doc);
      const note = needsAlpha(doc) && !formatFor(exportFormat).alpha ? ' (transparency flattened to white)' : '';
      toast.success(`Exported ${filename}${note}`);
    } catch (err) {
      toast.error(`Export failed: ${err.message}`);
    } finally {
      setExporting(false);
    }
  }, [image, exporting, doc, subject.mask, assets.map, exportSettings, exportFormat, toast]);

  const value = useMemo(
    () => ({
      image,
      base,
      thumbnail,
      adjustments,
      curves,
      hsl,
      wheels,
      relight,
      depthBokeh,
      styleDna,
      masks,
      geometry,
      background,
      layers,
      ui,
      output,
      maskBase,
      depthBase,
      subject,
      depth,
      assets,
      past,
      future,
      labels,
      canUndo: past.length > 0,
      canRedo: future.length > 0,
      editCount: calculateEditCount(doc),
      isPristine: calculateEditCount(doc) === 0,
      adjustmentsPristine: isNeutral(adjustments),
      isExported: exportedDoc !== null && exportedDoc === doc,
      exporting,
      exportSettings,
      exportFormat,
      setExportSettings,
      openFile,
      replaceImage,
      exportImage,
      ...actions,
    }),
    [
      image, base, thumbnail, adjustments, curves, hsl, wheels, relight, depthBokeh, styleDna, masks,
      geometry, background, layers, ui, output, maskBase, depthBase, subject, depth, assets,
      past, future, labels, exportedDoc, doc, exporting, exportSettings, exportFormat,
      setExportSettings, openFile, replaceImage, exportImage, actions,
    ],
  );

  return (
    <EditorContext.Provider value={value}>
      <FrameContext.Provider value={frame}>{children}</FrameContext.Provider>
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error('useEditor must be used inside <EditorProvider>');
  return ctx;
}

export function useFrame() {
  return useContext(FrameContext);
}
