/**
 * Virtual Light Rig (2D-to-3D relighting) and DSLR Depth Bokeh panel powered by Depth Anything V2.
 */

import { useRef, useState } from 'react';
import { Aperture, LoaderCircle, Plus, Sun, Trash2 } from 'lucide-react';
import { defaultDepthBokeh, defaultRelight } from '@editmate/shared';
import { useEditor } from '../../state/EditorProvider.jsx';
import { Panel, cx } from '../../components/ui.jsx';

const LIGHT_PRESETS = [
  { label: 'Warm Sun', rgb: [255, 224, 178] },
  { label: 'Neon Cyan', rgb: [56, 232, 255] },
  { label: 'Magenta Rim', rgb: [255, 72, 176] },
];

export function RelightPanel() {
  const { relight, depthBokeh, depth, preview, commit, apply } = useEditor();
  const [selectedId, setSelectedId] = useState(null);
  const padRef = useRef(null);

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
    const next = {
      id: crypto.randomUUID(),
      label: preset.label,
      x: 0.5,
      y: 0.3,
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
    if (shouldCommit) commit('Move virtual light');
  };

  const removeLight = (id) => {
    const next = lights.filter((l) => l.id !== id);
    apply({ relight: { ...relight, lights: next, enabled: next.length > 0 } }, 'Remove virtual light');
  };

  const onPadDrag = (e, shouldCommit = false) => {
    if (!active || !padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    updateLight(active.id, { x, y }, shouldCommit);
  };

  return (
    <Panel className="scrollbar-none flex min-h-0 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[19px] font-bold tracking-tight">3D Relight &amp; Bokeh</h2>
          <p className="mt-0.5 text-[11px] text-white/45">Depth Anything V2 (~18 MB, runs locally)</p>
        </div>
        {(relight.enabled || depthBokeh.enabled) && (
          <button
            type="button"
            onClick={() => apply({ relight: defaultRelight(), depthBokeh: defaultDepthBokeh() }, 'Reset 3D Relight')}
            className="text-[11px] font-semibold text-white/50 hover:text-white"
          >
            Reset
          </button>
        )}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(l.id);
                      }}
                      style={{
                        left: `${l.x * 100}%`,
                        top: `${l.y * 100}%`,
                        backgroundColor: `rgb(${l.rgb.join(',')})`,
                      }}
                      className={cx(
                        'absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-lg transition-transform',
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
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white/80">{active.label}</span>
                    <button type="button" onClick={() => removeLight(active.id)} className="text-rec hover:underline">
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
                      className="h-1 flex-1 accent-white"
                    />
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
                      className="h-1 flex-1 accent-white"
                    />
                  </label>
                </div>
              </>
            )}
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between">
              <p className="label flex items-center gap-1.5">
                <Aperture className="size-3.5" />
                DSLR Depth Bokeh
              </p>
              <input
                type="checkbox"
                checked={depthBokeh.enabled}
                onChange={(e) => apply({ depthBokeh: { ...depthBokeh, enabled: e.target.checked } }, 'Toggle depth bokeh')}
                className="accent-accent"
              />
            </div>
            <label className="flex items-center gap-2 text-[11px]">
              <span className="w-14 text-white/55">Blur</span>
              <input
                type="range"
                min={0}
                max={100}
                value={depthBokeh.blur}
                onChange={(e) => preview({ depthBokeh: { ...depthBokeh, enabled: true, blur: Number(e.target.value) } })}
                onPointerUp={() => commit('Depth bokeh blur')}
                className="h-1 flex-1 accent-white"
              />
            </label>
            <label className="flex items-center gap-2 text-[11px]">
              <span className="w-14 text-white/55">Focus</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((depthBokeh.focusDepth ?? 0.5) * 100)}
                onChange={(e) => preview({ depthBokeh: { ...depthBokeh, enabled: true, focusDepth: Number(e.target.value) / 100 } })}
                onPointerUp={() => commit('Depth bokeh focus')}
                className="h-1 flex-1 accent-white"
              />
            </label>
          </div>
        </>
      )}
    </Panel>
  );
}
