/**
 * Shared ONNX Runtime device selection, single-model memory manager, and WASM fallback.
 */

let webgpuChecked = null;
let activeModel = null; // { key, dispose }

export async function canUseWebGPU() {
  if (webgpuChecked !== null) return webgpuChecked;
  if (typeof navigator === 'undefined' || !navigator.gpu) {
    webgpuChecked = false;
    return false;
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    webgpuChecked = Boolean(adapter && adapter.limits.maxStorageBuffersPerShaderStage >= 12);
  } catch {
    webgpuChecked = false;
  }
  return webgpuChecked;
}

export function disableWebGPU() {
  webgpuChecked = false;
}

export function configureTransformersEnv(env) {
  env.allowLocalModels = false;
  // Keep WASM single-threaded when SharedArrayBuffer is unavailable to avoid heap bloat
  if (env.backends?.onnx?.wasm && !globalThis.crossOriginIsolated) {
    env.backends.onnx.wasm.numThreads = 1;
  }
}

/**
 * Keep only one heavy AI model in WASM/GPU memory at a time to prevent std::bad_alloc.
 */
export async function claimModelSlot(key, dispose) {
  if (activeModel && activeModel.key !== key) {
    try {
      await activeModel.dispose();
    } catch {
      // Ignore disposal errors
    }
    activeModel = null;
  }
  activeModel = { key, dispose };
}

export function downscaleToCanvas(bitmap, maxEdge) {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}
