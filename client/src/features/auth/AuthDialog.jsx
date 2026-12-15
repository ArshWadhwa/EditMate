/**
 * Modal dialog for signing in, creating an account, or signing in with Google.
 */

import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, LoaderCircle, X } from 'lucide-react';
import { cx } from '../../components/ui.jsx';
import { useAuth } from './AuthProvider.jsx';

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  const existing = document.querySelector(`script[src="${GSI_SCRIPT_SRC}"]`);
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', reject, { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export function AuthDialog() {
  const {
    authModalOpen,
    authModalMode,
    setAuthModalMode,
    closeAuthModal,
    login,
    register,
    loginWithGoogle,
    googleClientId,
  } = useAuth();

  const dialogRef = useRef(null);
  const googleButtonRef = useRef(null);
  const rememberMeRef = useRef(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  rememberMeRef.current = rememberMe;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (authModalOpen && !dialog.open) {
      setError('');
      dialog.showModal();
    } else if (!authModalOpen && dialog.open) {
      dialog.close();
    }
  }, [authModalOpen]);

  useEffect(() => {
    setError('');
  }, [authModalMode]);

  useEffect(() => {
    if (!authModalOpen || !googleClientId || !googleButtonRef.current) return;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return;
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response) => {
            if (!response?.credential) return;
            setSubmitting(true);
            setError('');
            try {
              await loginWithGoogle({
                credential: response.credential,
                rememberMe: rememberMeRef.current,
              });
            } catch (err) {
              setError(err.details?.[0]?.message ?? err.message);
            } finally {
              setSubmitting(false);
            }
          },
        });
        googleButtonRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          width: 320,
          text: authModalMode === 'register' ? 'signup_with' : 'signin_with',
        });
      })
      .catch(() => {
        // Google script failed to load; email/password remains usable
      });

    return () => {
      cancelled = true;
    };
  }, [authModalOpen, authModalMode, googleClientId, loginWithGoogle]);

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      if (authModalMode === 'register') {
        await register({ name: name.trim(), email: email.trim(), password, rememberMe });
      } else {
        await login({ email: email.trim(), password, rememberMe });
      }
      setPassword('');
    } catch (err) {
      setError(err.details?.[0]?.message ?? err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={closeAuthModal}
      onClick={(e) => e.target === dialogRef.current && closeAuthModal()}
      className="m-auto w-[min(420px,calc(100vw-32px))] rounded-[22px] bg-ink-850 p-0 text-white shadow-2xl shadow-black/60 ring-1 ring-white/10 backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold">
            {authModalMode === 'register' ? 'Create account' : 'Sign in to EditMate'}
          </h2>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-full text-white/50 hover:bg-white/5 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-1 text-[13px] text-white/45">
          Save and sync your custom presets across devices.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-ink-950 p-1 ring-1 ring-white/10">
          <button
            type="button"
            onClick={() => setAuthModalMode('login')}
            className={cx(
              'rounded-lg py-1.5 text-[12px] font-bold transition-colors',
              authModalMode === 'login' ? 'bg-white text-ink-950' : 'text-white/55 hover:text-white',
            )}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setAuthModalMode('register')}
            className={cx(
              'rounded-lg py-1.5 text-[12px] font-bold transition-colors',
              authModalMode === 'register' ? 'bg-white text-ink-950' : 'text-white/55 hover:text-white',
            )}
          >
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3.5">
          {authModalMode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="label block">
                Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                maxLength={60}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="mt-1.5 h-11 w-full rounded-xl bg-ink-950 px-4 text-base font-medium ring-1 ring-white/10 outline-none placeholder:text-white/25 focus:ring-sky lg:text-[14px]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="label block">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 h-11 w-full rounded-xl bg-ink-950 px-4 text-base font-medium ring-1 ring-white/10 outline-none placeholder:text-white/25 focus:ring-sky lg:text-[14px]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="label block">
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={authModalMode === 'register' ? 8 : 1}
                autoComplete={authModalMode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={authModalMode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                className="h-11 w-full rounded-xl bg-ink-950 pr-11 pl-4 text-base font-medium ring-1 ring-white/10 outline-none placeholder:text-white/25 focus:ring-sky lg:text-[14px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-white/40 hover:text-white"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 pt-0.5 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="size-4 rounded border-white/20 bg-ink-950 accent-accent"
            />
            <span className="text-[12px] font-medium text-white/70">Remember me for 30 days</span>
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-rec/10 px-3 py-2 text-[12px] text-rec ring-1 ring-rec/30">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[13px] font-bold text-ink-950 transition hover:bg-white/90 disabled:opacity-50"
          >
            {submitting && <LoaderCircle className="size-4 animate-spin" />}
            {authModalMode === 'register' ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {googleClientId && (
          <>
            <div className="my-4 flex items-center gap-3">
              <span className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/35">or</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <div className="flex justify-center">
              <div ref={googleButtonRef} className="min-h-[40px]" />
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
