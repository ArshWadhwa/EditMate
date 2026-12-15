/**
 * JWT signing and verification helpers with Remember Me lifetime support.
 */

import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from './httpError.js';

function getSecret() {
  if (!config.jwtSecret) {
    throw new HttpError(500, 'JWT_SECRET is not configured on the server');
  }
  return config.jwtSecret;
}

export function signAuthToken(user, { rememberMe = false } = {}) {
  const expiresIn = rememberMe ? config.jwtRememberExpiresIn : config.jwtExpiresIn;
  const token = jwt.sign(
    {
      sub: user.id || user._id.toString(),
      email: user.email,
      rememberMe: Boolean(rememberMe),
    },
    getSecret(),
    { expiresIn },
  );
  return { token, expiresIn };
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getSecret());
}
