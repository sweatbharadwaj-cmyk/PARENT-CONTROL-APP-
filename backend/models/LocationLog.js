import mongoose from 'mongoose';

const locationLogSchema = new mongoose.Schema(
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
    lat: {
      type: Number,
      required: true,
      min: -90,
      max: 90,
    },
    lng: {
      type: Number,
      required: true,
      min: -180,
      max: 180,
    },
    accuracy: {
      type: Number,
      default: 10,
    },
    speed: {
      type: Number,
      default: 0,
    },
    batteryPercent: {
      type: Number,
      min: 0,
      max: 100,
    },
    isCharging: {
      type: Boolean,
      default: false,
    },
    zoneStatus: {
      type: String,
      enum: ['safe', 'restricted', 'outside'],
      default: 'outside',
    },
    zoneName: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: false },
);

locationLogSchema.index({ parentId: 1, deviceId: 1, timestamp: -1 });
locationLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const LocationLog = mongoose.model('LocationLog', locationLogSchema);
