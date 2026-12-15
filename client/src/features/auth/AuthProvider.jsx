/**
 * Context provider managing user authentication state, JWT persistence, and auth modal.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearAuthToken, getAuthToken, setAuthToken, setUnauthorizedHandler } from '../../lib/api.js';
import { useToast } from '../../components/Toaster.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getAuthToken()));
  const [googleClientId, setGoogleClientId] = useState(() => import.meta.env.VITE_GOOGLE_CLIENT_ID || null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('login');

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    api
      .authConfig()
      .then((cfg) => {
        if (cfg?.googleClientId) setGoogleClientId(cfg.googleClientId);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    api
      .me(controller.signal)
      .then((res) => setUser(res.user))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        clearAuthToken();
        setUser(null);
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  const openAuthModal = useCallback((mode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const completeAuth = useCallback((res, rememberMe) => {
    setAuthToken(res.token, rememberMe);
    setUser(res.user);
    setAuthModalOpen(false);
    toast.success(`Signed in as ${res.user.name}`);
    return res.user;
  }, [toast]);

  const register = useCallback(
    async ({ name, email, password, rememberMe }) => {
      const res = await api.register({ name, email, password, rememberMe });
      return completeAuth(res, rememberMe);
    },
    [completeAuth],
  );

  const login = useCallback(
    async ({ email, password, rememberMe }) => {
      const res = await api.login({ email, password, rememberMe });
      return completeAuth(res, rememberMe);
    },
    [completeAuth],
  );

  const loginWithGoogle = useCallback(
    async ({ credential, rememberMe }) => {
      const res = await api.googleLogin({ credential, rememberMe });
      return completeAuth(res, rememberMe);
    },
    [completeAuth],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network failures when clearing local session
    }
    clearAuthToken();
    setUser(null);
    toast.success('Signed out');
  }, [toast]);

  const value = useMemo(
    () => ({
      user,
      authenticated: Boolean(user),
      loading,
      googleClientId,
      authModalOpen,
      authModalMode,
      setAuthModalMode,
      openAuthModal,
      closeAuthModal,
      register,
      login,
      loginWithGoogle,
      logout,
    }),
    [
      user,
      loading,
      googleClientId,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      register,
      login,
      loginWithGoogle,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
