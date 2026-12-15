/**
 * HTTP client for communication with the EditMate authentication and presets API.
 */

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
const TOKEN_KEY = 'editmate.authToken';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthToken(token, rememberMe = false) {
  clearAuthToken();
  if (!token) return;
  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const token = getAuthToken();
  let response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      method,
      signal,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Can’t reach the EditMate API');
  }

  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register') && !path.startsWith('/auth/google')) {
      clearAuthToken();
      unauthorizedHandler?.();
    }
    throw new ApiError(response.status, payload.error ?? `Request failed (${response.status})`, payload.details);
  }
  return payload;
}

export const api = {
  health: (signal) => request('/health', { signal }),
  authConfig: () => request('/auth/config'),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  googleLogin: (payload) => request('/auth/google', { method: 'POST', body: payload }),
  me: (signal) => request('/auth/me', { signal }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  listPresets: () => request('/presets').then((r) => r.presets),
  createPreset: (preset) => request('/presets', { method: 'POST', body: preset }).then((r) => r.preset),
  updatePreset: (id, patch) => request(`/presets/${id}`, { method: 'PATCH', body: patch }).then((r) => r.preset),
  deletePreset: (id) => request(`/presets/${id}`, { method: 'DELETE' }),
};
