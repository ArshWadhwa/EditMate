/**
 * Dock interface displaying built-in and user-saved presets.
 */

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkPlus, LayoutGrid, LoaderCircle, Trash2 } from 'lucide-react';
import { ADJUSTMENT_KEYS } from '@editmate/shared';
import { useEditor } from '../../state/EditorProvider.jsx';
import { applyAdjustments } from '../../engine/pipeline.js';
import { readPixels } from '../../engine/geometry.js';
import { cx } from '../../components/ui.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { usePresets } from './PresetsProvider.jsx';

const sameAdjustments = (a, b) => ADJUSTMENT_KEYS.every((k) => a[k] === b[k]);

export const PresetThumb = memo(function PresetThumb({ source, adjustments, styleDna }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !source) return;
    canvas.width = source.width;
    canvas.height = source.height;
    const out = new ImageData(source.width, source.height);
    applyAdjustments(source.data, out.data, source.width, source.height, adjustments, { styleDna });
    canvas.getContext('2d').putImageData(out, 0, 0);
  }, [source, adjustments, styleDna]);
  return <canvas ref={ref} className="size-full object-cover" aria-hidden="true" />;
});

function PresetCard({ preset, source, active, onApply, onDelete }) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 2500);
    return () => clearTimeout(timer);
  }, [confirming]);

  return (
    <div className="group relative w-[124px] shrink-0">
      <button
        type="button"
        onClick={() => onApply(preset)}
        aria-pressed={active}
        className={cx(
          'block w-full overflow-hidden rounded-xl text-left ring-1 transition',
          active ? 'ring-2 ring-accent' : 'ring-white/10 hover:ring-white/40',
        )}
      >
        <div className="aspect-[4/3] bg-ink-800">
          <PresetThumb source={source} adjustments={preset.adjustments} styleDna={preset.styleDna} />
        </div>
        <div className="flex items-center gap-1.5 bg-ink-800 px-2.5 py-2">
          <span className="truncate text-[12px] font-semibold">{preset.name}</span>
          {preset.swatch?.length > 0 && (
            <span className="ml-auto flex shrink-0 -space-x-1">
              {preset.swatch.slice(0, 3).map((c) => (
                <span key={c} className="size-2.5 rounded-full ring-1 ring-ink-800" style={{ background: c }} />
              ))}
            </span>
          )}
        </div>
      </button>
      {onDelete && (
        <button
          type="button"
          onClick={() => (confirming ? onDelete(preset.id) : setConfirming(true))}
          aria-label={confirming ? `Confirm deleting ${preset.name}` : `Delete ${preset.name}`}
          className={cx(
            'glass absolute top-1.5 right-1.5 flex h-6 items-center gap-1 rounded-full px-1.5 text-[10px] font-bold transition-opacity',
            confirming ? 'text-rec opacity-100' : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100',
          )}
        >
          <Trash2 className="size-3" />
          {confirming && 'Delete?'}
        </button>
      )}
    </div>
  );
}

export function PresetsDock({ onSavePreset }) {
  const { thumbnail, adjustments, apply, adjustmentsPristine: isPristine } = useEditor();
  const { authenticated, openAuthModal } = useAuth();
  const { builtIn, saved, loading, canSave, status, deletePreset, openAllPresets } = usePresets();
  const source = useMemo(() => (thumbnail ? readPixels(thumbnail) : null), [thumbnail]);

  const onApply = (preset) => apply({ adjustments: preset.adjustments, styleDna: preset.styleDna ?? null }, `Apply “${preset.name}”`);
  const isActive = (preset) => !isPristine && sameAdjustments(preset.adjustments, adjustments);

  const needsSignIn = status === 'online' && !authenticated;
  const saveHint = needsSignIn
    ? 'Sign in to sync'
    : !canSave
      ? status === 'no-database'
        ? 'Set MONGODB_URI to save'
        : 'Start the API to save'
      : isPristine
        ? 'Make an edit first'
        : 'Save current look';

  const totalCount = builtIn.length + saved.length;

  return (
    <div className="scrollbar-thin -my-1 flex min-w-0 flex-1 items-start gap-3 overflow-x-auto pt-1 pb-2.5">
      <button
        type="button"
        onClick={openAllPresets}
        className="group flex aspect-[124/127] w-[124px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-center transition-all hover:border-accent/40 hover:bg-white/[0.07] hover:shadow-lg hover:shadow-black/20"
        title="Open all presets in a popup window"
      >
        <div className="grid size-9 place-items-center rounded-xl bg-accent/15 text-accent transition-transform duration-200 group-hover:scale-110">
          <LayoutGrid className="size-5" />
        </div>
        <span className="text-[12px] font-bold text-white group-hover:text-accent transition-colors">All presets</span>
        <span className="text-[10px] leading-tight text-white/40">Browse library ({totalCount})</span>
      </button>

      <button
        type="button"
        onClick={() => (needsSignIn ? openAuthModal('login') : onSavePreset())}
        disabled={!needsSignIn && (!canSave || isPristine)}
        className={cx(
          'flex aspect-[124/127] w-[124px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl border px-3 text-center transition-colors disabled:opacity-45 disabled:hover:border-white/15',
          needsSignIn
            ? 'border-accent/45 bg-accent/[0.08] hover:border-accent/80 hover:bg-accent/15'
            : 'border-dashed border-white/15 hover:border-white/35',
        )}
      >
        <BookmarkPlus className="size-5 text-accent" />
        <span className="text-[12px] font-bold">{needsSignIn ? 'Sign in' : 'New preset'}</span>
        <span className="text-[10px] leading-tight text-white/40">{saveHint}</span>
      </button>

      {saved.map((preset) => (
        <PresetCard key={preset.id} preset={preset} source={source} active={isActive(preset)} onApply={onApply} onDelete={deletePreset} />
      ))}
      {loading && (
        <div className="grid h-[127px] w-[60px] shrink-0 place-items-center">
          <LoaderCircle className="size-4 animate-spin text-white/40" />
        </div>
      )}
      {saved.length > 0 && <span className="h-[127px] w-px shrink-0 bg-white/10" aria-hidden="true" />}
      {builtIn.map((preset) => (
        <PresetCard key={preset.id} preset={preset} source={source} active={isActive(preset)} onApply={onApply} />
      ))}
    </div>
  );
}
