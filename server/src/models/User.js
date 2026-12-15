/**
 * Mongoose schema and model definition for authenticated user accounts.
 */

import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    googleSub: { type: String, default: undefined },
    avatar: { type: String, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.passwordHash;
        delete ret.googleSub;
        return ret;
      },
    },
  },
);

userSchema.index({ googleSub: 1 }, { unique: true, sparse: true });

export const User = mongoose.model('User', userSchema);
