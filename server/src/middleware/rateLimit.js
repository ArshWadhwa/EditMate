/**
 * Lightweight in-memory sliding-window rate limiter middleware.
 */

import { HttpError } from '../lib/httpError.js';

export function rateLimit({ windowMs = 60_000, max = 120 } = {}) {
  const hits = new Map();

  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length) hits.set(key, fresh);
      else hits.delete(key);
    }
  }, windowMs);
  timer.unref?.();

  return (req, _res, next) => {
    const key = req.ip || req.get('x-client-id') || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (hits.get(key) ?? []).filter((t) => t > cutoff);
    if (recent.length >= max) {
      return next(new HttpError(429, 'Too many requests, please try again later'));
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}
