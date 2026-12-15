import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/db.js';
import { User } from '../src/models/User.js';
import { verifyAuthToken } from '../src/lib/jwt.js';

let mongo;

const fakeGoogleProfiles = {
  'valid-google-token': {
    sub: 'google-sub-123',
    email: 'google.user@example.com',
    name: 'Google User',
    picture: 'https://example.com/avatar.png',
  },
  'existing-email-google-token': {
    sub: 'google-sub-456',
    email: 'alice@example.com',
    name: 'Alice Google',
    picture: 'https://example.com/alice.png',
  },
};

const app = createApp({
  googleClientId: 'test-google-client-id',
  verifyGoogleToken: async (credential) => {
    const profile = fakeGoogleProfiles[credential];
    if (!profile) throw new Error('Invalid token');
    return profile;
  },
});

before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri());
  await User.syncIndexes();
});

after(async () => {
  await disconnectDatabase();
  await mongo?.stop();
});

beforeEach(() => User.deleteMany({}));

describe('auth API', () => {
  test('returns auth config with googleClientId', async () => {
    const res = await request(app).get('/api/auth/config').expect(200);
    assert.equal(res.body.googleClientId, 'test-google-client-id');
  });

  test('registers a new user, returns JWT, and prevents duplicate emails', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'Alice@Example.com', password: 'password123' })
      .expect(201);

    assert.equal(res.body.user.email, 'alice@example.com');
    assert.equal(res.body.user.name, 'Alice');
    assert.equal(res.body.user.passwordHash, undefined);
    assert.ok(res.body.token);

    const decoded = verifyAuthToken(res.body.token);
    assert.equal(decoded.sub, res.body.user.id);
    assert.equal(decoded.rememberMe, false);

    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice 2', email: 'alice@example.com', password: 'password123' })
      .expect(409);
    assert.match(dup.body.error, /already exists/i);
  });

  test('logs in with valid credentials and respects rememberMe lifetime', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'password123' })
      .expect(201);

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrong-password' })
      .expect(401);

    const standard = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'password123', rememberMe: false })
      .expect(200);

    const remembered = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'password123', rememberMe: true })
      .expect(200);

    const stdPayload = verifyAuthToken(standard.body.token);
    const remPayload = verifyAuthToken(remembered.body.token);

    assert.equal(stdPayload.rememberMe, false);
    assert.equal(remPayload.rememberMe, true);
    assert.ok(remPayload.exp - stdPayload.exp > 20 * 24 * 60 * 60);
  });

  test('authenticates /api/auth/me and rejects invalid tokens', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer invalid.jwt.token').expect(401);

    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'password123' })
      .expect(201);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .expect(200);

    assert.equal(me.body.user.email, 'alice@example.com');
  });

  test('signs in with Google, creates account, and links existing email accounts', async () => {
    const googleRes = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'valid-google-token', rememberMe: true })
      .expect(200);

    assert.equal(googleRes.body.user.email, 'google.user@example.com');
    assert.equal(googleRes.body.user.avatar, 'https://example.com/avatar.png');
    assert.equal(verifyAuthToken(googleRes.body.token).rememberMe, true);

    // Google-only user cannot log in with password
    const pwAttempt = await request(app)
      .post('/api/auth/login')
      .send({ email: 'google.user@example.com', password: 'anypassword' })
      .expect(401);
    assert.match(pwAttempt.body.error, /Google Sign-In/i);

    // Existing email user links Google account
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'password123' })
      .expect(201);

    const linked = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'existing-email-google-token' })
      .expect(200);

    assert.equal(linked.body.user.email, 'alice@example.com');
    assert.equal(linked.body.user.avatar, 'https://example.com/alice.png');
  });
});
