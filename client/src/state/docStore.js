/**
 * Zustand store managing document state, named undo/redo history, and UI tool selection.
 */

import { create } from 'zustand';
import {
  defaultAdjustments,
  defaultCurves,
  defaultDepthBokeh,
  defaultHsl,
  defaultRelight,
  defaultWheels,
  isDefaultCurves,
  isDefaultHsl,
  isDefaultWheels,
} from '@editmate/shared';
import { defaultGeometry } from '../engine/geometry.js';
import { defaultBackground } from '../engine/layers.js';

export const emptyDocument = () => ({
  adjustments: defaultAdjustments(),
  curves: defaultCurves(),
  hsl: defaultHsl(),
  wheels: defaultWheels(),
  relight: defaultRelight(),
  depthBokeh: defaultDepthBokeh(),
  styleDna: null,
  masks: [],
  geometry: defaultGeometry(),
  background: defaultBackground(),
  layers: [],
});

export function mergeDocument(doc, patch) {
  return {
    adjustments: patch.adjustments ? { ...doc.adjustments, ...patch.adjustments } : doc.adjustments,
    curves: patch.curves ? { ...doc.curves, ...patch.curves } : doc.curves,
    hsl: patch.hsl ? { ...doc.hsl, ...patch.hsl } : doc.hsl,
    wheels: patch.wheels ? { ...doc.wheels, ...patch.wheels } : doc.wheels,
    relight: patch.relight ? { ...doc.relight, ...patch.relight } : doc.relight,
    depthBokeh: patch.depthBokeh ? { ...doc.depthBokeh, ...patch.depthBokeh } : doc.depthBokeh,
    styleDna: patch.styleDna !== undefined ? patch.styleDna : doc.styleDna,
    masks: patch.masks ?? doc.masks,
    geometry: patch.geometry ? { ...doc.geometry, ...patch.geometry } : doc.geometry,
    background: patch.background ? { ...doc.background, ...patch.background } : doc.background,
    layers: patch.layers ?? doc.layers,
  };
}

export function calculateEditCount(doc) {
  if (!doc) return 0;
  let count = 0;
  if (doc.adjustments) {
    for (const val of Object.values(doc.adjustments)) {
      if (val !== 0) count++;
    }
  }
  if (!isDefaultCurves(doc.curves)) count++;
  if (!isDefaultHsl(doc.hsl)) count++;
  if (!isDefaultWheels(doc.wheels)) count++;
  if (doc.relight?.enabled && doc.relight.lights?.length) count++;
  if (doc.depthBokeh?.enabled && doc.depthBokeh.blur > 0) count++;
  if (doc.styleDna && doc.styleDna.intensity > 0) count++;
  if (doc.masks?.length) count += doc.masks.length;
  if (doc.geometry) {
    if (doc.geometry.crop !== null) count++;
    if ((doc.geometry.quarterTurns ?? 0) !== 0 || (doc.geometry.straighten ?? 0) !== 0) count++;
    if (doc.geometry.flipH === true) count++;
  }
  if (doc.background && doc.background.mode !== 'original') count++;
  if (doc.layers) {
    const bgCutout = doc.background && doc.background.mode !== 'original';
    const activeLayers = bgCutout ? doc.layers.filter((l) => l.type !== 'subject' && !l.isSubject) : doc.layers;
    count += activeLayers.length;
  }
  return count;
}

export const useDocStore = create((set, get) => ({
  doc: emptyDocument(),
  committed: emptyDocument(),
  past: [],
  future: [],
  labels: ['Opened photo'],

  preview: (patch) =>
    set((s) => ({ doc: mergeDocument(s.doc, patch) })),

  commit: (label = 'Edit') =>
    set((s) => {
      if (JSON.stringify(s.doc) === JSON.stringify(s.committed)) return s;
      return {
        past: [...s.past, s.committed].slice(-100),
        committed: s.doc,
        future: [],
        labels: [...s.labels, label].slice(-101),
      };
    }),

  apply: (patch, label = 'Edit') => {
    const nextDoc = mergeDocument(get().doc, patch);
    set((s) => ({
      past: [...s.past, s.committed].slice(-100),
      doc: nextDoc,
      committed: nextDoc,
      future: [],
      labels: [...s.labels, label].slice(-101),
    }));
  },

  undo: () =>
    set((s) => {
      if (!s.past.length) return s;
      const prev = s.past[s.past.length - 1];
      return {
        past: s.past.slice(0, -1),
        doc: prev,
        committed: prev,
        future: [s.committed, ...s.future],
      };
    }),

  redo: () =>
    set((s) => {
      if (!s.future.length) return s;
      const [next, ...rest] = s.future;
      return {
        past: [...s.past, s.committed],
        doc: next,
        committed: next,
        future: rest,
      };
    }),

  jumpTo: (index) =>
    set((s) => {
      const timeline = [...s.past, s.committed, ...s.future];
      if (index < 0 || index >= timeline.length) return s;
      const target = timeline[index];
      return {
        past: timeline.slice(0, index),
        doc: target,
        committed: target,
        future: timeline.slice(index + 1),
      };
    }),

  reset: (doc = emptyDocument()) =>
    set({ doc, committed: doc, past: [], future: [], labels: ['Opened photo'] }),
}));
