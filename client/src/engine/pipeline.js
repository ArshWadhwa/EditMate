/**
 * Pixel adjustment pipeline, tone curve mapping, and grain generator.
 */

import { HSL_CHANNELS, buildCurveLut, isDefaultCurves, isDefaultHsl, isDefaultWheels } from '@editmate/shared';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function toneCurve(v, { brightness, contrast, highlights, shadows, fade }) {
  if (brightness) v = Math.pow(v, Math.pow(2, -brightness * 0.009));

  if (contrast) {
    const k = Math.pow(2, contrast * 0.012);
    v = v < 0.5 ? 0.5 * Math.pow(2 * v, k) : 1 - 0.5 * Math.pow(2 * (1 - v), k);
  }

  if (shadows) v = clamp01(v + shadows * 0.0035 * 4 * v * (1 - v) * (1 - v));
  if (highlights) v = clamp01(v + highlights * 0.0035 * 4 * v * v * (1 - v));
  if (fade) v = fade * 0.0022 + v * (1 - fade * 0.0022);

  return clamp01(v);
}

export function buildChannelLuts(adj) {
  const gains = [1 + adj.warmth * 0.003, 1 - adj.tint * 0.0015, 1 - adj.warmth * 0.003];

  return gains.map((gain) => {
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) {
      lut[i] = Math.round(toneCurve(clamp01((i / 255) * gain), adj) * 255);
    }
    return lut;
  });
}

function noise(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h & 0xffff) + ((h >>> 16) & 0xffff)) / 65535 - 1;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export const grainCellSize = (width) => Math.max(1, Math.round(width / 1600));

