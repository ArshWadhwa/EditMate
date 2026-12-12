/**
 * WebGL2 GPU fragment-shader renderer for 60fps real-time adjustments,
 * tone curves, HSL mixer, color wheels, Style-DNA, relighting, and depth bokeh.
 */

import { HSL_CHANNELS, buildCurveLut, isDefaultCurves, isDefaultHsl, isDefaultWheels } from '@editmate/shared';
import { buildChannelLuts } from './pipeline.js';

const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;

uniform sampler2D u_image;
uniform sampler2D u_lut;     // 256x2 RGBA: row 0 = base+channel curves, row 1 = Style-DNA curve
uniform sampler2D u_depth;
uniform sampler2D u_mask;

uniform vec2 u_size;
uniform int u_hasDepth;
uniform int u_hasMask;

// Basic adjustments
uniform float u_sat;
uniform float u_vibrance;
uniform float u_vignette;
uniform float u_grain;
uniform float u_grainCell;

// HSL (8 bands: hue shift [-0.5..0.5], sat [-1..1], lum [-1..1])
uniform int u_useHsl;
uniform vec3 u_hsl[8];

// 3-way color wheels (r, g, b, luma)
uniform int u_useWheels;
uniform vec4 u_wheelShad;
uniform vec4 u_wheelMid;
uniform vec4 u_wheelHigh;

// Style-DNA
uniform float u_dnaIntensity;
uniform float u_dnaProtectSkin;
uniform vec3 u_dnaScale;
uniform vec3 u_dnaShift;
uniform float u_dnaGrain;

// Virtual Light Rig (up to 3 lights)
uniform int u_relightOn;
uniform float u_ambient;
uniform int u_lightCount;
uniform vec3 u_lightPos[3];   // x, y in [0..1], z in [0.05..1.5]
uniform vec3 u_lightColor[3]; // rgb * intensity
uniform float u_lightRadius[3];

// Depth Bokeh
uniform int u_bokehOn;
uniform float u_focusDepth;
uniform float u_bokehBlur;
uniform float u_bokehRange;

in vec2 v_uv;
out vec4 fragColor;

float hashNoise(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z) * 2.0 - 1.0;
}

vec3 rgb2hsl(vec3 c) {
  float mx = max(max(c.r, c.g), c.b);
  float mn = min(min(c.r, c.g), c.b);
  float l = (mx + mn) * 0.5;
  float d = mx - mn;
  if (d < 1e-5) return vec3(0.0, 0.0, l);
  float s = l > 0.5 ? d / (2.0 - mx - mn) : d / (mx + mn);
  float h = mx == c.r ? (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0)
          : mx == c.g ? (c.b - c.r) / d + 2.0
                      : (c.r - c.g) / d + 4.0;
  return vec3(h / 6.0, s, l);
}

float hue2rgb(float p, float q, float t) {
  if (t < 0.0) t += 1.0;
  if (t > 1.0) t -= 1.0;
  if (t < 1.0 / 6.0) return p + (q - p) * 6.0 * t;
  if (t < 0.5) return q;
  if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
  return p;
}

vec3 hsl2rgb(vec3 hsl) {
  if (hsl.y < 1e-5) return vec3(hsl.z);
  float q = hsl.z < 0.5 ? hsl.z * (1.0 + hsl.y) : hsl.z + hsl.y - hsl.z * hsl.y;
  float p = 2.0 * hsl.z - q;
  return vec3(
    hue2rgb(p, q, hsl.x + 1.0 / 3.0),
    hue2rgb(p, q, hsl.x),
    hue2rgb(p, q, hsl.x - 1.0 / 3.0)
  );
}

vec3 sampleBokeh(vec2 uv) {
  if (u_bokehOn == 0 || u_hasDepth == 0 || u_bokehBlur <= 0.01) {
    return texture(u_image, uv).rgb;
  }
  float d = texture(u_depth, uv).r;
  float coc = smoothstep(u_bokehRange, 1.0, abs(d - u_focusDepth)) * u_bokehBlur;
  if (coc < 0.5) return texture(u_image, uv).rgb;

  vec2 texel = coc / u_size;
  vec3 acc = vec3(0.0);
  float total = 0.0;
  // 12-tap Vogel disk
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float r = sqrt((fi + 0.5) / 12.0);
    float a = fi * 2.3999632;
    vec2 suv = clamp(uv + vec2(cos(a), sin(a)) * r * texel, 0.0, 1.0);
    float sd = texture(u_depth, suv).r;
    float w = sd <= d + 0.08 ? 1.0 : 0.25;
    acc += texture(u_image, suv).rgb * w;
    total += w;
  }
  return acc / max(total, 1e-4);
}

