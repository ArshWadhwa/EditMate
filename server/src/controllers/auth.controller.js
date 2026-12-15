/**
 * HTTP request controllers for authentication endpoints.
 */

import { config } from '../config.js';
import * as auth from '../services/auth.service.js';

export function getConfig(req, res) {
  const googleClientId = req.app.locals.googleClientId ?? config.googleClientId;
  res.json({ googleClientId: googleClientId || null });
}

export async function register(req, res) {
  const result = await auth.registerUser(req.body);
  res.status(201).json(result);
}

export async function login(req, res) {
  const result = await auth.loginUser(req.body);
  res.json(result);
}

export async function google(req, res) {
  const verifier = req.app.locals.verifyGoogleToken;
  const result = await auth.loginWithGoogle(req.body, verifier);
  res.json(result);
}

export function me(req, res) {
  res.json({ user: req.user });
}

export function logout(_req, res) {
  res.status(204).end();
}
