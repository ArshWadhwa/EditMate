/**
 * Lazy-loaded, cached depth map hook for Virtual Light Rig and Depth Bokeh.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { estimateDepth } from '../engine/depth.js';

export function useDepthMap(image) {
  const [state, setState] = useState({ status: 'idle', depth: null, isFallback: false, fallbackReason: null, progress: 0, phase: 'download', error: null });
  const cacheRef = useRef(new WeakMap());
  const inflightRef = useRef(null);

  useEffect(() => {
    inflightRef.current = null;
    if (!image) {
      setState({ status: 'idle', depth: null, isFallback: false, fallbackReason: null, progress: 0, phase: 'download', error: null });
      return;
    }
    const cached = cacheRef.current.get(image.bitmap);
    if (cached) {
      setState({ status: 'ready', depth: cached.canvas, isFallback: cached.isFallback, fallbackReason: cached.fallbackReason, progress: 1, phase: 'process', error: null });
    } else {
      setState({ status: 'idle', depth: null, isFallback: false, fallbackReason: null, progress: 0, phase: 'download', error: null });
    }
  }, [image]);

  const ensureDepth = useCallback(async ({ force = false } = {}) => {
    if (!image) return null;
    if (force) cacheRef.current.delete(image.bitmap);
    const cached = cacheRef.current.get(image.bitmap);
    if (cached) return cached.canvas;
    if (inflightRef.current) return inflightRef.current;

    setState({ status: 'working', depth: null, isFallback: false, fallbackReason: null, progress: 0, phase: 'download', error: null });
    const job = estimateDepth(image.bitmap, (progress, phase) => {
      setState((s) => (s.status === 'working' ? { ...s, progress, phase } : s));
    })
      .then((res) => {
        if (!res.isFallback) cacheRef.current.set(image.bitmap, res);
        setState({ status: 'ready', depth: res.canvas, isFallback: res.isFallback, fallbackReason: res.fallbackReason, progress: 1, phase: 'process', error: null });
        return res.canvas;
      })
      .catch((err) => {
        setState({ status: 'error', depth: null, isFallback: false, fallbackReason: null, progress: 0, phase: 'download', error: err.message });
        return null;
      })
      .finally(() => {
        inflightRef.current = null;
      });

    inflightRef.current = job;
    return job;
  }, [image]);

  const retryDepth = useCallback(() => ensureDepth({ force: true }), [ensureDepth]);

  return { ...state, ensureDepth, retryDepth };
}
