import mongoose from 'mongoose';

const priceSourceSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    providerType: {
      type: String,
      required: true,
      enum: ['official_api', 'manual_admin', 'future_integration'],
    },
    baseUrl: {
      type: String,
      default: '',
      trim: true,
    },
    resourceId: {
      type: String,
      default: '',
      trim: true,
    },
    updateFrequencyLabel: {
      type: String,
      default: 'Daily when published by source',
      trim: true,
    },
    requiresApiKey: {
      type: Boolean,
      default: false,
    },
    enabled: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    lastSuccessAt: {
      type: Date,
      default: null,
    },
    lastStatus: {
      type: String,
      enum: ['never_run', 'success', 'partial', 'skipped', 'failed'],
      default: 'never_run',
    },
    lastMessage: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

export const PriceSource = mongoose.model('PriceSource', priceSourceSchema);

