/**
 * Lazy-loaded, cached depth map hook for Virtual Light Rig and Depth Bokeh.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { estimateDepth } from '../engine/depth.js';

export function useDepthMap(image) {
  const [state, setState] = useState({ status: 'idle', depth: null, progress: 0, phase: 'download', error: null });
  const cacheRef = useRef(new WeakMap());
  const inflightRef = useRef(null);

  useEffect(() => {
    inflightRef.current = null;
    if (!image) {
      setState({ status: 'idle', depth: null, progress: 0, phase: 'download', error: null });
      return;
    }
    const cached = cacheRef.current.get(image.bitmap);
    if (cached) {
      setState({ status: 'ready', depth: cached, progress: 1, phase: 'process', error: null });
    } else {
      setState({ status: 'idle', depth: null, progress: 0, phase: 'download', error: null });
    }
  }, [image]);

  const ensureDepth = useCallback(async () => {
    if (!image) return null;
    const cached = cacheRef.current.get(image.bitmap);
    if (cached) return cached;
    if (inflightRef.current) return inflightRef.current;

    setState({ status: 'working', depth: null, progress: 0, phase: 'download', error: null });
    const job = estimateDepth(image.bitmap, (progress, phase) => {
      setState((s) => (s.status === 'working' ? { ...s, progress, phase } : s));
    })
      .then((depth) => {
        cacheRef.current.set(image.bitmap, depth);
        setState({ status: 'ready', depth, progress: 1, phase: 'process', error: null });
        return depth;
      })
      .catch((err) => {
        setState({ status: 'error', depth: null, progress: 0, phase: 'download', error: err.message });
        return null;
      })
      .finally(() => {
        inflightRef.current = null;
      });

    inflightRef.current = job;
    return job;
  }, [image]);

  return { ...state, ensureDepth };
}
