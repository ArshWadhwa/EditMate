import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/db.js';
import { Preset } from '../src/models/Preset.js';
import { User } from '../src/models/User.js';

let mongo;
const app = createApp();
let userToken;
let otherToken;

const api = (token = userToken) => ({
  get: (url) => request(app).get(url).set('Authorization', `Bearer ${token}`),
  post: (url) => request(app).post(url).set('Authorization', `Bearer ${token}`),
  patch: (url) => request(app).patch(url).set('Authorization', `Bearer ${token}`),
  delete: (url) => request(app).delete(url).set('Authorization', `Bearer ${token}`),
});

before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri());
  await Promise.all([User.syncIndexes(), Preset.syncIndexes()]);
});

after(async () => {
  await disconnectDatabase();
  await mongo?.stop();
});

beforeEach(async () => {
  await Promise.all([Preset.deleteMany({}), User.deleteMany({})]);
  const u1 = await request(app).post('/api/auth/register').send({
    name: 'Alice',
    email: 'alice@example.com',
    password: 'password123',
  });
  const u2 = await request(app).post('/api/auth/register').send({
    name: 'Bob',
    email: 'bob@example.com',
    password: 'password123',
  });
  userToken = u1.body.token;
  otherToken = u2.body.token;
});

describe('presets API', () => {
  test('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/presets');
    assert.equal(res.status, 401);

    const postRes = await request(app).post('/api/presets').send({ name: 'Test', adjustments: {} });
    assert.equal(postRes.status, 401);
  });

  test('creates a preset with defaults filled in', async () => {
    const res = await api().post('/api/presets').send({
      name: '  Golden hour ',
      adjustments: { warmth: 22, contrast: 18 },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.preset.name, 'Golden hour');
    assert.equal(res.body.preset.adjustments.warmth, 22);
    assert.equal(res.body.preset.adjustments.brightness, 0);
    assert.equal(res.body.preset.source, 'manual');
    assert.ok(res.body.preset.id);
    assert.equal(res.body.preset.userId, undefined);
  });

  test('validates adjustment ranges and unknown keys', async () => {
    const outOfRange = await api().post('/api/presets').send({ name: 'x', adjustments: { fade: -5 } });
    assert.equal(outOfRange.status, 400);
    assert.equal(outOfRange.body.details[0].path, 'adjustments.fade');

    const unknown = await api().post('/api/presets').send({ name: 'x', adjustments: { sharpness: 5 } });
    assert.equal(unknown.status, 400);
  });

  test('enforces unique names per user, case-insensitively', async () => {
    await api().post('/api/presets').send({ name: 'Moody', adjustments: {} }).expect(201);
    await api().post('/api/presets').send({ name: 'moody', adjustments: {} }).expect(409);
    await api(otherToken).post('/api/presets').send({ name: 'Moody', adjustments: {} }).expect(201);
  });

  test('scopes list, update and delete to the owning user', async () => {
    const { body } = await api().post('/api/presets').send({ name: 'Mine', adjustments: {} });
    const id = body.preset.id;

    const foreignList = await api(otherToken).get('/api/presets');
    assert.deepEqual(foreignList.body.presets, []);
    await api(otherToken).patch(`/api/presets/${id}`).send({ name: 'Stolen' }).expect(404);
    await api(otherToken).delete(`/api/presets/${id}`).expect(404);

    const renamed = await api().patch(`/api/presets/${id}`).send({ name: 'Renamed' }).expect(200);
    assert.equal(renamed.body.preset.name, 'Renamed');

    await api().delete(`/api/presets/${id}`).expect(204);
    const list = await api().get('/api/presets');
    assert.deepEqual(list.body.presets, []);
  });

  test('returns 404 for malformed ids', async () => {
    await api().delete('/api/presets/not-an-id').expect(404);
  });
});
