import mongoose from 'mongoose';

export function getTodayDateKey() {
  return new Date().toISOString().slice(0, 10);
}

const appUsageLogSchema = new mongoose.Schema(
  {
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ParentUser',
      required: true,
    },
    deviceId: {
      type: String,
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChildGroup',
      default: null,
    },
    packageName: {
      type: String,
      required: true,
      trim: true,
    },
    appName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['social', 'messaging', 'video', 'browser', 'games', 'education', 'other'],
      default: 'other',
    },
    blocked: {
      type: Boolean,
      default: false,
    },
    dailyLimitMinutes: {
      type: Number,
      min: 0,
      max: 1440,
      default: 60,
    },
    usedMinutesToday: {
      type: Number,
      min: 0,
      default: 0,
    },
    dateKey: {
      type: String,
      required: true,
      default: getTodayDateKey,
    },
    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
    safeSearchEnabled: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

appUsageLogSchema.index(
  { parentId: 1, deviceId: 1, packageName: 1, dateKey: 1 },
  { unique: true },
);
appUsageLogSchema.index({ parentId: 1, deviceId: 1, blocked: 1 });

export const AppUsageLog = mongoose.model('AppUsageLog', appUsageLogSchema);
