import mongoose from 'mongoose';

const updateLogSchema = new mongoose.Schema(
  {
    sourceCode: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    triggerType: {
      type: String,
      enum: ['scheduled', 'manual_admin', 'startup'],
      default: 'scheduled',
    },
    status: {
      type: String,
      enum: ['success', 'partial', 'skipped', 'failed'],
      required: true,
      index: true,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    finishedAt: {
      type: Date,
      default: Date.now,
    },
    recordsFetched: {
      type: Number,
      default: 0,
    },
    recordsSaved: {
      type: Number,
      default: 0,
    },
    recordsSkippedDuplicate: {
      type: Number,
      default: 0,
    },
    recordsRejectedInvalid: {
      type: Number,
      default: 0,
    },
    message: {
      type: String,
      default: '',
    },
    errorDetails: {
      type: String,
      default: '',
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Administrator',
      default: null,
    },
  },
  { timestamps: true }
);

updateLogSchema.index({ createdAt: -1 });

export const UpdateLog = mongoose.model('UpdateLog', updateLogSchema);

