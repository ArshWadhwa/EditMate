import test from 'node:test';
import assert from 'node:assert/strict';
import { extractStyleDna } from '../src/engine/styleDna.js';

test('extractStyleDna produces valid 256-entry curve and finite color transfer', () => {
  const w = 16;
  const h = 16;
  const src = new Uint8ClampedArray(w * h * 4);
  const ref = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = (i * 255) / (w * h - 1);
    src[i * 4] = v;
    src[i * 4 + 1] = v;
    src[i * 4 + 2] = v;
    src[i * 4 + 3] = 255;

    ref[i * 4] = Math.min(255, v * 1.1 + 10);
    ref[i * 4 + 1] = v;
    ref[i * 4 + 2] = Math.max(0, v * 0.9);
    ref[i * 4 + 3] = 255;
  }

  const dna = extractStyleDna(src, ref, w, h);
  assert.equal(dna.curve.length, 256);
  assert.equal(dna.scale.length, 3);
  assert.equal(dna.shift.length, 3);
  assert.ok(dna.scale.every(Number.isFinite));
  assert.ok(dna.shift.every(Number.isFinite));
});
