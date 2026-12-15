import mongoose from 'mongoose';

const childDeviceSchema = new mongoose.Schema(
  {
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ParentUser',
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChildGroup',
      default: null,
    },
    childName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    age: {
      type: Number,
      min: 3,
      max: 21,
      default: 13,
    },
    phoneNumber: {
      type: String,
      default: '',
      trim: true,
    },
    deviceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    deviceModel: {
      type: String,
      default: 'Android Device',
    },
    androidVersion: {
      type: String,
      default: '14',
    },
    pairingCode: {
      type: String,
      sparse: true,
      index: true,
    },
    pairingExpiresAt: {
      type: Date,
      default: null,
    },
    isPaired: {
      type: Boolean,
      default: false,
    },
    fcmToken: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['online', 'offline'],
      default: 'offline',
    },
    batteryPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 100,
    },
    isCharging: {
      type: Boolean,
      default: false,
    },
    networkType: {
      type: String,
      enum: ['5G', '4G', 'Wi-Fi', 'Offline'],
      default: 'Wi-Fi',
    },
    activeApp: {
      type: String,
      default: 'Home Launcher',
      trim: true,
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
    lockMessage: {
      type: String,
      default: 'Device paused by Parent.',
    },
    ringingAlarm: {
      type: Boolean,
      default: false,
    },
    parentPinHash: {
      type: String,
      default: '',
    },
    activeAlertCount: {
      type: Number,
      default: 0,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
    lastLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      accuracy: { type: Number, default: null },
      speed: { type: Number, default: 0 },
      zoneStatus: {
        type: String,
        enum: ['safe', 'restricted', 'outside', 'unknown'],
        default: 'unknown',
      },
      zoneName: { type: String, default: '' },
      timestamp: { type: Date, default: null },
    },
    tamperStatus: {
      simChanged: { type: Boolean, default: false },
      gpsDisabled: { type: Boolean, default: false },
      accessibilityRevoked: { type: Boolean, default: false },
      notificationAccessActive: { type: Boolean, default: true },
      deviceAdminActive: { type: Boolean, default: true },
      lastTamperAt: { type: Date, default: null },
    },
    blockedDomains: {
      type: [String],
      default: [],
    },
    keywordDictionary: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true },
);

childDeviceSchema.index({ parentId: 1, status: 1, lastSeenAt: -1 });
childDeviceSchema.index({ parentId: 1, groupId: 1, childName: 1 });
childDeviceSchema.index({ parentId: 1, activeAlertCount: -1, batteryPercent: 1 });
childDeviceSchema.index({ parentId: 1, phoneNumber: 1 });

export const ChildDevice = mongoose.model('ChildDevice', childDeviceSchema);
