/**
 * Web Worker computing histogram and image statistics off the main UI thread.
 */

import { computeHistogram } from './pipeline.js';
import { measure } from './analysis.js';

self.onmessage = ({ data }) => {
  const { id, outPixels, srcPixels, width, height } = data;
  const histogram = computeHistogram(outPixels, 3);
  const stats = measure(outPixels, width, height, { sampleTarget: 60_000 });
  const sourceStats = srcPixels ? measure(srcPixels, width, height, { sampleTarget: 60_000 }) : null;
  self.postMessage({ id, histogram, stats, sourceStats });
};