void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec4 baseTex = texture(u_image, uv);
  vec3 c = sampleBokeh(uv);

  // 1. LUT: tone curve + warmth/tint + RGB/luma curves
  c.r = texture(u_lut, vec2(c.r, 0.25)).r;
  c.g = texture(u_lut, vec2(c.g, 0.25)).g;
  c.b = texture(u_lut, vec2(c.b, 0.25)).b;

  // 2. Saturation & vibrance
  if (abs(u_sat - 1.0) > 0.001 || abs(u_vibrance) > 0.001) {
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float mx = max(max(c.r, c.g), c.b);
    float mn = min(min(c.r, c.g), c.b);
    float chroma = mx - mn;
    float factor = u_sat * (1.0 + u_vibrance * (1.0 - chroma) * (1.0 - chroma));
    c = clamp(mix(vec3(lum), c, factor), 0.0, 1.0);
  }

  // 3. 8-channel HSL mixer
  if (u_useHsl == 1) {
    vec3 hsl = rgb2hsl(c);
    if (hsl.y > 0.01) {
      float centers[8] = float[8](0.0, 0.0833, 0.1667, 0.3333, 0.5, 0.6667, 0.7639, 0.875);
      float dh = 0.0;
      float ds = 0.0;
      float dl = 0.0;
      for (int i = 0; i < 8; i++) {
        float dist = abs(hsl.x - centers[i]);
        dist = min(dist, 1.0 - dist);
        float w = max(0.0, 1.0 - dist * 7.5);
        dh += w * u_hsl[i].x;
        ds += w * u_hsl[i].y;
        dl += w * u_hsl[i].z;
      }
      hsl.x = fract(hsl.x + dh);
      hsl.y = clamp(hsl.y * (1.0 + ds), 0.0, 1.0);
      hsl.z = clamp(hsl.z + dl * 0.35 * hsl.y, 0.0, 1.0);
      c = hsl2rgb(hsl);
    }
  }

  // 4. 3-way color wheels
  if (u_useWheels == 1) {
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float wS = 1.0 - smoothstep(0.0, 0.5, lum);
    float wH = smoothstep(0.5, 1.0, lum);
    float wM = max(0.0, 1.0 - wS - wH);
    vec3 tintShift = wS * (u_wheelShad.rgb + u_wheelShad.a)
                   + wM * (u_wheelMid.rgb  + u_wheelMid.a)
                   + wH * (u_wheelHigh.rgb + u_wheelHigh.a);
    c = clamp(c + tintShift * 0.35, 0.0, 1.0);
  }

  // 5. Style-DNA transfer
  if (u_dnaIntensity > 0.001) {
    vec3 graded = vec3(
      texture(u_lut, vec2(c.r, 0.75)).r,
      texture(u_lut, vec2(c.g, 0.75)).g,
      texture(u_lut, vec2(c.b, 0.75)).b
    );
    graded = clamp(graded * u_dnaScale + u_dnaShift, 0.0, 1.0);
    float blend = u_dnaIntensity;
    if (u_dnaProtectSkin > 0.01) {
      vec3 hsl = rgb2hsl(c);
      float skinHue = 1.0 - smoothstep(0.02, 0.12, abs(hsl.x - 0.065));
      float skinSat = smoothstep(0.08, 0.25, hsl.y) * (1.0 - smoothstep(0.65, 0.9, hsl.y));
      blend *= 1.0 - u_dnaProtectSkin * 0.7 * skinHue * skinSat;
    }
    c = mix(c, graded, blend);
  }

  // 6. Virtual Light Rig (2D-to-3D Relighting)
  if (u_relightOn == 1 && u_hasDepth == 1) {
    vec2 px = 2.0 / u_size;
    float dC = texture(u_depth, uv).r;
    float dX = texture(u_depth, clamp(uv + vec2(px.x, 0.0), 0.0, 1.0)).r - dC;
    float dY = texture(u_depth, clamp(uv + vec2(0.0, px.y), 0.0, 1.0)).r - dC;
    vec3 N = normalize(vec3(-dX * 6.0, -dY * 6.0, 0.22));
    float mask = u_hasMask == 1 ? texture(u_mask, uv).a : 1.0;
    vec3 lit = c * (1.0 + u_ambient);

    for (int i = 0; i < 3; i++) {
      if (i >= u_lightCount) break;
      vec3 pos = u_lightPos[i];
      vec3 delta = vec3(pos.x - uv.x, pos.y - uv.y, pos.z - dC);
      float dist = length(delta.xy);
      float atten = 1.0 - smoothstep(0.0, max(0.05, u_lightRadius[i]), dist);
      vec3 L = normalize(delta);
      float diff = max(dot(N, L), 0.0);
      float rim = pow(1.0 - max(N.z, 0.0), 2.0) * mask;
      lit += c * u_lightColor[i] * atten * (diff * 0.9 + rim * 0.65);
    }
    c = clamp(lit, 0.0, 1.0);
  }

  // 7. Vignette
  if (u_vignette > 0.001) {
    vec2 centered = uv * 2.0 - 1.0;
    float d = sqrt(dot(centered, centered) * 0.5);
    c *= 1.0 - u_vignette * 0.8 * smoothstep(0.3, 1.0, d);
  }

  // 8. Film grain (adjustment + Style-DNA)
  float totalGrain = u_grain + u_dnaGrain * u_dnaIntensity;
  if (totalGrain > 0.001) {
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float weight = 0.35 + 2.6 * lum * (1.0 - lum);
    vec2 cell = floor((uv * u_size) / max(1.0, u_grainCell));
    c = clamp(c + hashNoise(cell) * (totalGrain * 0.18) * weight, 0.0, 1.0);
  }

  fragColor = vec4(c, baseTex.a);
}`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Shader error: ${log}`);
  }
  return s;
}

