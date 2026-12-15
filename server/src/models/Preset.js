/**
 * Mongoose schema and model definition for saved adjustment presets.
 */

import mongoose from 'mongoose';
import { ADJUSTMENTS } from '@editmate/shared';

const adjustmentFields = Object.fromEntries(
  ADJUSTMENTS.map(({ key, min, max }) => [key, { type: Number, min, max, default: 0 }]),
);

const presetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    adjustments: { type: new mongoose.Schema(adjustmentFields, { _id: false }), required: true },
    swatch: { type: [String], default: [] },
    source: { type: String, enum: ['manual', 'inspiration'], default: 'manual' },
    tags: { type: [String], default: [] },
    isPublic: { type: Boolean, default: false },
    styleDna: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.userId;
        return ret;
      },
    },
  },
);

presetSchema.index(
  { userId: 1, name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
);

export const Preset = mongoose.model('Preset', presetSchema);
