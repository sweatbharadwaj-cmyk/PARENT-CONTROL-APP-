import mongoose from 'mongoose';

const notificationAlertSchema = new mongoose.Schema(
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
    childName: {
      type: String,
      default: '',
    },
    sourceType: {
      type: String,
      enum: ['notification_keyword', 'geofence_breach', 'tamper', 'screen_limit'],
      default: 'notification_keyword',
    },
    appName: {
      type: String,
      required: true,
      trim: true,
    },
    packageName: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: [
        'drugs_substance',
        'smuggling',
        'weapons',
        'danger',
        'geofence',
        'tamper',
        'screen_limit',
      ],
      required: true,
    },
    severity: {
      type: String,
      enum: ['critical', 'high', 'medium'],
      default: 'high',
    },
    matchedKeyword: {
      type: String,
      default: '',
    },
    snippet: {
      type: String,
      required: true,
      maxlength: 600,
    },
    senderLabel: {
      type: String,
      default: 'Unknown',
    },
    acknowledged: {
      type: Boolean,
      default: false,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: false },
);

notificationAlertSchema.index({ parentId: 1, deviceId: 1, timestamp: -1 });
notificationAlertSchema.index({ parentId: 1, acknowledged: 1, timestamp: -1 });

export const NotificationAlert = mongoose.model(
  'NotificationAlert',
  notificationAlertSchema,
);