export function applyAdjustments(src, dst, width, height, adj, extra = {}) {
  const [rawR, rawG, rawB] = buildChannelLuts(adj);
  let lutR = rawR;
  let lutG = rawG;
  let lutB = rawB;

  if (!isDefaultCurves(extra.curves)) {
    const cL = buildCurveLut(extra.curves.luma);
    const cR = buildCurveLut(extra.curves.r);
    const cG = buildCurveLut(extra.curves.g);
    const cB = buildCurveLut(extra.curves.b);
    lutR = new Uint8ClampedArray(256);
    lutG = new Uint8ClampedArray(256);
    lutB = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) {
      lutR[i] = cL[cR[rawR[i]]];
      lutG[i] = cL[cG[rawG[i]]];
      lutB[i] = cL[cB[rawB[i]]];
    }
  }

  const useWheels = !isDefaultWheels(extra.wheels);
  const useHsl = !isDefaultHsl(extra.hsl);
  const dna = extra.styleDna?.intensity > 0 ? extra.styleDna : null;
  const depthData = extra.depthData ?? null;
  const maskData = extra.maskData ?? null;
  const relight = depthData && extra.relight?.enabled && extra.relight.lights?.length ? extra.relight : null;

  const satFactor = 1 + adj.saturation / 100;
  const vibrance = adj.vibrance / 100;
  const doColor = adj.saturation !== 0 || vibrance !== 0;

  const vignette = adj.vignette / 100;
  const grain = adj.grain / 100;
  const cell = grainCellSize(width);
  const grainAmp = grain * 46;

  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const invCx = cx > 0 ? 1 / cx : 0;
  const invCy = cy > 0 ? 1 / cy : 0;

  for (let y = 0, i = 0; y < height; y++) {
    const dy = (y - cy) * invCy;
    const dy2 = dy * dy;
    const gy = (y / cell) | 0;

    for (let x = 0; x < width; x++, i += 4) {
      let r = lutR[src[i]];
      let g = lutG[src[i + 1]];
      let b = lutB[src[i + 2]];

      if (doColor) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        let factor = satFactor;
        if (vibrance) {
          const max = r > g ? (r > b ? r : b) : g > b ? g : b;
          const min = r < g ? (r < b ? r : b) : g < b ? g : b;
          const chroma = (max - min) / 255;
          factor *= 1 + vibrance * (1 - chroma) * (1 - chroma);
        }
        r = lum + (r - lum) * factor;
        g = lum + (g - lum) * factor;
        b = lum + (b - lum) * factor;
      }

      if (useWheels) {
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const wS = Math.max(0, 1 - lum * 2);
        const wH = Math.max(0, (lum - 0.5) * 2);
        const wM = Math.max(0, 1 - wS - wH);
        const { shadows: s, midtones: m, highlights: h } = extra.wheels;
        r += (wS * (s.r + s.luma) + wM * (m.r + m.luma) + wH * (h.r + h.luma)) * 0.8925;
        g += (wS * (s.g + s.luma) + wM * (m.g + m.luma) + wH * (h.g + h.luma)) * 0.8925;
        b += (wS * (s.b + s.luma) + wM * (m.b + m.luma) + wH * (h.b + h.luma)) * 0.8925;
      }

      if (useHsl) {
        const mx = Math.max(r, g, b) / 255;
        const mn = Math.min(r, g, b) / 255;
        const d = mx - mn;
        if (d > 0.01) {
          let h = mx === r / 255 ? (g - b) / (255 * d) + (g < b ? 6 : 0) : mx === g / 255 ? (b - r) / (255 * d) + 2 : (r - g) / (255 * d) + 4;
          h /= 6;
          for (const ch of HSL_CHANNELS) {
            const spec = extra.hsl[ch.key];
            if (!spec || (!spec.h && !spec.s && !spec.l)) continue;
            const c = ch.hue / 360;
            const dist = Math.min(Math.abs(h - c), 1 - Math.abs(h - c));
            const w = Math.max(0, 1 - dist * 7.5);
            if (w > 0) {
              const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
              const sFactor = 1 + (spec.s / 100) * w;
              r = lum + (r - lum) * sFactor + spec.l * 0.89 * w;
              g = lum + (g - lum) * sFactor + spec.l * 0.89 * w;
              b = lum + (b - lum) * sFactor + spec.l * 0.89 * w;
            }
          }
        }
      }

      if (dna) {
        const ri = clamp01(r / 255);
        const gi = clamp01(g / 255);
        const bi = clamp01(b / 255);
        const cr = dna.curve ? dna.curve[Math.round(ri * 255)] / 255 : ri;
        const cg = dna.curve ? dna.curve[Math.round(gi * 255)] / 255 : gi;
        const cb = dna.curve ? dna.curve[Math.round(bi * 255)] / 255 : bi;
        const gr = clamp01(cr * (dna.scale?.[0] ?? 1) + (dna.shift?.[0] ?? 0)) * 255;
        const gg = clamp01(cg * (dna.scale?.[1] ?? 1) + (dna.shift?.[1] ?? 0)) * 255;
        const gb = clamp01(cb * (dna.scale?.[2] ?? 1) + (dna.shift?.[2] ?? 0)) * 255;
        r = r + (gr - r) * dna.intensity;
        g = g + (gg - g) * dna.intensity;
        b = b + (gb - b) * dna.intensity;
      }

      if (relight) {
        const dC = depthData[i] / 255;
        const xL = Math.max(0, x - 3), xR = Math.min(width - 1, x + 3);
        const yT = Math.max(0, y - 3), yB = Math.min(height - 1, y + 3);
        const dX = (depthData[(y * width + xR) * 4] - depthData[(y * width + xL) * 4]) / 510;
        const dY = (depthData[(yB * width + x) * 4] - depthData[(yT * width + x) * 4]) / 510;
        let nx = -dX * 5, ny = -dY * 5, nz = 0.25;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;
        const mask = maskData ? maskData[i + 3] / 255 : 1;
        const amb = Math.max(0.05, 1 + (relight.ambient ?? 0) / 100);
        let lr = r * amb, lg = g * amb, lb = b * amb;
        const ux = x / Math.max(1, width - 1);
        const uy = y / Math.max(1, height - 1);
        const rim = Math.pow(1 - Math.max(nz, 0), 2) * mask;
        for (const lt of relight.lights.slice(0, 3)) {
          const dx = lt.x - ux;
          const dy = lt.y - uy;
          const dz = (lt.z ?? 0.5) - dC;
          const dist = Math.hypot(dx, dy);
          const atten = 1 - smoothstep(0, Math.max(0.05, lt.radius ?? 0.65), dist);
          const dLen = Math.hypot(dx, dy, dz) || 1;
          const diff = Math.max((nx * dx + ny * dy + nz * dz) / dLen, 0);
          const shade = atten * (diff * 0.9 + rim * 0.65);
          const inten = (lt.intensity ?? 70) / 100;
          lr += r * ((lt.rgb?.[0] ?? 255) / 255) * inten * shade;
          lg += g * ((lt.rgb?.[1] ?? 220) / 255) * inten * shade;
          lb += b * ((lt.rgb?.[2] ?? 180) / 255) * inten * shade;
        }
        r = lr;
        g = lg;
        b = lb;
      }

      if (vignette) {
        const dx = (x - cx) * invCx;
        const d = Math.sqrt((dx * dx + dy2) * 0.5);
        const shade = 1 - vignette * 0.8 * smoothstep(0.3, 1, d);
        r *= shade;
        g *= shade;
        b *= shade;
      }

      if (grain) {
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const weight = 0.35 + 2.6 * lum * (1 - lum);
        const n = noise((x / cell) | 0, gy) * grainAmp * weight;
        r += n;
        g += n;
        b += n;
      }

      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
      dst[i + 3] = src[i + 3];
    }
  }

  return dst;
}

export function computeHistogram(data, step = 2) {
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const l = new Uint32Array(256);
  const stride = step * 4;

  for (let i = 0; i < data.length; i += stride) {
    const R = data[i];
    const G = data[i + 1];
    const B = data[i + 2];
    r[R]++;
    g[G]++;
    b[B]++;
    l[(0.2126 * R + 0.7152 * G + 0.0722 * B + 0.5) | 0]++;
  }

  return { r, g, b, l };
}
