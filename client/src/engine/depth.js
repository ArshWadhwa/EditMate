/**
 * Monocular depth estimation using Depth Anything V2 Small (WebGPU with WASM & fallback).
 */

import { canUseWebGPU, claimModelSlot, configureTransformersEnv, disableWebGPU, downscaleToCanvas } from './ortDevice.js';

const INPUT_MAX = 384;
const MODEL_ID = 'onnx-community/depth-anything-v2-small';
let pipelinePromise = null;

async function disposeDepth() {
  const current = pipelinePromise;
  pipelinePromise = null;
  if (!current) return;
  try {
    const est = await current;
    await est?.dispose?.();
  } catch {
    // Ignore
  }
}

async function getDepthModel(onProgress, forceWasm = false) {
  await claimModelSlot('depth', disposeDepth);
  if (forceWasm) await disposeDepth();
  if (!pipelinePromise) {
    pipelinePromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      configureTransformersEnv(env);
      const useGpu = !forceWasm && (await canUseWebGPU());

      const progress_callback = (p) => {
        if (onProgress && p?.status === 'progress' && p.total) {
          onProgress(Math.min(1, p.loaded / p.total), 'download');
        }
      };

      try {
        return await pipeline('depth-estimation', MODEL_ID, {
          device: useGpu ? 'webgpu' : 'wasm',
          dtype: useGpu ? 'fp16' : 'q8',
          progress_callback,
        });
      } catch {
        disableWebGPU();
        return await pipeline('depth-estimation', MODEL_ID, {
          device: 'wasm',
          dtype: 'q8',
          progress_callback,
        });
      }
    })().catch((err) => {
      pipelinePromise = null;
      throw err;
    });
  }
  return pipelinePromise;
}

function fallbackDepthCanvas(bitmap) {
  const small = downscaleToCanvas(bitmap, 256);
  const { width, height } = small;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  const g = ctx.createRadialGradient(width * 0.5, height * 0.45, width * 0.1, width * 0.5, height * 0.5, width * 0.75);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#202020');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  return out;
}

export async function estimateDepth(bitmap, onProgress) {
  try {
    const input = downscaleToCanvas(bitmap, INPUT_MAX);
    let estimator = await getDepthModel(onProgress);
    onProgress?.(0.5, 'process');
    let result;
    try {
      result = await estimator(input);
    } catch {
      disableWebGPU();
      const smaller = downscaleToCanvas(bitmap, 256);
      estimator = await getDepthModel(onProgress, true);
      result = await estimator(smaller);
    }

    const depthImg = result.depth;
    const out = document.createElement('canvas');
    out.width = depthImg.width;
    out.height = depthImg.height;
    const ctx = out.getContext('2d');
    const rgba = new Uint8ClampedArray(depthImg.width * depthImg.height * 4);
    const src = depthImg.data;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      const o = i * 4;
      rgba[o] = v;
      rgba[o + 1] = v;
      rgba[o + 2] = v;
      rgba[o + 3] = 255;
    }
    ctx.putImageData(new ImageData(rgba, depthImg.width, depthImg.height), 0, 0);
    onProgress?.(1, 'process');
    return { canvas: out, isFallback: false, fallbackReason: null };
  } catch (err) {
    console.warn('Depth model unavailable, using fallback depth map:', err.message);
    onProgress?.(1, 'process');
    return { canvas: fallbackDepthCanvas(bitmap), isFallback: true, fallbackReason: err.message };
  }
}
