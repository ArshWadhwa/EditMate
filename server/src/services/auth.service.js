/**
 * Business logic for user registration, password login, and Google Sign-In.
 */

import { OAuth2Client } from 'google-auth-library';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { HttpError } from '../lib/httpError.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { signAuthToken } from '../lib/jwt.js';

let oauthClient;
function getOAuthClient() {
  if (!config.googleClientId) {
    throw new HttpError(503, 'Google Sign-In is not configured on this server');
  }
  if (!oauthClient) {
    oauthClient = new OAuth2Client(config.googleClientId);
  }
  return oauthClient;
}

async function defaultVerifyGoogleToken(credential) {
  const client = getOAuthClient();
  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken: credential,
      audience: config.googleClientId,
    });
  } catch {
    throw new HttpError(401, 'Invalid Google sign-in token');
  }

  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email || !payload.email_verified) {
    throw new HttpError(401, 'Google account email is not verified');
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || payload.email.split('@')[0],
    picture: payload.picture || null,
  };
}

export async function registerUser({ name, email, password, rememberMe = false }) {
  const normalizedEmail = email.toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new HttpError(409, 'An account with this email already exists');
  }

  const passwordHash = await hashPassword(password);
  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    lastLoginAt: new Date(),
  });

  const { token, expiresIn } = signAuthToken(user, { rememberMe });
  return { user, token, expiresIn };
}

export async function loginUser({ email, password, rememberMe = false }) {
  const normalizedEmail = email.toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw new HttpError(401, 'Invalid email or password');
  }

  if (!user.passwordHash) {
    throw new HttpError(401, 'This account uses Google Sign-In. Please sign in with Google.');
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new HttpError(401, 'Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { token, expiresIn } = signAuthToken(user, { rememberMe });
  return { user, token, expiresIn };
}

export async function loginWithGoogle({ credential, rememberMe = false }, verifyToken = defaultVerifyGoogleToken) {
  const profile = await verifyToken(credential);
  const normalizedEmail = profile.email.toLowerCase();

  let user = await User.findOne({ googleSub: profile.sub });
  if (!user) {
    user = await User.findOne({ email: normalizedEmail });
    if (user) {
      user.googleSub = profile.sub;
      if (!user.avatar && profile.picture) user.avatar = profile.picture;
      if (!user.name && profile.name) user.name = profile.name;
    } else {
      user = new User({
        name: profile.name || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        googleSub: profile.sub,
        avatar: profile.picture || null,
      });
    }
  } else if (profile.picture && user.avatar !== profile.picture) {
    user.avatar = profile.picture;
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { token, expiresIn } = signAuthToken(user, { rememberMe });
  return { user, token, expiresIn };
}
