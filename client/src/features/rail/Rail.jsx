/**
 * Desktop side navigation rail for switching editing tools and viewing status.
 */

import { useState } from 'react';
import { Crop, Eraser, ImageUp, Keyboard, Layers, LogIn, LogOut, Redo2, SlidersHorizontal, Sun, Undo2 } from 'lucide-react';
import { useEditor } from '../../state/EditorProvider.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { cx } from '../../components/ui.jsx';

function RailButton({ label, shortcut, active, selected, children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-pressed={active || selected}
      className={cx(
        'grid size-11 place-items-center rounded-full transition-colors disabled:opacity-30',
        active ? 'bg-white text-ink-950' : selected ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/5 hover:text-white',
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Rail({ onOpenFile, onShowShortcuts }) {
  const { image, ui, setUi, undo, redo, canUndo, canRedo } = useEditor();
  const { user, authenticated, openAuthModal, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const noImage = !image;
  const initials = (user?.name || user?.email || '?')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <nav
      aria-label="Tools"
      className="flex shrink-0 items-center gap-2 rounded-[22px] bg-ink-850 p-2 lg:w-[68px] lg:flex-col lg:py-4"
    >
      <div className="hairline grid h-10 w-11 shrink-0 place-items-center rounded-xl bg-ink-950">
        <img src="/favicon.svg" alt="EditMate" className="size-7" />
      </div>

      <div className="flex gap-2 lg:mt-8 lg:flex-col lg:gap-3">
        <RailButton label="Open photo" shortcut="⌘O" onClick={onOpenFile}>
          <ImageUp className="size-[18px]" />
        </RailButton>
        <RailButton label="Adjust" shortcut="A" disabled={noImage} active={!noImage && ui.tool === 'adjust'} onClick={() => setUi({ tool: 'adjust' })}>
          <SlidersHorizontal className="size-[18px]" />
        </RailButton>
        <RailButton label="Crop & rotate" shortcut="R" disabled={noImage} active={!noImage && ui.tool === 'crop'} onClick={() => setUi({ tool: 'crop' })}>
          <Crop className="size-[18px]" />
        </RailButton>
        <RailButton label="Background" shortcut="B" disabled={noImage} active={!noImage && ui.tool === 'background'} onClick={() => setUi({ tool: 'background' })}>
          <Eraser className="size-[18px]" />
        </RailButton>
        <RailButton label="Layers: text, shapes, photos" shortcut="L" disabled={noImage} active={!noImage && ui.tool === 'layers'} onClick={() => setUi({ tool: 'layers' })}>
          <Layers className="size-[18px]" />
        </RailButton>
        <RailButton label="3D Relight" shortcut="D" disabled={noImage} active={!noImage && ui.tool === 'relight'} onClick={() => setUi({ tool: 'relight' })}>
          <Sun className="size-[18px]" />
        </RailButton>
      </div>

      <div className="mx-1 h-8 w-px bg-white/10 lg:mx-0 lg:my-5 lg:h-px lg:w-8" />

      <div className="flex gap-2 lg:flex-col lg:gap-3">
        <RailButton label="Undo" shortcut="⌘Z" disabled={!canUndo} onClick={undo}>
          <Undo2 className="size-[18px]" />
        </RailButton>
        <RailButton label="Redo" shortcut="⇧⌘Z" disabled={!canRedo} onClick={redo}>
          <Redo2 className="size-[18px]" />
        </RailButton>
        <RailButton label="Keyboard shortcuts" shortcut="?" onClick={onShowShortcuts}>
          <Keyboard className="size-[18px]" />
        </RailButton>
      </div>

      <div className="ml-auto flex items-center gap-3 px-2 lg:mt-auto lg:ml-0 lg:flex-col lg:px-0">
        <div className="relative">
          {authenticated ? (
            <>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Account menu"
                title={`${user.name} (${user.email})`}
                className="grid size-9 place-items-center overflow-hidden rounded-full bg-accent/20 text-[11px] font-bold text-accent ring-1 ring-white/15 transition hover:ring-white/40"
              >
                {user.avatar ? (
                  <img src={user.avatar} alt={user.name} className="size-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  initials
                )}
              </button>
              {menuOpen && (
                <div className="absolute bottom-0 left-12 z-30 w-56 rounded-2xl bg-ink-850 p-3 shadow-2xl shadow-black/70 ring-1 ring-white/10">
                  <p className="truncate text-[13px] font-bold text-white">{user.name}</p>
                  <p className="truncate text-[11px] text-white/45">{user.email}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="mt-3 flex w-full items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-[12px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                  >
                    <LogOut className="size-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              aria-label="Sign in"
              title="Sign in to save & sync presets"
              className="flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-[11px] font-extrabold text-ink-950 shadow-lg shadow-accent/20 transition hover:brightness-110 lg:w-12 lg:flex-col lg:gap-0.5 lg:px-1 lg:py-2"
            >
              <LogIn className="size-4 shrink-0" />
              <span className="leading-none">Sign in</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
