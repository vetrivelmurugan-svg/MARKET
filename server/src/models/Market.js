import mongoose from 'mongoose';

const marketSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    nameEn: {
      type: String,
      required: true,
      trim: true,
    },
    nameTa: {
      type: String,
      required: true,
      trim: true,
    },
    districtEn: {
      type: String,
      required: true,
      trim: true,
    },
    districtTa: {
      type: String,
      required: true,
      trim: true,
    },
    districtId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'District',
      default: null,
      index: true,
    },
    state: {
      type: String,
      required: true,
      default: 'Tamil Nadu',
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    latitude: {
      type: Number,
      default: null,
    },
    longitude: {
      type: Number,
      default: null,
    },
    sourceName: {
      type: String,
      default: '',
      trim: true,
    },
    sourceMarketId: {
      type: String,
      default: '',
      trim: true,
    },
    marketType: {
      type: String,
      enum: ['wholesale', 'uzhavarsandhai', 'regulated', 'apmc'],
      default: 'wholesale',
    },
    agmarknetMarketNames: {
      type: [String],
      default: [],
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Market = mongoose.model('Market', marketSchema);

