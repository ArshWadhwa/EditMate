/**
 * Virtual Light Rig (2D-to-3D relighting) panel powered by Depth Anything V2.
 */

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Eye, LoaderCircle, Plus, RotateCw, Sun, Trash2 } from 'lucide-react';
import { defaultRelight } from '@editmate/shared';
import { useEditor } from '../../state/EditorProvider.jsx';
import { Panel, cx } from '../../components/ui.jsx';

const LIGHT_PRESETS = [
  { label: 'Warm Sun', rgb: [255, 224, 178] },
  { label: 'Neon Cyan', rgb: [56, 232, 255] },
  { label: 'Magenta Rim', rgb: [255, 72, 176] },
];

const toHex = ([r, g, b]) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

export function RelightPanel() {
  const { relight, depth, ui, setUi, preview, commit, apply } = useEditor();
  const [selectedId, setSelectedId] = useState(null);
  const padRef = useRef(null);

  useEffect(() => {
    return () => setUi((u) => (u.showDepth ? { ...u, showDepth: false } : u));
  }, [setUi]);

  const ready = depth.status === 'ready';
  const working = depth.status === 'working';
  const lights = relight.lights ?? [];
  const active = lights.find((l) => l.id === selectedId) ?? lights[0] ?? null;

  const ensureAndEnable = async () => {
    const map = await depth.ensureDepth();
    if (!map) return;
    if (!lights.length) {
      const first = { id: crypto.randomUUID(), label: 'Warm Sun', x: 0.28, y: 0.24, z: 0.65, rgb: [255, 224, 178], intensity: 75, radius: 0.7 };
      setSelectedId(first.id);
      apply({ relight: { ...relight, enabled: true, lights: [first] } }, 'Enable Virtual Light Rig');
    } else {
      apply({ relight: { ...relight, enabled: true } }, 'Enable Virtual Light Rig');
    }
  };

  const addLight = async (preset) => {
    const map = await depth.ensureDepth();
    if (!map || lights.length >= 3) return;
    const defaultPositions = [
      { x: 0.28, y: 0.24 },
      { x: 0.72, y: 0.28 },
      { x: 0.5, y: 0.68 },
    ];
    const pos = defaultPositions[lights.length] ?? { x: 0.5, y: 0.3 };
    const next = {
      id: crypto.randomUUID(),
      label: preset.label,
      x: pos.x,
      y: pos.y,
      z: 0.6,
      rgb: preset.rgb,
      intensity: 70,
      radius: 0.65,
    };
    setSelectedId(next.id);
    apply({ relight: { ...relight, enabled: true, lights: [...lights, next] } }, `Add ${preset.label}`);
  };

  const updateLight = (id, patch, shouldCommit = false) => {
    const next = lights.map((l) => (l.id === id ? { ...l, ...patch } : l));
    preview({ relight: { ...relight, lights: next } });
    if (shouldCommit) commit('Update virtual light');
  };

  const removeLight = (id) => {
    const next = lights.filter((l) => l.id !== id);
    if (selectedId === id) setSelectedId(next[0]?.id ?? null);
    apply({ relight: { ...relight, lights: next, enabled: next.length > 0 } }, 'Remove virtual light');
  };

  const onPadDrag = (e, shouldCommit = false, targetId = active?.id) => {
    if (!targetId || !padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    updateLight(targetId, { x, y }, shouldCommit);
  };

  const hasAnyRelightEdits = relight.enabled || lights.length > 0 || (relight.ambient ?? 0) !== 0;

  return (
    <Panel className="scrollbar-none flex min-h-0 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[19px] font-bold tracking-tight">3D Relight</h2>
          <p className="mt-0.5 text-[11px] text-white/45">Depth Anything V2 (~18 MB, runs locally)</p>
        </div>
        <div className="flex items-center gap-2">
          {ready && (
            <button
              type="button"
              onClick={() => setUi((u) => ({ ...u, showDepth: !u.showDepth }))}
              title="Preview depth map"
              aria-pressed={ui.showDepth}
              className={cx(
                'flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition',
                ui.showDepth ? 'bg-accent text-ink-950' : 'hairline bg-ink-800 text-white/70 hover:text-white',
              )}
            >
              <Eye className="size-3" />
              Depth
            </button>
          )}
          {hasAnyRelightEdits && (
            <button
              type="button"
              onClick={() => {
                setUi({ showDepth: false });
                apply({ relight: defaultRelight() }, 'Reset 3D Relight');
              }}
              className="text-[11px] font-semibold text-white/50 hover:text-white"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {!ready && (
        <button
          type="button"
          disabled={working}
          onClick={ensureAndEnable}
          className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white text-[13px] font-extrabold text-ink-950 transition hover:bg-white/90 disabled:opacity-70"
        >
          {working ? <LoaderCircle className="size-4 animate-spin" /> : <Sun className="size-4" />}
          {working ? `Estimating depth (${Math.round(depth.progress * 100)}%)…` : 'Compute 3D Depth Map'}
        </button>
      )}

      {depth.error && <p className="text-[11px] text-rec">{depth.error}</p>}

      {ready && depth.isFallback && (
        <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5 text-[11px] text-amber-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-300" />
            <span>AI depth model unavailable; using radial fallback depth.</span>
          </div>
          <button
            type="button"
            onClick={() => depth.retryDepth()}
            className="flex shrink-0 items-center gap-1 rounded-md bg-amber-300/20 px-2 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-300/30"
          >
            <RotateCw className="size-3" />
            Retry
          </button>
        </div>
      )}

      {ready && (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="label">Virtual Light Rig ({lights.length}/3)</p>
              <label className="flex items-center gap-1.5 text-[11px] text-white/60">
                <input
                  type="checkbox"
                  checked={relight.enabled}
                  onChange={(e) => apply({ relight: { ...relight, enabled: e.target.checked } }, 'Toggle relight')}
                  className="accent-accent"
                />
                Active
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {LIGHT_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  disabled={lights.length >= 3}
                  onClick={() => addLight(p)}
                  className="hairline flex items-center gap-1 rounded-lg bg-ink-800 px-2 py-1 text-[10px] font-bold hover:bg-ink-700 disabled:opacity-35"
                >
                  <Plus className="size-3" />
                  {p.label}
                </button>
              ))}
            </div>

            {lights.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {lights.map((l, idx) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedId(l.id)}
                    className={cx(
                      'flex items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] font-bold transition',
                      l.id === active?.id
                        ? 'bg-white text-ink-950'
                        : 'hairline bg-ink-900 text-white/75 hover:bg-ink-800',
                    )}
                  >
                    <span
                      className="size-2 rounded-full ring-1 ring-black/30"
                      style={{ backgroundColor: `rgb(${l.rgb.join(',')})` }}
                    />
                    <span>
                      {idx + 1}. {l.label}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {active && (
              <>
                <div
                  ref={padRef}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onPadDrag(e);
                  }}
                  onPointerMove={(e) => e.buttons === 1 && onPadDrag(e)}
                  onPointerUp={(e) => onPadDrag(e, true)}
                  className="hairline relative h-28 w-full cursor-crosshair touch-none overflow-hidden rounded-xl bg-ink-950"
                >
                  {lights.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onPointerDown={(e) => {
                        setSelectedId(l.id);
                        padRef.current?.setPointerCapture(e.pointerId);
                        onPadDrag(e, false, l.id);
                      }}
                      style={{
                        left: `${l.x * 100}%`,
                        top: `${l.y * 100}%`,
                        backgroundColor: `rgb(${l.rgb.join(',')})`,
                      }}
                      className={cx(
                        'absolute size-5 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full shadow-lg transition-transform active:cursor-grabbing',
                        l.id === active.id ? 'scale-125 ring-2 ring-white' : 'opacity-70',
                      )}
                      title={l.label}
                    />
                  ))}
                  <span className="pointer-events-none absolute bottom-1.5 left-2 text-[10px] text-white/35">
                    Drag light position
                  </span>
                </div>

                <div className="space-y-2 rounded-xl bg-ink-950/60 p-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label="Light color"
                        value={toHex(active.rgb ?? [255, 224, 178])}
                        onChange={(e) => updateLight(active.id, { rgb: fromHex(e.target.value) })}
                        onBlur={() => commit('Light color')}
                        className="size-5 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                      />
                      <span className="font-bold text-white/80">{active.label}</span>
                    </div>
                    <button type="button" onClick={() => removeLight(active.id)} className="text-rec hover:underline" aria-label="Remove light">
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <label className="flex items-center gap-2">
                    <span className="w-14 text-white/55">Intensity</span>
                    <input
                      type="range"
                      min={0}
                      max={150}
                      value={active.intensity}
                      onChange={(e) => updateLight(active.id, { intensity: Number(e.target.value) })}
                      onPointerUp={() => commit('Light intensity')}
                      onKeyUp={() => commit('Light intensity')}
                      className="h-1 flex-1 accent-white"
                    />
                    <span className="num w-8 text-right text-white/50">{active.intensity}</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="w-14 text-white/55">Depth Z</span>
                    <input
                      type="range"
                      min={5}
                      max={150}
                      value={Math.round((active.z ?? 0.6) * 100)}
                      onChange={(e) => updateLight(active.id, { z: Number(e.target.value) / 100 })}
                      onPointerUp={() => commit('Light depth')}
                      onKeyUp={() => commit('Light depth')}
                      className="h-1 flex-1 accent-white"
                    />
                    <span className="num w-8 text-right text-white/50">{Math.round((active.z ?? 0.6) * 100)}</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="w-14 text-white/55">Spread</span>
                    <input
                      type="range"
                      min={10}
                      max={150}
                      value={Math.round((active.radius ?? 0.65) * 100)}
                      onChange={(e) => updateLight(active.id, { radius: Number(e.target.value) / 100 })}
                      onPointerUp={() => commit('Light spread')}
                      onKeyUp={() => commit('Light spread')}
                      className="h-1 flex-1 accent-white"
                    />
                    <span className="num w-8 text-right text-white/50">{Math.round((active.radius ?? 0.65) * 100)}</span>
                  </label>
                </div>
              </>
            )}

            <label className="flex items-center gap-2 pt-1 text-[11px]">
              <span className="w-14 text-white/55">Ambient</span>
              <input
                type="range"
                min={-80}
                max={40}
                value={relight.ambient ?? 0}
                onChange={(e) => preview({ relight: { ...relight, enabled: true, ambient: Number(e.target.value) } })}
                onPointerUp={() => commit('Ambient light')}
                onKeyUp={() => commit('Ambient light')}
                className="h-1 flex-1 accent-white"
              />
              <span className="num w-8 text-right text-white/50">{relight.ambient ?? 0}</span>
            </label>
          </div>
        </>
      )}
    </Panel>
  );
}
