/**
 * Click-to-mask object segmentation using SlimSAM-77 via @huggingface/transformers,
 * with automatic downscaling, model slot management, and local region-mask fallback.
 */

import { canUseWebGPU, claimModelSlot, configureTransformersEnv, disableWebGPU, downscaleToCanvas } from './ortDevice.js';

const MODEL_ID = 'Xenova/slimsam-77-uniform';
const INPUT_MAX = 640;
let samPromise = null;

async function disposeSam() {
  const current = samPromise;
  samPromise = null;
  if (!current) return;
  try {
    const { model } = await current;
    await model?.dispose?.();
  } catch {
    // Ignore
  }
}

async function getSam(onProgress, forceWasm = false) {
  await claimModelSlot('sam', disposeSam);
  if (forceWasm) await disposeSam();
  if (!samPromise) {
    samPromise = (async () => {
      const { SamModel, AutoProcessor, env } = await import('@huggingface/transformers');
      configureTransformersEnv(env);
      const useGpu = !forceWasm && (await canUseWebGPU());
      const progress_callback = (p) => {
        if (onProgress && p?.status === 'progress' && p.total) {
          onProgress(Math.min(1, p.loaded / p.total));
        }
      };
      let model;
      try {
        model = await SamModel.from_pretrained(MODEL_ID, {
          device: useGpu ? 'webgpu' : 'wasm',
          dtype: useGpu ? 'fp16' : 'q8',
          progress_callback,
        });
      } catch {
        disableWebGPU();
        model = await SamModel.from_pretrained(MODEL_ID, {
          device: 'wasm',
          dtype: 'q8',
          progress_callback,
        });
      }
      const processor = await AutoProcessor.from_pretrained(MODEL_ID);
      return { model, processor };
    })().catch((err) => {
      samPromise = null;
      throw err;
    });
  }
  return samPromise;
}

function fallbackColorRegionMask(bitmap, nx, ny) {
  const small = downscaleToCanvas(bitmap, 256);
  const ctx = small.getContext('2d');
  const { width: w, height: h } = small;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const sx = Math.min(w - 1, Math.max(0, Math.round(nx * (w - 1))));
  const sy = Math.min(h - 1, Math.max(0, Math.round(ny * (h - 1))));
  const si = (sy * w + sx) * 4;
  const tr = d[si], tg = d[si + 1], tb = d[si + 2];

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d');
  const mask = oCtx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const colorDist = Math.hypot(d[i] - tr, d[i + 1] - tg, d[i + 2] - tb);
      const spatial = Math.hypot(x / w - nx, y / h - ny);
      const on = colorDist < 65 && spatial < 0.45;
      mask.data[i] = 255;
      mask.data[i + 1] = 255;
      mask.data[i + 2] = 255;
      mask.data[i + 3] = on ? 255 : 0;
    }
  }
  oCtx.putImageData(mask, 0, 0);

  const full = document.createElement('canvas');
  full.width = bitmap.width;
  full.height = bitmap.height;
  full.getContext('2d').drawImage(out, 0, 0, bitmap.width, bitmap.height);
  return full;
}

/**
 * Segment an object at normalized point [nx, ny] in [0..1] and return a full-size mask canvas.
 */
export async function segmentAtPoint(bitmap, nx, ny, onProgress) {
  try {
    const { RawImage } = await import('@huggingface/transformers');
    const { model, processor } = await getSam(onProgress);
    const canvas = downscaleToCanvas(bitmap, INPUT_MAX);
    const raw = await RawImage.fromCanvas(canvas);
    const inputPoints = [[[nx * canvas.width, ny * canvas.height]]];

    let inputs = await processor(raw, { input_points: inputPoints });
    let outputs;
    try {
      outputs = await model(inputs);
    } catch {
      disableWebGPU();
      const small = downscaleToCanvas(bitmap, 384);
      const smallRaw = await RawImage.fromCanvas(small);
      const fallback = await getSam(onProgress, true);
      inputs = await fallback.processor(smallRaw, { input_points: [[[nx * small.width, ny * small.height]]] });
      outputs = await fallback.model(inputs);
    }

    const masks = await processor.post_process_masks(outputs.pred_masks, inputs.original_sizes, inputs.reshaped_input_sizes);
    const maskData = masks[0].data;
    const mw = inputs.original_sizes[0][1];
    const mh = inputs.original_sizes[0][0];

    const smallMask = document.createElement('canvas');
    smallMask.width = mw;
    smallMask.height = mh;
    const sCtx = smallMask.getContext('2d');
    const rgba = sCtx.createImageData(mw, mh);
    for (let i = 0; i < mw * mh; i++) {
      const on = maskData[i] > 0;
      rgba.data[i * 4] = 255;
      rgba.data[i * 4 + 1] = 255;
      rgba.data[i * 4 + 2] = 255;
      rgba.data[i * 4 + 3] = on ? 255 : 0;
    }
    sCtx.putImageData(rgba, 0, 0);

    const out = document.createElement('canvas');
    out.width = bitmap.width;
    out.height = bitmap.height;
    out.getContext('2d').drawImage(smallMask, 0, 0, bitmap.width, bitmap.height);
    return out;
  } catch (err) {
    console.warn('SlimSAM unavailable, using local region mask fallback:', err.message);
    return fallbackColorRegionMask(bitmap, nx, ny);
  }
}
