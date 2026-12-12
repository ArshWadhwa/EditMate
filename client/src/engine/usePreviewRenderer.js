/**
 * Hook managing WebGL2 (with CPU fallback) preview rendering and Web Worker analysis.
 */

import { useEffect, useRef, useState } from 'react';
import { readPixels } from './geometry.js';
import { applyAdjustments, computeHistogram } from './pipeline.js';
import { measure } from './analysis.js';
import { WebGL2Renderer } from './webglRenderer.js';

function createWorker() {
  if (typeof Worker === 'undefined') return null;
  try {
    return new Worker(new URL('./analysisWorker.js', import.meta.url), { type: 'module' });
  } catch {
    return null;
  }
}

export function usePreviewRenderer(base, doc, { depthCanvas = null, maskCanvas = null, forceCpu = false } = {}) {
  const [frame, setFrame] = useState({
    histogram: null,
    stats: null,
    sourceStats: null,
    renderMs: 0,
    engine: 'webgl2',
    id: 0,
  });
  const [output] = useState(() => document.createElement('canvas'));
  const glRef = useRef(null);
  const workerRef = useRef(null);
  const jobIdRef = useRef(0);
  const srcCacheRef = useRef({ base: null, pixels: null });

  useEffect(() => {
    const worker = createWorker();
    workerRef.current = worker;
    if (worker) {
      worker.onmessage = ({ data }) => {
        if (data.id !== jobIdRef.current) return;
        setFrame((f) => ({
          ...f,
          histogram: data.histogram,
          stats: data.stats,
          sourceStats: data.sourceStats ?? f.sourceStats,
        }));
      };
    }
    return () => {
      worker?.terminate();
      glRef.current?.dispose();
      glRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!base) return;
    const t0 = performance.now();
    const { width, height } = base;

    if (srcCacheRef.current.base !== base) {
      srcCacheRef.current = { base, pixels: readPixels(base).data };
    }
    const srcPixels = srcCacheRef.current.pixels;

    let engine = 'cpu';
    let rendered = false;
    if (!forceCpu) {
      try {
        if (!glRef.current) glRef.current = new WebGL2Renderer(output);
        rendered = glRef.current.render(base, doc, { depthCanvas, maskCanvas });
        if (rendered) engine = 'webgl2';
      } catch {
        rendered = false;
      }
    }

    let outPixels;
    if (rendered) {
      const gl = glRef.current.gl;
      outPixels = new Uint8ClampedArray(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, outPixels);
    } else {
      if (output.width !== width || output.height !== height) {
        output.width = width;
        output.height = height;
      }
      outPixels = new Uint8ClampedArray(srcPixels.length);
      applyAdjustments(srcPixels, outPixels, width, height, doc.adjustments, {
        ...doc,
        depthData: depthCanvas ? readPixels(depthCanvas).data : null,
        maskData: maskCanvas ? readPixels(maskCanvas).data : null,
      });
      output.getContext('2d').putImageData(new ImageData(outPixels, width, height), 0, 0);
    }

    const renderMs = Math.round((performance.now() - t0) * 100) / 100;
    const jobId = ++jobIdRef.current;

    if (workerRef.current) {
      setFrame((f) => ({ ...f, renderMs, engine, id: f.id + 1 }));
      workerRef.current.postMessage({ id: jobId, outPixels, srcPixels, width, height });
    } else {
      const histogram = computeHistogram(outPixels, 3);
      const stats = measure(outPixels, width, height, { sampleTarget: 60_000 });
      const sourceStats = measure(srcPixels, width, height, { sampleTarget: 60_000 });
      setFrame((f) => ({ histogram, stats, sourceStats, renderMs, engine, id: f.id + 1 }));
    }
  }, [base, doc, depthCanvas, maskCanvas, forceCpu, output]);

  return { frame, output };
}
