import mongoose from 'mongoose';

const marketPriceSchema = new mongoose.Schema(
  {
    cropId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Crop',
      required: true,
      index: true,
    },
    marketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Market',
      required: true,
      index: true,
    },
    // Stored as ISO date string (YYYY-MM-DD) for exact reporting-day matching
    priceDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    // Original source values preserved without alteration
    minPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    maxPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    modalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      required: true,
      enum: ['kg', 'quintal', 'tonne'],
    },
    // Normalized per-1-KG prices (computed strictly: quintal/100, tonne/1000, kg*1)
    minPricePerKg: {
      type: Number,
      default: null,
      min: 0,
    },
    maxPricePerKg: {
      type: Number,
      default: null,
      min: 0,
    },
    modalPricePerKg: {
      type: Number,
      default: null,
      min: 0,
    },
    // Quality grade is 'all' unless the source provides verified Grade A/B/C prices
    qualityGrade: {
      type: String,
      enum: ['all', 'A', 'B', 'C'],
      default: 'all',
    },
    gradeVerified: {
      type: Boolean,
      default: false,
    },
    sourceCode: {
      type: String,
      required: true,
      trim: true,
    },
    sourceName: {
      type: String,
      required: true,
      trim: true,
    },
    sourceType: {
      type: String,
      required: true,
      enum: ['official_verified', 'manual_verified', 'pending_review'],
    },
    verificationStatus: {
      type: String,
      required: true,
      enum: ['verified', 'manual_verified', 'pending_review'],
      default: 'verified',
      index: true,
    },
    sourceRecordRef: {
      type: String,
      default: '',
      trim: true,
    },
    isManuallyEntered: {
      type: Boolean,
      default: false,
    },
    verifiedByAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Administrator',
      default: null,
    },
    auditNote: {
      type: String,
      default: '',
      trim: true,
    },
    retrievedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Prevent duplicate records for the same crop, market, date, unit, quality grade, and source
marketPriceSchema.index(
  { cropId: 1, marketId: 1, priceDate: 1, unit: 1, qualityGrade: 1, sourceCode: 1 },
  { unique: true }
);

marketPriceSchema.index({ marketId: 1, cropId: 1, priceDate: -1 });
marketPriceSchema.index({ priceDate: -1, verificationStatus: 1 });

export const MarketPrice = mongoose.model('MarketPrice', marketPriceSchema);
