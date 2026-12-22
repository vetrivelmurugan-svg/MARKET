import mongoose from 'mongoose';

const cropSchema = new mongoose.Schema(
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
    category: {
      type: String,
      required: true,
      enum: ['vegetable', 'fruit', 'agricultural'],
      index: true,
    },
    defaultUnit: {
      type: String,
      required: true,
      enum: ['kg', 'quintal', 'tonne'],
      default: 'kg',
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    agmarknetNames: {
      type: [String],
      default: [],
    },
    sourceIdentifiers: {
      type: [String],
      default: [],
    },
    autoDiscovered: {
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

export const Crop = mongoose.model('Crop', cropSchema);

