import mongoose from 'mongoose';

const childGroupSchema = new mongoose.Schema(
  {
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ParentUser',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    tagColor: {
      type: String,
      default: '#1d4ed8',
    },
    description: {
      type: String,
      default: '',
      maxlength: 240,
    },
    masterPairingCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    masterPairingEnabled: {
      type: Boolean,
      default: true,
    },
    keywordDictionary: {
      type: [String],
      default: [
        'smuggle',
        'contraband',
        'stash',
        'packet',
        'maal',
        'supply',
        'peddle',
        'weed',
        'vape',
        'burner',
        'drop point',
      ],
    },
    blockedDomains: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true },
);

childGroupSchema.index({ parentId: 1, name: 1 });
childGroupSchema.index({ parentId: 1, masterPairingCode: 1 });

export const ChildGroup = mongoose.model('ChildGroup', childGroupSchema);
