/**
 * Shared defaults and math helpers for curves, HSL mixer, color wheels, relight, and Style-DNA.
 */

export const CURVE_CHANNELS = ['luma', 'r', 'g', 'b'];

export const HSL_CHANNELS = [
  { key: 'red', label: 'Red', hue: 0, swatch: '#ef4444' },
  { key: 'orange', label: 'Orange', hue: 30, swatch: '#f97316' },
  { key: 'yellow', label: 'Yellow', hue: 60, swatch: '#eab308' },
  { key: 'green', label: 'Green', hue: 120, swatch: '#22c55e' },
  { key: 'aqua', label: 'Aqua', hue: 180, swatch: '#06b6d4' },
  { key: 'blue', label: 'Blue', hue: 240, swatch: '#3b82f6' },
  { key: 'purple', label: 'Purple', hue: 275, swatch: '#a855f7' },
  { key: 'magenta', label: 'Magenta', hue: 315, swatch: '#ec4899' },
];

export const WHEEL_ZONES = ['shadows', 'midtones', 'highlights'];

export function defaultCurves() {
  return {
    luma: [[0, 0], [1, 1]],
    r: [[0, 0], [1, 1]],
    g: [[0, 0], [1, 1]],
    b: [[0, 0], [1, 1]],
  };
}

export function defaultHsl() {
  return Object.fromEntries(HSL_CHANNELS.map(({ key }) => [key, { h: 0, s: 0, l: 0 }]));
}

export function defaultWheels() {
  return {
    shadows: { r: 0, g: 0, b: 0, luma: 0 },
    midtones: { r: 0, g: 0, b: 0, luma: 0 },
    highlights: { r: 0, g: 0, b: 0, luma: 0 },
  };
}

export function defaultRelight() {
  return { enabled: false, ambient: 0, lights: [] };
}

export function defaultDepthBokeh() {
  return { enabled: false, focusDepth: 0.5, blur: 0, range: 0.25 };
}

export function isDefaultCurves(curves) {
  if (!curves) return true;
  return CURVE_CHANNELS.every((ch) => {
    const pts = curves[ch];
    return !pts || (pts.length === 2 && pts[0][0] === 0 && pts[0][1] === 0 && pts[1][0] === 1 && pts[1][1] === 1);
  });
}

export function isDefaultHsl(hsl) {
  if (!hsl) return true;
  return HSL_CHANNELS.every(({ key }) => {
    const c = hsl[key];
    return !c || (!c.h && !c.s && !c.l);
  });
}

export function isDefaultWheels(wheels) {
  if (!wheels) return true;
  return WHEEL_ZONES.every((z) => {
    const w = wheels[z];
    return !w || (!w.r && !w.g && !w.b && !w.luma);
  });
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Evaluate a 256-entry LUT from sorted [x, y] control points in [0, 1] using
 * monotone cubic Hermite interpolation so curves stay smooth without overshoot.
 */
export function buildCurveLut(points) {
  const lut = new Uint8ClampedArray(256);
  const pts = [...(points?.length ? points : [[0, 0], [1, 1]])].sort((a, b) => a[0] - b[0]);

  if (pts.length < 2) {
    const y = Math.round(clamp01(pts[0]?.[1] ?? 0) * 255);
    lut.fill(y);
    return lut;
  }

  const n = pts.length;
  const dx = new Array(n - 1);
  const dy = new Array(n - 1);
  const m = new Array(n).fill(0);

  for (let i = 0; i < n - 1; i++) {
    dx[i] = Math.max(1e-5, pts[i + 1][0] - pts[i][0]);
    dy[i] = (pts[i + 1][1] - pts[i][1]) / dx[i];
  }

  m[0] = dy[0];
  m[n - 1] = dy[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = dy[i - 1] * dy[i] <= 0 ? 0 : (dy[i - 1] + dy[i]) * 0.5;
  }

  // Fritsch-Carlson monotonicity clamp
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(dy[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / dy[i];
      const b = m[i + 1] / dy[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * dy[i];
        m[i + 1] = t * b * dy[i];
      }
    }
  }

  let seg = 0;
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    if (x <= pts[0][0]) {
      lut[i] = Math.round(clamp01(pts[0][1]) * 255);
      continue;
    }
    if (x >= pts[n - 1][0]) {
      lut[i] = Math.round(clamp01(pts[n - 1][1]) * 255);
      continue;
    }
    while (seg < n - 2 && x > pts[seg + 1][0]) seg++;
    const h = dx[seg];
    const t = (x - pts[seg][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const y = h00 * pts[seg][1] + h10 * h * m[seg] + h01 * pts[seg + 1][1] + h11 * h * m[seg + 1];
    lut[i] = Math.round(clamp01(y) * 255);
  }
  return lut;
}