function createProgram(gl) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`Program link error: ${gl.getProgramInfoLog(prog)}`);
  }
  return prog;
}

function makeTexture(gl, unit) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

export class WebGL2Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.canvas = canvas;
    this.gl = gl;
    this.lost = false;
    this.prog = createProgram(gl);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.texImage = makeTexture(gl, 0);
    this.texLut = makeTexture(gl, 1);
    this.texDepth = makeTexture(gl, 2);
    this.texMask = makeTexture(gl, 3);
    this.lastBase = null;
    this.lastDepth = null;
    this.lastMask = null;
    this.lutBytes = new Uint8Array(256 * 2 * 4);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
  }

  uploadTexture(unit, tex, source) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  render(base, doc, { depthCanvas = null, maskCanvas = null } = {}) {
    if (this.lost) return false;
    const { gl, canvas } = this;
    const { width, height } = base;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    if (this.lastBase !== base) {
      this.uploadTexture(0, this.texImage, base);
      this.lastBase = base;
    }
    if (depthCanvas && this.lastDepth !== depthCanvas) {
      this.uploadTexture(2, this.texDepth, depthCanvas);
      this.lastDepth = depthCanvas;
    }
    if (maskCanvas && this.lastMask !== maskCanvas) {
      this.uploadTexture(3, this.texMask, maskCanvas);
      this.lastMask = maskCanvas;
    }

    // Build combined 256x2 RGBA LUT (row 0: basic + curves, row 1: styleDna curve)
    const [lutR, lutG, lutB] = buildChannelLuts(doc.adjustments);
    const useCurves = !isDefaultCurves(doc.curves);
    const cLuma = useCurves ? buildCurveLut(doc.curves.luma) : null;
    const cR = useCurves ? buildCurveLut(doc.curves.r) : null;
    const cG = useCurves ? buildCurveLut(doc.curves.g) : null;
    const cB = useCurves ? buildCurveLut(doc.curves.b) : null;
    const dnaCurve = doc.styleDna?.curve;

    for (let i = 0; i < 256; i++) {
      const r0 = useCurves ? cLuma[cR[lutR[i]]] : lutR[i];
      const g0 = useCurves ? cLuma[cG[lutG[i]]] : lutG[i];
      const b0 = useCurves ? cLuma[cB[lutB[i]]] : lutB[i];
      const o0 = i * 4;
      this.lutBytes[o0] = r0;
      this.lutBytes[o0 + 1] = g0;
      this.lutBytes[o0 + 2] = b0;
      this.lutBytes[o0 + 3] = 255;

      const o1 = (256 + i) * 4;
      this.lutBytes[o1] = dnaCurve ? dnaCurve[i] : i;
      this.lutBytes[o1 + 1] = dnaCurve ? dnaCurve[i] : i;
      this.lutBytes[o1 + 2] = dnaCurve ? dnaCurve[i] : i;
      this.lutBytes[o1 + 3] = 255;
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texLut);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.lutBytes);

    gl.viewport(0, 0, width, height);
    gl.useProgram(this.prog);

    const u = (name) => gl.getUniformLocation(this.prog, name);
    gl.uniform1i(u('u_image'), 0);
    gl.uniform1i(u('u_lut'), 1);
    gl.uniform1i(u('u_depth'), 2);
    gl.uniform1i(u('u_mask'), 3);
    gl.uniform2f(u('u_size'), width, height);
    gl.uniform1i(u('u_hasDepth'), depthCanvas ? 1 : 0);
    gl.uniform1i(u('u_hasMask'), maskCanvas ? 1 : 0);

    const adj = doc.adjustments;
    gl.uniform1f(u('u_sat'), 1 + adj.saturation / 100);
    gl.uniform1f(u('u_vibrance'), adj.vibrance / 100);
    gl.uniform1f(u('u_vignette'), adj.vignette / 100);
    gl.uniform1f(u('u_grain'), adj.grain / 100);
    gl.uniform1f(u('u_grainCell'), Math.max(1, Math.round(width / 1600)));

    const useHsl = !isDefaultHsl(doc.hsl);
    gl.uniform1i(u('u_useHsl'), useHsl ? 1 : 0);
    if (useHsl) {
      const vec = new Float32Array(24);
      HSL_CHANNELS.forEach(({ key }, idx) => {
        const ch = doc.hsl[key] ?? { h: 0, s: 0, l: 0 };
        vec[idx * 3] = ch.h / 200;
        vec[idx * 3 + 1] = ch.s / 100;
        vec[idx * 3 + 2] = ch.l / 100;
      });
      gl.uniform3fv(u('u_hsl'), vec);
    }

    const useWheels = !isDefaultWheels(doc.wheels);
    gl.uniform1i(u('u_useWheels'), useWheels ? 1 : 0);
    if (useWheels) {
      const { shadows: s, midtones: m, highlights: h } = doc.wheels;
      gl.uniform4f(u('u_wheelShad'), s.r / 100, s.g / 100, s.b / 100, s.luma / 100);
      gl.uniform4f(u('u_wheelMid'), m.r / 100, m.g / 100, m.b / 100, m.luma / 100);
      gl.uniform4f(u('u_wheelHigh'), h.r / 100, h.g / 100, h.b / 100, h.luma / 100);
    }

    const dna = doc.styleDna;
    gl.uniform1f(u('u_dnaIntensity'), dna?.intensity ?? 0);
    gl.uniform1f(u('u_dnaProtectSkin'), dna?.protectSkin ? 1 : 0);
    gl.uniform3fv(u('u_dnaScale'), dna?.scale ?? [1, 1, 1]);
    gl.uniform3fv(u('u_dnaShift'), dna?.shift ?? [0, 0, 0]);
    gl.uniform1f(u('u_dnaGrain'), dna?.grain ?? 0);

    const relight = doc.relight;
    gl.uniform1i(u('u_relightOn'), relight?.enabled ? 1 : 0);
    gl.uniform1f(u('u_ambient'), (relight?.ambient ?? 0) / 100);
    const lights = (relight?.lights ?? []).slice(0, 3);
    gl.uniform1i(u('u_lightCount'), lights.length);
    const lPos = new Float32Array(9);
    const lCol = new Float32Array(9);
    const lRad = new Float32Array(3);
    lights.forEach((lt, idx) => {
      lPos[idx * 3] = lt.x;
      lPos[idx * 3 + 1] = lt.y;
      lPos[idx * 3 + 2] = lt.z ?? 0.5;
      const inten = (lt.intensity ?? 70) / 100;
      lCol[idx * 3] = ((lt.rgb?.[0] ?? 255) / 255) * inten;
      lCol[idx * 3 + 1] = ((lt.rgb?.[1] ?? 220) / 255) * inten;
      lCol[idx * 3 + 2] = ((lt.rgb?.[2] ?? 180) / 255) * inten;
      lRad[idx] = lt.radius ?? 0.65;
    });
    gl.uniform3fv(u('u_lightPos'), lPos);
    gl.uniform3fv(u('u_lightColor'), lCol);
    gl.uniform1fv(u('u_lightRadius'), lRad);

    const bokeh = doc.depthBokeh;
    gl.uniform1i(u('u_bokehOn'), bokeh?.enabled ? 1 : 0);
    gl.uniform1f(u('u_focusDepth'), bokeh?.focusDepth ?? 0.5);
    gl.uniform1f(u('u_bokehBlur'), (bokeh?.blur ?? 0) * 0.22);
    gl.uniform1f(u('u_bokehRange'), bokeh?.range ?? 0.2);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
