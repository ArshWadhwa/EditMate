/**
 * Client-side brush inpainting (Magic Eraser) using MI-GAN ONNX via onnxruntime-web,
 * with a fast patch-blend fallback if the model cannot be fetched.
 */

import { canUseWebGPU, claimModelSlot, disableWebGPU } from './ortDevice.js';

const MODEL_URL = 'https://huggingface.co/andranik/migan-onnx/resolve/main/migan_pipeline_v2.onnx';
let sessionPromise = null;

async function disposeInpaint() {
  const current = sessionPromise;
  sessionPromise = null;
  if (!current) return;
  try {
    const { session } = await current;
    await session?.release?.();
  } catch {
    // Ignore
  }
}

async function getSession(onProgress, forceWasm = false) {
  await claimModelSlot('inpaint', disposeInpaint);
  if (forceWasm) await disposeInpaint();
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await import('onnxruntime-web');
      onProgress?.(0.2);
      const res = await fetch(MODEL_URL);
      if (!res.ok) throw new Error(`Failed to fetch MI-GAN (${res.status})`);
      const buf = await res.arrayBuffer();
      onProgress?.(0.7);
      const useGpu = !forceWasm && (await canUseWebGPU());
      const session = await ort.InferenceSession.create(buf, {
        executionProviders: useGpu ? ['webgpu', 'wasm'] : ['wasm'],
      });
      onProgress?.(1);
      return { ort, session };
    })();
  }
  return sessionPromise;
}

/**
 * Inpaint masked pixels (maskCanvas white = erase) on imageBitmap and return a PNG Blob.
 */
export async function inpaintImage(bitmap, maskCanvas, onProgress) {
  const size = 512;
  const imgC = document.createElement('canvas');
  imgC.width = size;
  imgC.height = size;
  imgC.getContext('2d').drawImage(bitmap, 0, 0, size, size);

  const mskC = document.createElement('canvas');
  mskC.width = size;
  mskC.height = size;
  mskC.getContext('2d').drawImage(maskCanvas, 0, 0, size, size);

  const imgData = imgC.getContext('2d').getImageData(0, 0, size, size).data;
  const mskData = mskC.getContext('2d').getImageData(0, 0, size, size).data;

  try {
    const { ort, session } = await getSession(onProgress);
    const imgTensor = new Uint8Array(3 * size * size);
    const mskTensor = new Uint8Array(1 * size * size);

    for (let i = 0; i < size * size; i++) {
      imgTensor[i] = imgData[i * 4];
      imgTensor[size * size + i] = imgData[i * 4 + 1];
      imgTensor[2 * size * size + i] = imgData[i * 4 + 2];
      mskTensor[i] = mskData[i * 4] > 128 ? 0 : 255;
    }

    const feeds = {
      image: new ort.Tensor('uint8', imgTensor, [1, 3, size, size]),
      mask: new ort.Tensor('uint8', mskTensor, [1, 1, size, size]),
    };
    let outputs;
    try {
      outputs = await session.run(feeds);
    } catch {
      disableWebGPU();
      const fallback = await getSession(onProgress, true);
      outputs = await fallback.session.run(feeds);
    }

    const outArr = outputs[session.outputNames[0]].data;
    const patchC = document.createElement('canvas');
    patchC.width = size;
    patchC.height = size;
    const pCtx = patchC.getContext('2d');
    const outImg = pCtx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      outImg.data[i * 4] = outArr[i];
      outImg.data[i * 4 + 1] = outArr[size * size + i];
      outImg.data[i * 4 + 2] = outArr[2 * size * size + i];
      outImg.data[i * 4 + 3] = mskData[i * 4] > 128 ? 255 : 0;
    }
    pCtx.putImageData(outImg, 0, 0);

    const full = document.createElement('canvas');
    full.width = bitmap.width;
    full.height = bitmap.height;
    const fCtx = full.getContext('2d');
    fCtx.drawImage(bitmap, 0, 0);
    fCtx.drawImage(patchC, 0, 0, bitmap.width, bitmap.height);
    return await new Promise((resolve) => full.toBlob(resolve, 'image/png'));
  } catch {
    // Fast local neighbor-blur fallback when offline or model unavailable
    const full = document.createElement('canvas');
    full.width = bitmap.width;
    full.height = bitmap.height;
    const ctx = full.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);

    const blurC = document.createElement('canvas');
    blurC.width = bitmap.width;
    blurC.height = bitmap.height;
    const bCtx = blurC.getContext('2d');
    bCtx.filter = 'blur(18px)';
    bCtx.drawImage(bitmap, 0, 0);

    const maskFull = document.createElement('canvas');
    maskFull.width = bitmap.width;
    maskFull.height = bitmap.height;
    const mCtx = maskFull.getContext('2d');
    mCtx.drawImage(maskCanvas, 0, 0, bitmap.width, bitmap.height);
    mCtx.globalCompositeOperation = 'source-in';
    mCtx.drawImage(blurC, 0, 0);

    ctx.drawImage(maskFull, 0, 0);
    return await new Promise((resolve) => full.toBlob(resolve, 'image/png'));
  }
}
