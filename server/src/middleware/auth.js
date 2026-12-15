/**
 * Express middleware authenticating requests via Bearer JWT tokens.
 */

import { User } from '../models/User.js';
import { verifyAuthToken } from '../lib/jwt.js';
import { HttpError } from '../lib/httpError.js';

export async function requireAuth(req, _res, next) {
  const header = req.get('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Authentication required'));
  }

  const token = header.slice(7).trim();
  if (!token) {
    return next(new HttpError(401, 'Authentication required'));
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return next(new HttpError(401, 'Invalid or expired session'));
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return next(new HttpError(401, 'User account no longer exists'));
  }

  req.user = user;
  next();
}
