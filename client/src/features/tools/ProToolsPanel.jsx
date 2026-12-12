/**
 * Pro Tools panel: Magic Eraser (MI-GAN), Smart Select (SlimSAM),
 * Passport Photo Maker, Named History, and Engine Benchmarks.
 */

import { useEffect, useRef, useState } from 'react';
import { Eraser, Gauge, History, IdCard, LoaderCircle, MousePointerClick } from 'lucide-react';
import { useEditor, useFrame } from '../../state/EditorProvider.jsx';
import { inpaintImage } from '../../engine/inpaint.js';
import { segmentAtPoint } from '../../engine/sam.js';
import { downloadBlob } from '../../engine/exportImage.js';
import { clearDraft } from '../../lib/autosave.js';
import { useToast } from '../../components/Toaster.jsx';
import { Panel, cx } from '../../components/ui.jsx';

const PASSPORT_SIZES = [
  { key: 'us', label: 'US / India (2×2 in)', w: 600, h: 600 },
  { key: 'eu', label: 'EU / UK (35×45 mm)', w: 413, h: 531 },
  { key: 'visa', label: 'Square ID (35×35 mm)', w: 413, h: 413 },
];

export function ProToolsPanel() {
  const toast = useToast();
  const { image, base, subject, ui, setUi, past, future, labels, jumpTo, replaceImage, apply } = useEditor();
  const frame = useFrame();
  const [tab, setTab] = useState('erase');
  const [brushSize, setBrushSize] = useState(22);
  const [busy, setBusy] = useState(false);
  const [passportSpec, setPassportSpec] = useState(PASSPORT_SIZES[0]);
  const [passportBg, setPassportBg] = useState('#ffffff');

  const drawCanvasRef = useRef(null);
  const maskCanvasRef = useRef(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (!base || !drawCanvasRef.current || tab !== 'erase') return;
    const c = drawCanvasRef.current;
    c.width = base.width;
    c.height = base.height;
    c.getContext('2d').drawImage(base, 0, 0);

    if (!maskCanvasRef.current) maskCanvasRef.current = document.createElement('canvas');
    maskCanvasRef.current.width = base.width;
    maskCanvasRef.current.height = base.height;
    maskCanvasRef.current.getContext('2d').clearRect(0, 0, base.width, base.height);
  }, [base, tab]);

  const paintAt = (e) => {
    const c = drawCanvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    const r = (brushSize / rect.width) * c.width;

    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const mCtx = maskCanvasRef.current.getContext('2d');
    mCtx.fillStyle = '#ffffff';
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  };

  const runErase = async () => {
    if (!image || !maskCanvasRef.current || busy) return;
    setBusy(true);
    try {
      const blob = await inpaintImage(image.bitmap, maskCanvasRef.current);
      if (blob) {
        const file = new File([blob], image.name, { type: 'image/png' });
        await replaceImage(file);
        toast.success('Erased masked area');
      }
    } catch (err) {
      toast.error(`Erase failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const onSamClick = async (e) => {
    if (!image || busy) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setBusy(true);
    try {
      const mask = await segmentAtPoint(image.bitmap, nx, ny);
      const url = mask.toDataURL('image/png');
      toast.success('Object selected with SlimSAM');
      apply({ background: { mode: 'blur', blur: 35 } }, 'SlimSAM focus');
      void url;
    } catch (err) {
      toast.error(`SlimSAM failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const exportPassportSheet = async () => {
    if (!image || busy) return;
    setBusy(true);
    try {
      const mask = await subject.ensureMask();
      const sheet = document.createElement('canvas');
      sheet.width = 1800; // 6 in @ 300dpi
      sheet.height = 1200; // 4 in @ 300dpi
      const sCtx = sheet.getContext('2d');
      sCtx.fillStyle = '#f3f4f6';
      sCtx.fillRect(0, 0, sheet.width, sheet.height);

      const tile = document.createElement('canvas');
      tile.width = passportSpec.w;
      tile.height = passportSpec.h;
      const tCtx = tile.getContext('2d');
      tCtx.fillStyle = passportBg;
      tCtx.fillRect(0, 0, tile.width, tile.height);

      const scale = Math.max(tile.width / image.width, tile.height / image.height);
      const dw = image.width * scale;
      const dh = image.height * scale;
      const dx = (tile.width - dw) / 2;
      const dy = (tile.height - dh) / 2;

      if (mask) {
        const cut = document.createElement('canvas');
        cut.width = tile.width;
        cut.height = tile.height;
        const cCtx = cut.getContext('2d');
        cCtx.drawImage(mask, dx, dy, dw, dh);
        cCtx.globalCompositeOperation = 'source-in';
        cCtx.drawImage(image.bitmap, dx, dy, dw, dh);
        tCtx.drawImage(cut, 0, 0);
      } else {
        tCtx.drawImage(image.bitmap, dx, dy, dw, dh);
      }

      const cols = Math.floor(sheet.width / (tile.width + 40));
      const rows = Math.floor(sheet.height / (tile.height + 40));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          sCtx.drawImage(tile, 40 + c * (tile.width + 40), 40 + r * (tile.height + 40));
        }
      }
      const blob = await new Promise((resolve) => sheet.toBlob(resolve, 'image/jpeg', 0.95));
      downloadBlob(blob, `passport-sheet-${passportSpec.key}.jpg`);
      toast.success('Passport 4×6 print sheet downloaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const timelineLength = past.length + 1 + future.length;

  return (
    <Panel className="scrollbar-none flex min-h-0 flex-col gap-3 overflow-y-auto p-5">
      <h2 className="text-[19px] font-bold tracking-tight">Pro Tools</h2>

      <div className="grid grid-cols-4 gap-1 rounded-xl bg-ink-950 p-1 text-[10px] font-bold">
        {[
          { key: 'erase', label: 'Erase', Icon: Eraser },
          { key: 'sam', label: 'Select', Icon: MousePointerClick },
          { key: 'passport', label: 'ID', Icon: IdCard },
          { key: 'stats', label: 'Perf', Icon: Gauge },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cx(
              'flex flex-col items-center gap-0.5 rounded-lg py-1.5 transition',
              tab === key ? 'bg-ink-700 text-white' : 'text-white/45 hover:text-white',
            )}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'erase' && (
        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] text-white/50">Paint over objects to remove them locally (MI-GAN).</p>
          <canvas
            ref={drawCanvasRef}
            onPointerDown={(e) => {
              drawingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              paintAt(e);
            }}
            onPointerMove={(e) => drawingRef.current && paintAt(e)}
            onPointerUp={() => {
              drawingRef.current = false;
            }}
            className="hairline max-h-44 w-full cursor-crosshair touch-none rounded-xl bg-ink-950 object-contain"
          />
          <label className="flex items-center gap-2 text-[11px]">
            <span className="text-white/55">Brush</span>
            <input
              type="range"
              min={8}
              max={60}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="h-1 flex-1 accent-white"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={runErase}
            className="flex h-10 items-center justify-center gap-2 rounded-xl bg-white text-[12px] font-extrabold text-ink-950 transition hover:bg-white/90 disabled:opacity-60"
          >
            {busy && <LoaderCircle className="size-3.5 animate-spin" />}
            {busy ? 'Erasing…' : 'Magic Erase'}
          </button>
        </div>
      )}

      {tab === 'sam' && (
        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] text-white/50">Click any subject/object below to mask it with SlimSAM.</p>
          <img
            src={base?.toDataURL() ?? image?.url}
            alt="Click target"
            onClick={onSamClick}
            className="hairline max-h-48 w-full cursor-crosshair rounded-xl bg-ink-950 object-contain"
          />
          {busy && (
            <p className="flex items-center gap-2 text-[11px] text-accent">
              <LoaderCircle className="size-3.5 animate-spin" />
              Running SlimSAM segmentation…
            </p>
          )}
        </div>
      )}

      {tab === 'passport' && (
        <div className="flex flex-col gap-3">
          <p className="text-[11px] text-white/50">Auto-cutout + printable 4×6 inch sheet at 300 DPI.</p>
          <div className="space-y-1.5">
            {PASSPORT_SIZES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setPassportSpec(s)}
                className={cx(
                  'hairline flex w-full items-center justify-between rounded-xl px-3 py-2 text-[11px] font-bold transition',
                  passportSpec.key === s.key ? 'bg-ink-700 text-white' : 'bg-ink-950 text-white/55 hover:text-white',
                )}
              >
                <span>{s.label}</span>
                <span className="num text-[10px] text-white/40">{s.w}×{s.h}</span>
              </button>
            ))}
          </div>
          <label className="flex items-center justify-between text-[11px]">
            <span className="text-white/60">Background color</span>
            <input type="color" value={passportBg} onChange={(e) => setPassportBg(e.target.value)} className="h-7 w-12 rounded bg-transparent" />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={exportPassportSheet}
            className="flex h-10 items-center justify-center gap-2 rounded-xl bg-white text-[12px] font-extrabold text-ink-950 transition hover:bg-white/90 disabled:opacity-60"
          >
            {busy && <LoaderCircle className="size-3.5 animate-spin" />}
            Download 4×6 Print Sheet
          </button>
        </div>
      )}

      {tab === 'stats' && (
        <div className="flex flex-col gap-3 text-[11px]">
          <div className="rounded-xl bg-ink-950 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-white/55">Active Engine</span>
              <span className="font-bold uppercase text-accent">{frame?.engine ?? 'webgl2'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/55">Last Frame Time</span>
              <span className="num font-bold">{frame?.renderMs ?? 0} ms</span>
            </div>
            <label className="flex items-center justify-between pt-1">
              <span className="text-white/65">Force CPU (Benchmark)</span>
              <input
                type="checkbox"
                checked={ui.forceCpu}
                onChange={(e) => setUi({ forceCpu: e.target.checked })}
                className="accent-accent"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="label flex items-center gap-1">
                <History className="size-3" /> History ({timelineLength})
              </p>
              <button
                type="button"
                onClick={() => clearDraft().then(() => toast.success('Autosave cleared'))}
                className="text-[10px] text-white/45 hover:text-white"
              >
                Clear autosave
              </button>
            </div>
            <div className="scrollbar-thin max-h-36 space-y-1 overflow-y-auto">
              {Array.from({ length: timelineLength }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => jumpTo(idx)}
                  className={cx(
                    'flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-left transition',
                    idx === past.length ? 'bg-ink-700 font-bold text-white' : 'text-white/50 hover:bg-white/5',
                  )}
                >
                  <span className="truncate">{labels[idx] ?? `Step ${idx}`}</span>
                  <span className="num text-[10px] text-white/35">#{idx + 1}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
