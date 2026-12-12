/**
 * Pro color grading controls: interactive Tone Curves, 8-channel HSL Mixer, and 3-way Color Wheels.
 */

import { useRef, useState } from 'react';
import {
  CURVE_CHANNELS,
  HSL_CHANNELS,
  WHEEL_ZONES,
  buildCurveLut,
  defaultCurves,
  defaultHsl,
  defaultWheels,
} from '@editmate/shared';
import { useEditor } from '../../state/EditorProvider.jsx';
import { cx } from '../../components/ui.jsx';

const CHANNEL_STYLE = {
  luma: { label: 'RGB', color: '#ffffff' },
  r: { label: 'Red', color: '#f87171' },
  g: { label: 'Green', color: '#4ade80' },
  b: { label: 'Blue', color: '#60a5fa' },
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function ToneCurveEditor({ points, color, onChange, onCommit }) {
  const svgRef = useRef(null);
  const [dragIdx, setDragIdx] = useState(null);

  const lut = buildCurveLut(points);
  const path = Array.from({ length: 65 }, (_, i) => {
    const idx = Math.min(255, i * 4);
    const x = (idx / 255) * 100;
    const y = 100 - (lut[idx] / 255) * 100;
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  const toCoords = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    return [
      clamp01((e.clientX - rect.left) / rect.width),
      clamp01(1 - (e.clientY - rect.top) / rect.height),
    ];
  };

  const onPointerDown = (e) => {
    const [x, y] = toCoords(e);
    const hit = points.findIndex(([px, py]) => Math.hypot(px - x, py - y) < 0.06);
    if (hit !== -1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragIdx(hit);
      return;
    }
    const next = [...points, [x, y]].sort((a, b) => a[0] - b[0]);
    onChange(next);
    setDragIdx(next.findIndex(([px, py]) => px === x && py === y));
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (dragIdx === null) return;
    const [x, y] = toCoords(e);
    const next = points.map((pt, i) => {
      if (i !== dragIdx) return pt;
      if (i === 0) return [0, y];
      if (i === points.length - 1) return [1, y];
      const minX = points[i - 1][0] + 0.02;
      const maxX = points[i + 1][0] - 0.02;
      return [Math.max(minX, Math.min(maxX, x)), y];
    });
    onChange(next);
  };

  const onPointerUp = () => {
    if (dragIdx !== null) {
      setDragIdx(null);
      onCommit();
    }
  };

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 100 100"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      className="hairline aspect-square w-full max-h-[175px] cursor-crosshair touch-none rounded-xl bg-ink-950"
    >
      {[25, 50, 75].map((g) => (
        <g key={g} stroke="rgba(255,255,255,0.06)" strokeWidth="0.5">
          <line x1={g} y1={0} x2={g} y2={100} />
          <line x1={0} y1={g} x2={100} y2={g} />
        </g>
      ))}
      <line x1="0" y1="100" x2="100" y2="0" stroke="rgba(255,255,255,0.12)" strokeWidth="0.6" strokeDasharray="2 2" />
      <path d={path} fill="none" stroke={color} strokeWidth="1.8" />
      {points.map(([px, py], idx) => (
        <circle
          key={idx}
          cx={px * 100}
          cy={(1 - py) * 100}
          r={dragIdx === idx ? 3.4 : 2.6}
          fill={color}
          stroke="#0b0d10"
          strokeWidth="1"
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (idx > 0 && idx < points.length - 1) {
              onChange(points.filter((_, i) => i !== idx));
              onCommit();
            }
          }}
        />
      ))}
    </svg>
  );
}

function MiniSlider({ label, value, min = -100, max = 100, onChange, onCommit }) {
  return (
    <label className="flex items-center gap-2 text-[11px]">
      <span className="w-12 shrink-0 text-white/60">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
        className="h-1 flex-1 accent-white"
      />
      <span className="num w-7 text-right text-white/50">{value}</span>
    </label>
  );
}

