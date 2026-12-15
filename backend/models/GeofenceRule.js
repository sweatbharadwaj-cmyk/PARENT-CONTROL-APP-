import mongoose from 'mongoose';

const geofenceRuleSchema = new mongoose.Schema(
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
    deviceIds: {
      type: [String],
      default: [],
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    zoneType: {
      type: String,
      enum: ['safe', 'restricted'],
      default: 'safe',
    },
    center: {
      lat: { type: Number, required: true, min: -90, max: 90 },
      lng: { type: Number, required: true, min: -180, max: 180 },
    },
    radiusMeters: {
      type: Number,
      required: true,
      min: 50,
      max: 25000,
    },
    notifyOnEntry: {
      type: Boolean,
      default: true,
    },
    notifyOnExit: {
      type: Boolean,
      default: true,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

geofenceRuleSchema.index({ parentId: 1, active: 1 });
geofenceRuleSchema.index({ parentId: 1, groupId: 1 });
geofenceRuleSchema.index({ parentId: 1, deviceIds: 1 });

export const GeofenceRule = mongoose.model('GeofenceRule', geofenceRuleSchema);
