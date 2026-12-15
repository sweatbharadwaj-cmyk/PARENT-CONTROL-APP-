import mongoose from 'mongoose';

const parentUserSchema = new mongoose.Schema(
  {
    googleId: {
      type: String,
      sparse: true,
      unique: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    passwordHash: {
      type: String,
      default: '',
    },
    authProvider: {
      type: String,
      enum: ['google', 'password', 'both'],
      default: 'google',
    },
    fcmTokens: {
      type: [String],
      default: [],
    },
    refreshTokenHash: {
      type: String,
      default: '',
    },
    lastLoginAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

export const ParentUser = mongoose.model('ParentUser', parentUserSchema);