export function ColorGradingPanel() {
  const { curves, hsl, wheels, preview, commit, apply } = useEditor();
  const [tab, setTab] = useState('curves');
  const [curveChannel, setCurveChannel] = useState('luma');
  const [hslBand, setHslBand] = useState('red');
  const [wheelZone, setWheelZone] = useState('midtones');

  const activeBand = hsl[hslBand] ?? { h: 0, s: 0, l: 0 };
  const activeWheel = wheels[wheelZone] ?? { r: 0, g: 0, b: 0, luma: 0 };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex gap-1 rounded-xl bg-ink-950 p-1 text-[11px] font-bold">
        {[
          { key: 'curves', label: 'Curves' },
          { key: 'hsl', label: 'HSL' },
          { key: 'wheels', label: 'Wheels' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cx(
              'flex-1 rounded-lg py-1 transition',
              tab === t.key ? 'bg-ink-700 text-white' : 'text-white/45 hover:text-white',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'curves' && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex gap-1">
              {CURVE_CHANNELS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setCurveChannel(ch)}
                  className={cx(
                    'rounded-md px-2 py-0.5 text-[10px] font-bold transition',
                    curveChannel === ch ? 'bg-white/15 text-white' : 'text-white/45 hover:text-white',
                  )}
                >
                  {CHANNEL_STYLE[ch].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => apply({ curves: defaultCurves() }, 'Reset curves')}
              className="text-[10px] font-semibold text-white/45 hover:text-white"
            >
              Reset
            </button>
          </div>
          <ToneCurveEditor
            points={curves[curveChannel]}
            color={CHANNEL_STYLE[curveChannel].color}
            onChange={(pts) => preview({ curves: { [curveChannel]: pts } })}
            onCommit={() => commit('Tone curve')}
          />
          <p className="text-[10px] text-white/35">Click to add points · Double-click point to remove</p>
        </div>
      )}

      {tab === 'hsl' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap gap-1.5">
              {HSL_CHANNELS.map((ch) => (
                <button
                  key={ch.key}
                  type="button"
                  title={ch.label}
                  onClick={() => setHslBand(ch.key)}
                  className={cx(
                    'size-5 rounded-full transition ring-offset-2 ring-offset-ink-900',
                    hslBand === ch.key ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100',
                  )}
                  style={{ backgroundColor: ch.swatch }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => apply({ hsl: defaultHsl() }, 'Reset HSL')}
              className="text-[10px] font-semibold text-white/45 hover:text-white"
            >
              Reset
            </button>
          </div>
          <div className="space-y-2.5 pt-1">
            <MiniSlider
              label="Hue"
              value={activeBand.h}
              onChange={(h) => preview({ hsl: { [hslBand]: { ...activeBand, h } } })}
              onCommit={() => commit(`HSL ${hslBand}`)}
            />
            <MiniSlider
              label="Sat"
              value={activeBand.s}
              onChange={(s) => preview({ hsl: { [hslBand]: { ...activeBand, s } } })}
              onCommit={() => commit(`HSL ${hslBand}`)}
            />
            <MiniSlider
              label="Lum"
              value={activeBand.l}
              onChange={(l) => preview({ hsl: { [hslBand]: { ...activeBand, l } } })}
              onCommit={() => commit(`HSL ${hslBand}`)}
            />
          </div>
        </div>
      )}

      {tab === 'wheels' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex gap-1">
              {WHEEL_ZONES.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setWheelZone(z)}
                  className={cx(
                    'rounded-md px-2 py-0.5 text-[10px] font-bold capitalize transition',
                    wheelZone === z ? 'bg-white/15 text-white' : 'text-white/45 hover:text-white',
                  )}
                >
                  {z}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => apply({ wheels: defaultWheels() }, 'Reset color wheels')}
              className="text-[10px] font-semibold text-white/45 hover:text-white"
            >
              Reset
            </button>
          </div>
          <div className="space-y-2.5 pt-1">
            <MiniSlider
              label="Red"
              value={activeWheel.r}
              onChange={(r) => preview({ wheels: { [wheelZone]: { ...activeWheel, r } } })}
              onCommit={() => commit(`Color wheel ${wheelZone}`)}
            />
            <MiniSlider
              label="Green"
              value={activeWheel.g}
              onChange={(g) => preview({ wheels: { [wheelZone]: { ...activeWheel, g } } })}
              onCommit={() => commit(`Color wheel ${wheelZone}`)}
            />
            <MiniSlider
              label="Blue"
              value={activeWheel.b}
              onChange={(b) => preview({ wheels: { [wheelZone]: { ...activeWheel, b } } })}
              onCommit={() => commit(`Color wheel ${wheelZone}`)}
            />
            <MiniSlider
              label="Luma"
              value={activeWheel.luma}
              onChange={(luma) => preview({ wheels: { [wheelZone]: { ...activeWheel, luma } } })}
              onCommit={() => commit(`Color wheel ${wheelZone}`)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
