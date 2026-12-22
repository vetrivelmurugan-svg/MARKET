import mongoose from 'mongoose';

const districtSchema = new mongoose.Schema(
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
    state: {
      type: String,
      required: true,
      default: 'Tamil Nadu',
      trim: true,
    },
    aliases: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const District = mongoose.model('District', districtSchema);

