/**
 * Business logic and database queries for adjustment presets.
 */

import mongoose from 'mongoose';
import { Preset } from '../models/Preset.js';
import { HttpError, notFound } from '../lib/httpError.js';

const MAX_PRESETS_PER_USER = 200;

function assertValidId(id) {
  if (!mongoose.isValidObjectId(id)) throw notFound('Preset');
}

export function listPresets(userId) {
  return Preset.find({ userId }).sort({ updatedAt: -1 }).limit(MAX_PRESETS_PER_USER);
}

export async function createPreset(userId, data) {
  const count = await Preset.countDocuments({ userId });
  if (count >= MAX_PRESETS_PER_USER) {
    throw new HttpError(400, `Preset limit reached (max ${MAX_PRESETS_PER_USER})`);
  }
  return Preset.create({ ...data, userId });
}

export async function updatePreset(userId, id, changes) {
  assertValidId(id);
  const preset = await Preset.findOneAndUpdate({ _id: id, userId }, changes, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!preset) throw notFound('Preset');
  return preset;
}

export async function deletePreset(userId, id) {
  assertValidId(id);
  const result = await Preset.deleteOne({ _id: id, userId });
  if (result.deletedCount === 0) throw notFound('Preset');
}
