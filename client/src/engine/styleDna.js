/**
 * Style-DNA extractor: computes a 256-entry luminance CDF curve, RGB channel
 * mean/std color transfer, and film-grain DNA from a reference image.
 */

import { measureNoise } from './analysis.js';

function channelStats(data) {
  const n = data.length / 4;
  let mr = 0, mg = 0, mb = 0;
  for (let i = 0; i < data.length; i += 4) {
    mr += data[i];
    mg += data[i + 1];
    mb += data[i + 2];
  }
  mr /= n;
  mg /= n;
  mb /= n;

  let sr = 0, sg = 0, sb = 0;
  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - mr;
    const dg = data[i + 1] - mg;
    const db = data[i + 2] - mb;
    sr += dr * dr;
    sg += dg * dg;
    sb += db * db;
  }

  return {
    mean: [mr / 255, mg / 255, mb / 255],
    std: [Math.sqrt(sr / n) / 255, Math.sqrt(sg / n) / 255, Math.sqrt(sb / n) / 255],
  };
}

function lumaCdf(data) {
  const hist = new Uint32Array(256);
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] + 0.5) | 0;
    hist[l]++;
  }
  const cdf = new Float32Array(256);
  let acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i] / n;
    cdf[i] = acc;
  }
  return cdf;
}

/**
 * Extract Style-DNA transfer parameters from reference pixel data against target pixel data.
 */
export function extractStyleDna(srcData, refData, refWidth, refHeight) {
  const srcStats = channelStats(srcData);
  const refStats = channelStats(refData);

  const scale = [0, 1, 2].map((c) => {
    const ratio = refStats.std[c] / Math.max(0.04, srcStats.std[c]);
    return Math.max(0.55, Math.min(1.65, ratio));
  });
  const shift = [0, 1, 2].map((c) => refStats.mean[c] - srcStats.mean[c] * scale[c]);

  // Build smoothed CDF-matching 256-entry contrast curve
  const srcCdf = lumaCdf(srcData);
  const refCdf = lumaCdf(refData);
  const curve = new Array(256);
  let j = 0;
  for (let i = 0; i < 256; i++) {
    const target = srcCdf[i];
    while (j < 255 && refCdf[j] < target) j++;
    // Blend 65% matched CDF + 35% identity to avoid harsh banding
    curve[i] = Math.round(j * 0.65 + i * 0.35);
  }

  const refNoise = measureNoise(refData, refWidth, refHeight);
  const grain = Math.min(0.45, Math.max(0, (refNoise - 0.015) * 3.5));

  return {
    intensity: 0.8,
    protectSkin: true,
    scale,
    shift,
    curve,
    grain,
  };
}
