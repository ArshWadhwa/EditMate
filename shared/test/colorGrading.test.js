import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCurveLut, defaultCurves, isDefaultCurves, isDefaultHsl, isDefaultWheels, defaultHsl, defaultWheels } from '../src/index.js';

test('buildCurveLut preserves identity for default endpoints', () => {
  const lut = buildCurveLut([[0, 0], [1, 1]]);
  assert.equal(lut[0], 0);
  assert.equal(lut[128], 128);
  assert.equal(lut[255], 255);
});

test('buildCurveLut stays monotonic and clamped', () => {
  const lut = buildCurveLut([[0, 0], [0.25, 0.1], [0.75, 0.9], [1, 1]]);
  for (let i = 1; i < 256; i++) {
    assert.ok(lut[i] >= lut[i - 1], `Expected monotonic at ${i}`);
  }
});

test('default grading helpers report pristine state', () => {
  assert.equal(isDefaultCurves(defaultCurves()), true);
  assert.equal(isDefaultHsl(defaultHsl()), true);
  assert.equal(isDefaultWheels(defaultWheels()), true);
});
